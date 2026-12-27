var e={"75%":`condensed`,"100%":`normal`,"125%":`expanded`,"150%":`extra-expanded`},t=class{host;canvas;lines;masked;opts;gl;prog;u={};noise;foamTex;textTex;w=0;h=0;dpr=1;gw=0;gh=0;cell=5;amt;cur;wet;open;buf;openCount=1;raf=0;last=0;t=0;grow=0;growStart=0;ptr={x:0,y:0,px:0,py:0,down:!1,inside:!1};spraying=0;dirty=!0;visible=!0;still=matchMedia(`(prefers-reduced-motion: reduce)`).matches;auto=[];autoI=0;autoSpeed=1;edgeK=1;lastPct=-1;slow=0;frames=0;restAt=0;rebake=0;job=0;dead=!1;busy=!1;constructor(e,t,n,r,i={}){this.host=e,this.canvas=t,this.lines=n,this.masked=r,this.opts=i;let a=e.getBoundingClientRect();this.dpr=this.ratio(a.width),t.width=Math.round(Math.round(a.width)*this.dpr),t.height=Math.round(Math.round(a.height)*this.dpr);let o=t.getContext(`webgl2`,{alpha:!1,antialias:!1,powerPreference:`high-performance`,failIfMajorPerformanceCaveat:!i.force});if(!o)throw Error(`no webgl2`);if(this.gl=o,!o.getExtension(`EXT_color_buffer_float`)&&!o.getExtension(`EXT_color_buffer_half_float`))throw Error(`no float targets`);t.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),this.kill()})}async start(){if(await this.setup(),await n(),this.dead||(await this.resize(),this.dead))return;let e=!0,t=new ResizeObserver(()=>{e?e=!1:(clearTimeout(this.rebake),this.rebake=window.setTimeout(async()=>{this.dead||(await this.resize()||await this.bakeText(),this.dirty=!0,this.wake())},80))});for(let e of[this.host,...this.lines,...this.masked])t.observe(e);new IntersectionObserver(([e])=>{this.visible=e.isIntersecting,this.visible&&this.wake()}).observe(this.host),document.addEventListener(`visibilitychange`,()=>{document.hidden||this.wake()}),await n(),this.dead||(this.growStart=performance.now(),this.still&&(this.grow=1),this.touch(),this.wake())}async program(e){let t=this.gl,r=t.createProgram(),i=t.getExtension(`KHR_parallel_shader_compile`);for(let[n,i]of[[t.VERTEX_SHADER,`#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`],[t.FRAGMENT_SHADER,e]]){let e=t.createShader(n);t.shaderSource(e,i),t.compileShader(e),t.attachShader(r,e)}if(t.bindAttribLocation(r,0,`p`),t.linkProgram(r),i)for(let e=0;e<250&&!t.getProgramParameter(r,i.COMPLETION_STATUS_KHR);e++)await n(16);if(!t.getProgramParameter(r,t.LINK_STATUS))throw Error(t.getProgramInfoLog(r)||`link`);return r}tex(e){let t=this.gl,n=t.createTexture();return t.bindTexture(t.TEXTURE_2D,n),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,e),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,e),n}async setup(){let e=this.gl;e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);let[t,n]=await Promise.all([this.program(`#version 300 es
precision highp float; in vec2 uv; out vec4 o;
vec2 h2(vec2 p, float per){ p = mod(p, per); return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float cell(vec2 p, float per){
  vec2 i=floor(p), f=fract(p); float r=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y); vec2 q=g+h2(i+g,per)*.98-f; float d=length(q);
    float b=max(0.,1.-d*d*1.15); r=max(r,b);
  } return r; }
float val(vec2 p, float per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i,per).x,h2(i+vec2(1,0),per).x,f.x),mix(h2(i+vec2(0,1),per).x,h2(i+vec2(1,1),per).x,f.x),f.y); }
float lumps(vec2 u){
  vec2 warp = vec2(val(u*9.,9.), val(u*9.+4.7,9.))-.5;
  vec2 fine = vec2(val(u*31.,31.), val(u*31.+9.3,31.))-.5;
  float a = cell(u*7.+warp*.9, 7.);
  float b = cell(u*17.+3.+warp*1.6+fine*.5, 17.);
  float c = cell(u*41.+7.+warp*2.4+fine*1.1, 41.);
  return a*.55 + b*.3 + c*.15; }
void main(){
  float e=1./512.; float n=lumps(uv);
  float dx=(lumps(uv+vec2(e,0.))-lumps(uv-vec2(e,0.)))/(2.*e);
  float dy=(lumps(uv+vec2(0.,e))-lumps(uv-vec2(0.,e)))/(2.*e);
  float g = val(uv*96.,96.)*.6+val(uv*220.,220.)*.4;
  o = vec4(n,dx,dy,g); }`),this.program(`#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 res;            // css pixels
uniform float t, grow, spraying, studs, still, edgeK;
uniform vec2 ptr;            // css pixels, y down
uniform sampler2D noiseT, foamT, textT;
const float TILE = 420.;

float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float fbm(vec2 p){ return texture(noiseT,p).a*.0 + texture(noiseT,p*.23).r*.6 + texture(noiseT,p*.61+.31).r*.4; }

// Lettering: signed distance (px, + inside) pushed around by big lumps, then domed.
float letter(vec2 q){
  float d = texture(textT, q/res).r, lk = mix(1.,edgeK,.7);
  if(d < -26.) return 0.;
  float big = texture(noiseT, q/TILE*.62/lk+.13).r, mid = texture(noiseT, q/TILE*1.35/lk+.57).r;
  float swell = mix(-9., -1., grow) + ((big-.42)*11. + (mid-.42)*6.)*grow*edgeK;
  float r = mix(5., 25.*edgeK+4., grow);
  float x = clamp((d+swell)/r, 0., 1.);
  float dome = sqrt(max(0., 1.-(1.-x)*(1.-x)));
  return dome*(.80+.36*big*grow);
}
float spray(vec2 q){
  float moat = smoothstep(-6.-6.*edgeK, -14.-10.*edgeK, texture(textT, q/res).g);
  // steep shoulders: foam bulges at its edge instead of fading out
  float f = clamp((texture(foamT, q/res).r-.16)/.50, 0., 1.);
  return sqrt(max(0., 1.-(1.-f)*(1.-f))) * moat;
}
float base(vec2 q){
  float s = spray(q);
  s *= .78+.42*texture(noiseT, q/TILE*.8+.21).r;
  return max(letter(q), s); }

void main(){
  vec2 q = vec2(uv.x, 1.-uv.y)*res;
  vec2 nuv = q/TILE;
  vec4 n = texture(noiseT, nuv);

  // ---- the cold wall ----
  float bay = q.x/studs; float b = fract(bay); float id = floor(bay);
  float sw = 38./studs;
  float isStud = smoothstep(sw*.5+.006, sw*.5-.002, abs(b-.5));
  float shade = smoothstep(0.,.16,abs(b-.5)-sw*.5);
  vec3 deep = vec3(.020,.150,.265), mid = vec3(.045,.300,.480), ice = vec3(.42,.78,.95);
  float v = uv.y;
  vec3 wall = mix(deep, mid, smoothstep(-.2,1.2,v)*.75);
  // sheathing flakes, very low contrast
  float flake = texture(noiseT, q/TILE*vec2(1.7,.9)+id*.37).r;
  wall *= .86 + .26*flake;
  // drafts: cold air slipping through the joints and pooling downward
  float tt = still>.5 ? 3. : t;
  float edge = exp(-pow((abs(b-.5)-sw*.5)*7.5,2.));
  float wisps = fbm(vec2(q.x/520.+sin(q.y/160.+tt*.25)*.03, q.y/760.-tt*.032));
  float wisp2 = fbm(vec2(q.x/300.-tt*.012, q.y/420.-tt*.05)+.4);
  float draft = smoothstep(.50,.92,wisps*.62+wisp2*.5)*(.35+.65*edge) + edge*.12;
  wall = mix(wall, ice, clamp(draft,0.,1.)*.62);
  // studs
  float grain = texture(noiseT, vec2(q.x/90.+id*.31, q.y/1900.)).a*.6 + texture(noiseT, vec2(q.x/26., q.y/900.)).a*.4;
  vec3 stud = mix(vec3(.030,.120,.200), vec3(.085,.270,.390), grain);
  float sx = (b-.5)/(sw*.5);
  stud *= .82+.3*smoothstep(-1.,.9,-sx);
  wall *= mix(.62,1.,shade);
  wall = mix(wall, stud, isStud);

  // ---- foam ----
  float h = base(q);
  vec2 e = vec2(2.2,0.);
  float hx = (base(q+e.xy)-base(q-e.xy))/(2.*e.x);
  float hy = (base(q+e.yx)-base(q-e.yx))/(2.*e.x);
  float isL = step(spray(q)*.9, letter(q));
  float c = h + (n.r-.45)*.20*smoothstep(0.,.25,h), w = max(fwidth(c)*.8, .055);
  float cover = smoothstep(.185-w, .185+w, c);
  float relief = smoothstep(.05,.6,h);
  // domes give the big form, n gives the popcorn, grain gives the skin
  vec2 slope = vec2(hx,hy)*mix(17.,24.,isL) + n.gb/TILE*mix(24.,13.,isL)*relief;
  vec3 N = normalize(vec3(-slope, 1.));
  vec3 L = normalize(vec3(-.50,-.74,.70));
  float nl = dot(N,L);
  float wrap = clamp(nl*.62+.38,0.,1.);
  float cav = smoothstep(.10,.62,n.r);
  float fresh = texture(foamT, q/res).g*(1.-isL);
  // light scatters inside foam, so shadows stay warm and never go black
  vec3 lit = vec3(1.,.988,.930), body = vec3(.968,.912,.760), pit = vec3(.700,.590,.390), dusk = vec3(.44,.42,.38);
  vec3 foam = mix(dusk, pit, smoothstep(0.,.30,wrap));
  foam = mix(foam, body, smoothstep(.22,.66,wrap));
  foam = mix(foam, lit, smoothstep(.60,.98,wrap));
  foam *= mix(.86,1.,mix(cav,1.,.35));
  foam *= .965+.07*n.a;
  foam = mix(foam, foam*vec3(1.03,.99,.86), fresh*.8);
  vec3 H = normalize(L+vec3(0.,0.,1.));
  foam += pow(max(dot(N,H),0.),50.)*(.05+.45*fresh);
  // cold bounce from the wall on the shaded side
  foam = mix(foam, foam*vec3(.80,.95,1.10), smoothstep(.5,.0,wrap)*.55);
  // darken right where foam meets wall
  foam *= mix(.72,1.,smoothstep(.12,.55,h));

  // soft contact shadow on the wall
  float sk = .35+.65*edgeK; float s1 = base(q-vec2(8.,12.)*sk), s2 = base(q-vec2(4.,6.)*sk), s3 = base(q-vec2(14.,21.)*sk);
  float sh = smoothstep(.0,.7,s1)*.34+smoothstep(.0,.6,s2)*.30+smoothstep(.1,.9,s3)*.16;
  wall *= 1.-clamp(sh,0.,.78);

  vec3 col = mix(wall, foam, cover);

  // mist at the nozzle
  if(spraying>.01){
    float d = length(q-ptr);
    float m = exp(-d*d/2600.)*.55 + exp(-d*d/14000.)*.22;
    float sp1 = step(.80, hash(floor(q/2.2)+floor(t*40.)))*exp(-d*d/5200.);
    col = mix(col, vec3(1.,.985,.93), clamp((m*(.6+.4*hash(q+t))+sp1*.5)*spraying,0.,.92));
  }
  o = vec4(col,1.);
}`)]);this.noise=this.tex(e.REPEAT),e.texImage2D(e.TEXTURE_2D,0,e.RGBA16F,512,512,0,e.RGBA,e.HALF_FLOAT,null);let r=e.createFramebuffer();if(e.bindFramebuffer(e.FRAMEBUFFER,r),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,this.noise,0),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw Error(`fbo`);e.viewport(0,0,512,512),e.useProgram(t),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.deleteProgram(t),e.bindTexture(e.TEXTURE_2D,this.noise),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),this.foamTex=this.tex(e.CLAMP_TO_EDGE),this.textTex=this.tex(e.CLAMP_TO_EDGE),this.prog=n,e.useProgram(this.prog);for(let t of[`res`,`t`,`grow`,`edgeK`,`spraying`,`studs`,`still`,`ptr`,`noiseT`,`foamT`,`textT`])this.u[t]=e.getUniformLocation(this.prog,t);e.uniform1i(this.u.noiseT,0),e.uniform1i(this.u.foamT,1),e.uniform1i(this.u.textT,2)}async resize(){if(this.dead)return!1;let e=this.host.getBoundingClientRect(),t=Math.round(e.width),n=Math.round(e.height);if(!t||!n||t===this.w&&Math.abs(n-this.h)<2)return!1;let r=this.amt&&{amt:this.amt,gw:this.gw,gh:this.gh};this.w=t,this.h=n,this.dpr=this.ratio(t),this.size(),this.gw=Math.ceil(t/this.cell),this.gh=Math.ceil(n/this.cell);let i=this.gw*this.gh;if(this.amt=new Float32Array(i),this.cur=new Float32Array(i),this.wet=new Float32Array(i),this.open=new Uint8Array(i),this.buf=new Float32Array(i*2),r)for(let e=0;e<this.gh;e++)for(let t=0;t<this.gw;t++){let n=Math.min(r.gw-1,Math.floor(t/this.gw*r.gw)),i=Math.min(r.gh-1,Math.floor(e/this.gh*r.gh));this.amt[e*this.gw+t]=this.cur[e*this.gw+t]=r.amt[i*r.gw+n]}return await this.bakeText(),this.dirty=!0,!0}ratio(e){return Math.min(devicePixelRatio||1,e<700?2:1.5)}size(){let e=this.canvas,t=Math.round(this.w*this.dpr),n=Math.round(this.h*this.dpr);e.width!==t&&(e.width=t),e.height!==n&&(e.height=n),this.gl.viewport(0,0,t,n)}async bakeText(){let t=++this.job,i=async()=>(await n(),this.dead||t!==this.job),a=this.w<700?1:.5,o=Math.ceil(this.w*a),s=Math.ceil(this.h*a),c=34*a,l=this.host.getBoundingClientRect(),u=this.lines.map(e=>e.getBoundingClientRect()),d=Math.max(0,Math.floor((Math.min(...u.map(e=>e.left))-l.left)*a-c)),f=Math.max(0,Math.floor((Math.min(...u.map(e=>e.top))-l.top)*a-c)),p=Math.min(o,Math.ceil((Math.max(...u.map(e=>e.right))-l.left)*a+c)),m=Math.min(s,Math.ceil((Math.max(...u.map(e=>e.bottom))-l.top)*a+c)),h=Math.max(1,p-d),g=Math.max(1,m-f),_=document.createElement(`canvas`);_.width=h,_.height=g;let v=_.getContext(`2d`,{willReadFrequently:!0});v.fillStyle=`#fff`,v.textBaseline=`alphabetic`,v.translate(-d,-f),this.lines.forEach((t,n)=>{let r=getComputedStyle(t),i=u[n];v.font=`${r.fontWeight} ${parseFloat(r.fontSize)*a}px ${r.fontFamily}`,v.fontStretch=e[r.fontStretch]||`normal`,v.letterSpacing=`${(parseFloat(r.letterSpacing)||0)*a}px`;let o=t.textContent||``,s=v.measureText(o),c=i.width*a/Math.max(1,s.width),d=s.fontBoundingBoxAscent,f=s.fontBoundingBoxDescent,p=(i.top-l.top)*a+(i.height*a-(d+f))/2+d;v.save(),v.translate((i.left-l.left)*a,p),v.scale(c,1),v.fillText(o,0,0),v.restore()}),this.edgeK=Math.min(1.25,Math.max(.45,parseFloat(getComputedStyle(this.lines[0]).fontSize)/170));let y=h*g,b=v.getImageData(0,0,h,g).data,x=new Float32Array(y),S=new Float32Array(y),C=new Float32Array(o*s*2).fill(-64);for(let e=0;e<y;e++){let t=b[e*4+3]>127;x[e]=t?1e9:0,S[e]=t?0:1e9}for(let e of[x,S])for(let t of[!0,!1]){if(await i())return;r(e,h,g,t)}if(await i())return;for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=e*h+t,r=((e+f)*o+t+d)*2,i=Math.max(-64,(Math.sqrt(x[n])-Math.sqrt(S[n]))/a);C[r]=i,C[r+1]=Math.min(0,i)}for(let e of this.masked){let t=e.getBoundingClientRect(),n=e.dataset.tape?+e.dataset.tape:4,r=t.width/2+n-18,i=t.height/2+n-18,c=t.left-l.left+t.width/2,u=t.top-l.top+t.height/2;if(t.width)for(let e=Math.max(0,Math.floor((u-i-62)*a));e<Math.min(s,(u+i+62)*a);e++)for(let t=Math.max(0,Math.floor((c-r-62)*a));t<Math.min(o,(c+r+62)*a);t++){let n=Math.max(0,Math.abs((t+.5)/a-c)-r),s=Math.max(0,Math.abs((e+.5)/a-u)-i),l=(e*o+t)*2+1,d=-Math.max(0,Math.sqrt(n*n+s*s)-18);d>C[l]&&(C[l]=d)}}if(await i())return;let w=this.gl;w.activeTexture(w.TEXTURE2),w.bindTexture(w.TEXTURE_2D,this.textTex),w.pixelStorei(w.UNPACK_ALIGNMENT,4),w.texImage2D(w.TEXTURE_2D,0,w.RG16F,o,s,0,w.RG,w.FLOAT,C),this.openCount=0;for(let e=0;e<this.gh;e++)for(let t=0;t<this.gw;t++){let n=Math.min(o-1,Math.floor((t+.5)*this.cell*a)),r=Math.min(s-1,Math.floor((e+.5)*this.cell*a)),i=(t+.5)*this.cell/this.studs()%1,c=+(!(Math.abs(i-.5)<30/this.studs())&&C[(r*o+n)*2+1]<-26);this.open[e*this.gw+t]=c,this.openCount+=c}}touch(){this.restAt=performance.now()+4500}stroke(e,t,n,r,i,a){let o=Math.hypot(n-e,r-t),s=Math.max(1,Math.ceil(o/(i*.35)));for(let o=1;o<=s;o++){let c=e+(n-e)*o/s,l=t+(r-t)*o/s,u=this.cell,d=Math.max(0,Math.floor((c-i)/u)),f=Math.min(this.gw-1,Math.ceil((c+i)/u)),p=Math.max(0,Math.floor((l-i)/u)),m=Math.min(this.gh-1,Math.ceil((l+i)/u));for(let e=p;e<=m;e++)for(let t=d;t<=f;t++){let n=1-((t*u-c)**2+(e*u-l)**2)/(i*i);if(n<=0)continue;let r=e*this.gw+t,o=n*n*a/Math.sqrt(s);this.amt[r]<1&&(this.amt[r]=Math.min(1,this.amt[r]+o),this.wet[r]=Math.min(1,this.wet[r]+o*1.6))}}this.dirty=!0}pointer(e,t,n){let r=this.ptr;if(e===`down`&&(r.down=!0,r.x=r.px=t,r.y=r.py=n,this.auto=[]),e===`move`&&(r.x=t,r.y=n),e===`up`){if(!r.down)return;r.down=!1}(e!==`move`||r.down)&&(this.touch(),this.wake())}sprayPath(e=0,t=1,n=1){let r=[],i=this.studs(),a=this.radius(),o=(i-38)/2-a*.62;for(let n=Math.round(this.w*e/i);n*i<=this.w*t+i/2;n++)for(let e=0;e<=this.h+a;e+=a*.9)for(let t of[-1,1])r.push({x:n*i+t*o,y:n%2?this.h-e:e});if(this.auto=r,this.autoI=0,this.autoSpeed=n,this.still){for(let e=1;e<r.length;e++)this.stroke(r[e-1].x,r[e-1].y,r[e].x,r[e].y,a*1.15,1);this.auto=[]}this.touch(),this.wake()}burst(e,t){if(this.still||this.w>=700&&this.w<1200)return;let n=this.studs(),r=this.radius(),i=Math.round(e/n),a=(n-38)/2-r*.62,o=[];for(let e=t+r*.35;e<this.h;e+=r*.9)for(let t of[1,-1])o.push({x:i*n+t*a,y:e});this.auto=o,this.autoI=0,this.autoSpeed=.5,this.touch(),this.wake()}reset(){this.auto=[],this.amt.fill(0),this.wet.fill(0),this.lastPct=-1,this.dirty=!0,this.touch(),this.wake()}studs(){return this.w<700?Math.max(120,this.w/3):Math.min(230,this.w/6)}radius(){return this.w<700?46:62}step(e){let t=this.radius(),n=this.auto.length>0;if(n!==this.busy&&(this.busy=n,this.opts.onSpray?.(n)),this.ptr.down)this.stroke(this.ptr.px,this.ptr.py,this.ptr.x,this.ptr.y,t,.16+e*2.2),this.ptr.px=this.ptr.x,this.ptr.py=this.ptr.y,this.spraying+=(1-this.spraying)*Math.min(1,e*18);else if(this.auto.length){let n=Math.max(1,Math.round(e*34*this.autoSpeed));for(let e=0;e<n&&this.autoI<this.auto.length-1;e++,this.autoI++){let e=this.auto[this.autoI],n=this.auto[this.autoI+1];Math.hypot(e.x-n.x,e.y-n.y)<t*3.2&&this.stroke(e.x,e.y,n.x,n.y,t*1.1,.9),this.ptr.x=n.x,this.ptr.y=n.y}this.spraying+=(1-this.spraying)*Math.min(1,e*18),this.autoI>=this.auto.length-1&&(this.auto=[])}else this.spraying*=Math.exp(-e*9);let r=!1,i=0;if(this.dirty){let t=this.still?1:1-Math.exp(-e*3.4),n=Math.exp(-e*.9);for(let e=0;e<this.amt.length;e++){let a=this.amt[e]-this.cur[e];a>.002||a<-.002?(this.cur[e]+=a*t,r=!0):this.cur[e]=this.amt[e],this.wet[e]>.01?(this.wet[e]*=n,r=!0):this.wet[e]=0,this.open[e]&&this.amt[e]>.3&&i++,this.buf[e*2]=this.cur[e],this.buf[e*2+1]=this.wet[e]}let a=this.gl;a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,this.foamTex),a.texImage2D(a.TEXTURE_2D,0,a.RG16F,this.gw,this.gh,0,a.RG,a.FLOAT,this.buf);let o=Math.min(100,Math.round(i/Math.max(1,this.openCount)*100));o!==this.lastPct&&(this.lastPct=o,this.opts.onSeal?.(o)),this.dirty=r||this.ptr.down||this.auto.length>0}}wake(){!this.raf&&!this.dead&&this.prog&&(this.last=performance.now(),this.raf=requestAnimationFrame(this.frame))}frame=e=>{if(this.raf=0,this.dead||!this.visible||document.hidden)return;let t=Math.min(.05,(e-this.last)/1e3);if(this.last=e,this.t+=t,this.growStart&&this.grow<1){let t=Math.min(1,(e-this.growStart)/1500);this.grow=this.still?1:1-(1-t)**3.2}this.step(t);let n=this.gl;n.activeTexture(n.TEXTURE0),n.bindTexture(n.TEXTURE_2D,this.noise),n.activeTexture(n.TEXTURE1),n.bindTexture(n.TEXTURE_2D,this.foamTex),n.activeTexture(n.TEXTURE2),n.bindTexture(n.TEXTURE_2D,this.textTex),n.uniform2f(this.u.res,this.w,this.h),n.uniform1f(this.u.t,this.t),n.uniform1f(this.u.grow,this.grow),n.uniform1f(this.u.edgeK,this.edgeK),n.uniform1f(this.u.spraying,this.spraying),n.uniform2f(this.u.ptr,this.ptr.x,this.ptr.y),n.uniform1f(this.u.studs,this.studs()),n.uniform1f(this.u.still,+!!this.still),n.drawArrays(n.TRIANGLES,0,3),this.frames===0&&this.opts.onReady?.(),this.frames++,this.frames>20&&(this.slow=this.slow*.94+t*.06,this.slow>.03&&this.dpr>.8&&this.frames%30==0&&(this.dpr=Math.max(.75,this.dpr*.75),this.size(),this.slow=0)),(this.grow<1||this.dirty||this.ptr.down||this.auto.length||this.spraying>.01||!this.still&&e<this.restAt)&&(this.raf=requestAnimationFrame(this.frame))};kill(){this.dead=!0,cancelAnimationFrame(this.raf),this.host.classList.remove(`is-foamed`),this.canvas.remove()}},n=(e=0)=>new Promise(t=>setTimeout(t,e));function r(e,t,n,r){let i=Math.max(t,n),a=new Float64Array(i),o=new Int32Array(i),s=new Float64Array(i+1),c=new Float64Array(i),l=(t,n,r)=>{for(let i=0;i<r;i++)c[i]=e[t+i*n];let i=0;o[0]=0,s[0]=-1e20,s[1]=1e20;for(let e=1;e<r;e++){let t=(c[e]+e*e-(c[o[i]]+o[i]*o[i]))/(2*e-2*o[i]);for(;t<=s[i];)i--,t=(c[e]+e*e-(c[o[i]]+o[i]*o[i]))/(2*e-2*o[i]);i++,o[i]=e,s[i]=t,s[i+1]=1e20}i=0;for(let e=0;e<r;e++){for(;s[i+1]<e;)i++;a[e]=(e-o[i])**2+c[o[i]]}for(let i=0;i<r;i++)e[t+i*n]=a[i]};if(r)for(let e=0;e<t;e++)l(e,t,n);else for(let e=0;e<n;e++)l(e*t,1,t)}var i=document.querySelector(`[data-foam]`),a=i.querySelector(`canvas`),o=[...i.querySelectorAll(`[data-line]`)],s=i.querySelector(`[data-bar]`),c=i.querySelector(`[data-pct]`),l=i.querySelector(`[data-hint]`),u=i.querySelector(`[data-all]`),d=!1,f=e=>`requestIdleCallback`in window?requestIdleCallback(e,{timeout:1200}):setTimeout(e,200),p=async()=>{try{await Promise.race([document.fonts.load(`900 100px Anybody`),new Promise(e=>setTimeout(e,2500))]),await document.fonts.ready}catch{}let e;try{await(e=new t(i,a,o,[...document.querySelectorAll(`.head .bar`),...i.querySelectorAll(`[data-tape]`)],{onReady:()=>i.classList.add(`is-foamed`),onSpray:e=>i.classList.toggle(`spraying`,e),onSeal:e=>{let t=e>=93?100:e;s.style.transform=`scaleX(${t/100})`,c.textContent=`${t}% sealed`,t===100&&!d?(d=!0,l.textContent=`No drafts left. Your house can feel like that.`,u.textContent=`Strip it and start over`):e<5&&d&&(d=!1,l.textContent=`Go on, spray the wall. Press and drag.`,u.textContent=`Let the yeti finish it`)}})).start();let n=i.querySelector(`.yeti`).getBoundingClientRect(),r=i.getBoundingClientRect();setTimeout(()=>e.burst(n.left-r.left+n.width*.035,n.top-r.top+n.height*.405),900)}catch{a.remove();return}let n=e=>{let t=i.getBoundingClientRect();return[e.clientX-t.left,e.clientY-t.top]};i.addEventListener(`pointerdown`,t=>{t.target.closest(`a,button`)||t.button||(i.classList.add(`used`),e.pointer(`down`,...n(t)),t.pointerType===`mouse`&&t.preventDefault())}),addEventListener(`pointermove`,t=>{e.pointer(`move`,...n(t))},{passive:!0});for(let t of[`pointerup`,`pointercancel`,`blur`])addEventListener(t,()=>e.pointer(`up`,0,0));u.addEventListener(`click`,()=>(i.classList.add(`used`),d?e.reset():e.sprayPath(0,1,1.6)))};document.readyState===`complete`?f(p):addEventListener(`load`,()=>f(p),{once:!0});