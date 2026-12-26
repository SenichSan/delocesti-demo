const KM = { W: 28, H: 20 }, NX = 1120, NZ = 800, S = 40, R3 = Math.sqrt(3);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const HEX = {
  at(x, z) { const q = (R3 / 3 * x - z / 3), r = 2 / 3 * z; let a = Math.round(q), b = Math.round(r), c = Math.round(-q - r); const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a, b]; },
  mid(q, r) { return [R3 * (q + r / 2), 1.5 * r]; },
  name(q, r) { return 'АБВГДЕЖИКЛМНПРСТ'[clamp(r, 0, 15)] + '-' + String(q + Math.floor(r / 2) + 1).padStart(2, '0'); }
};
const CT = { x: 0, z: 6.75, w: 5120 / 368, h: 3200 / 368, R: .25 };   // кусок карты, который занимает город, км
const inTile = (x, z, m = 0) => x > CT.x + m && z > CT.z + m && x < CT.x + CT.w - m && z < CT.z + CT.h - m;
const HC = { at(x, z) { return HEX.at(x / CT.R, z / CT.R); }, mid(q, r) { const m = HEX.mid(q, r); return [m[0] * CT.R, m[1] * CT.R]; } };
const LOOK = { day: (() => {
const GLSL = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const vec2 TO=vec2(${CT.x.toFixed(4)},${CT.z.toFixed(4)}),TSZ=vec2(${CT.w.toFixed(6)},${CT.h.toFixed(6)});
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uHaze; uniform float uTime, uPx, uMix, uCloud;
uniform vec3 uHz; uniform float uHk; const vec3 SUN=vec3(-.6183,.4288,-.6582);
uniform float uGr;
vec3 GR(vec3 c){float g=dot(c,vec3(.3,.55,.15)),v=pow(clamp(g*1.05,0.,1.),1.28);vec3 lo=vec3(.040,.046,.075),mi=vec3(.225,.220,.265),hi=vec3(.80,.765,.785);vec3 t=v<.36?mix(lo,mi,v/.36):mix(mi,hi,(v-.36)/.64);return mix(c,mix(t,c*c*(1.35-.35*c)*.86,.42),uGr);}   // приглушённый день, uGr от 0 до 1. Ночью он только утончает границу
vec3 haze(vec3 c,vec3 p){float f=smoothstep(uHaze.x,uHaze.y,distance(p,uEye));return mix(c,uHz,f*uHk);}
`;
const MARK = `
  uniform sampler2D uOwn,uOwnC,uSee,uSee2,uCityT; uniform float uHex,uTint,uDim,uTown; uniform vec3 uCo,uCf,uHb,uHc; uniform vec4 uTk; uniform vec2 uHover,uHovC;
  ivec2 hx(vec2 w){float q=.57735*w.x-w.y/3.,r=w.y*2./3.,s=-q-r;float a=floor(q+.5),b=floor(r+.5),c=floor(s+.5);vec3 d=abs(vec3(a-q,b-r,c-s));if(d.x>d.y&&d.x>d.z)a=-b-c;else if(d.y>d.z)b=-a-c;return ivec2(a,b);}
  int own(ivec2 h){ivec2 k=h+ivec2(8,1);if(k.x<0||k.y<0||k.x>31||k.y>15)return 0;return int(texelFetch(uOwn,k,0).r*255.+.5);}
  int ownS(ivec2 h){ivec2 k=h+ivec2(26,-14);if(k.x<0||k.y<0||k.x>63||k.y>63)return 0;return int(texelFetch(uOwnC,k,0).r*255.+.5);}
  int ownAt(vec2 w){int k=ownS(hx(w*4.));return k>8?0:k>0?k:own(hx(w));}
  vec3 oc(int k){return k==1?uCo:uCf;}
  vec3 mark(vec3 c,vec2 w,float px){
    ivec2 S=hx(w*4.);int ks=ownS(S);bool town=ks>0&&ks<9;float sc=town?.25:1.;vec2 W=w/sc;ivec2 H=town?S:hx(W);
    vec2 mid=vec2(1.7320508*(float(H.x)+float(H.y)*.5),1.5*float(H.y)),d=W-mid;
    vec3 e=vec3(d.x,d.x*.5+d.y*.8660254,d.x*.5-d.y*.8660254),ae=abs(e);float m=max(ae.x,max(ae.y,ae.z)),ed=(.8660254-m)*sc;
    vec2 N=ae.x==m?vec2(sign(e.x),0.):ae.y==m?sign(e.y)*vec2(.5,.8660254):sign(e.z)*vec2(.5,-.8660254);
    int k=town?ks:own(H),k2=town?0:own(hx(mid+N*1.7320508));if(ks>8)k=0;
    float ti=town?max(uTint,uTown*.62):uTint;
    if(k==1||k==2){float st=k==2?.62+.38*smoothstep(.35,.45,abs(fract((w.x+w.y)*(town?6.4:1.6))-.5)*2.):1.;c=mix(c,oc(k),ti*st*(k==2?(town?uTk.y:uTk.y*.8):(town?uTk.x:uTk.x*1.2)));}
    if(k==3){float st=smoothstep(.42,.5,abs(fract((w.x-w.y)*(town?5.:2.2))-.5)*2.);c=mix(c,town?mix(vec3(.93,.95,1.),oc(2),st):mix(oc(1),oc(2),st),town?ti*uTk.z:max(ti*uTk.z*2.1,.13));}
    if(town){c=mix(c,uHc,(1.-smoothstep(px*.5,px*1.2,ed))*uTown*uTk.w);if(uHex>0.){ivec2 B=hx(w);vec2 bm=vec2(1.7320508*(float(B.x)+float(B.y)*.5),1.5*float(B.y)),bd=w-bm;vec3 be=abs(vec3(bd.x,bd.x*.5+bd.y*.8660254,bd.x*.5-bd.y*.8660254));c=mix(c,uHb,(1.-smoothstep(px*.4,px*1.3,.8660254-max(be.x,max(be.y,be.z))))*uHex*(1.-uTown));}}
    else c=mix(c,uHb,(1.-smoothstep(px*.4,px*1.3,ed))*uHex);
    if(k!=k2&&k>0&&k2>0){vec3 lc=k==3?vec3(1.):oc(k);float lw=min(px*mix(3.4,1.7,uGr),.030*sc+.012);float l=1.-smoothstep(lw,lw+px,ed);c=mix(c,vec3(1.),(1.-smoothstep(lw+px*1.6,lw+px*2.6,ed))*mix(.8,.12,uGr));c=mix(c,lc,l);}
    if(vec2(H)==(town?uHovC:uHover)){c=mix(c,vec3(1.),.10+(1.-smoothstep(px*1.6,px*2.8,ed))*.75);}
    return c;}
  vec3 veil(vec3 c,vec2 w,float land){c=GR(c);vec2 uv=w/vec2(28.,20.);vec2 see=mix(texture(uSee,uv).rg,texture(uSee2,uv).rg,uMix);float g=dot(c,vec3(.3,.55,.15));c=mix(c,mix(vec3(g),uHz,.20),(1.-see.r)*(.25+.27*land));return mix(c,vec3(g)*vec3(1.01,.995,.985),uDim*.55);}
`;
const SH = {
  land: [`in vec3 a; out vec3 p; void main(){p=vec3(a.x,max(a.y,0.),a.z);gl_Position=uVP*vec4(p,1.);}`, GROUND.land(MARK)],
  wall: [`in vec4 a; in vec4 b; in vec3 n; out vec3 p; out float v,t; flat out vec3 col; void main(){p=a.xyz;p.xz+=n.xy*max(.0065,uPx*distance(p,uEye)*1.9);v=a.w;col=b.rgb;t=b.a;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; in float v,t; flat in vec3 col; out vec4 o; uniform vec2 uWl; void main(){float px=uPx*distance(p,uEye)*1.25/uWl.x;float top=1.-smoothstep(px*(uWl.y-.5),px*(uWl.y+.5),1.-v);float a=max(.14+.30*v*v,top);o=vec4(haze(mix(col,vec3(1.),top*.10),p),a);}`],
  town: [`in vec4 a; in vec4 b; in vec3 n; out vec3 p; flat out vec4 k; out vec2 q; flat out vec3 col; out float g; void main(){p=a.xyz;g=a.w;k=b;q=b.z<0.?b.xy:vec2(b.z,a.y);col=n;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; flat in vec4 k; in vec2 q; flat in vec3 col; in float g; out vec4 o; uniform sampler2D uAux;`+MARK+`
  void main(){float px=uPx*distance(p,uEye);vec3 c;vec2 w=p.xz;
    if(k.z<0.)c=texture(uCityT,(q-TO)/TSZ).rgb;
    else{vec3 N=vec3(k.x,0.,k.y);vec2 au=(w+N.xz*.009-TO)/TSZ;vec3 A=texture(uAux,au).rgb;float y=p.y-g,S=A.r*A.r*.5,Mm=A.g*A.g*.25;
      float sh=smoothstep(S-.003,S+.004,y),l=max(dot(N,SUN),0.)*sh,ao=clamp(.34+.66*clamp(y/(Mm*1.7+.006),0.,1.),0.,1.);
      vec3 al=col;float st=k.w;float fl=st>6.5?.007:.0046,v=y/fl,f=fwidth(v),un=q.x/(st>1.5&&st<2.5?.0034:.0052),gu=fwidth(un);
      if(st<4.5||(st>6.5&&st<8.5)){float r=smoothstep(.30,.38,fract(v))*smoothstep(.92,.84,fract(v));float cw=smoothstep(.16,.24,fract(un))*smoothstep(.92,.84,fract(un));float vis=smoothstep(.65,.22,f);float win=mix(.42,r*mix(.62,cw,smoothstep(.65,.22,gu)),vis);
        if(st>1.5&&st<2.5)win=mix(.62,r*.95,vis);if(st>2.5&&st<3.5)win*=.25;
        vec3 gl=mix(vec3(.10,.13,.16),mix(vec3(.46,.58,.68),col*1.05,smoothstep(.62,.50,col.b)*.8+.12),st>1.5&&st<2.5?.42+.35*smoothstep(0.,.3,y):.10);float rn=fract(sin(dot(floor(vec2(un,v)),vec2(12.99,78.23)))*43758.5);gl*=.85+.3*rn*vis;al=mix(al,gl,win*(st>1.5&&st<2.5?.86:.66));}
      c=al*(vec3(1.60,1.49,1.28)*l+vec3(.60,.66,.80)*ao*(.86+.14*N.z)+vec3(.12,.11,.10));c=c/(1.+.30*c)*1.13;c=pow(clamp(c,0.,1.),vec3(.90));
      c=mix(c,vec3(.98,.96,.90),(1.-smoothstep(0.,px*.9,abs(p.y-g-0.)-0.))*0.);}
    c=veil(c,w,1.);c=mark(c,w,px);o=vec4(haze(min(c,1.),p),1.);}`],
  road: [`in vec4 a; in vec2 b; uniform float uW,uMin,uUp; out vec3 p; void main(){vec3 q=vec3(a.x,a.y+uUp,a.z);float w=max(uW,uMin*uPx*distance(q,uEye));q.xz+=b*a.w*w;p=q;gl_Position=uVP*vec4(q,1.);}`,
  `in vec3 p; out vec4 o; uniform vec4 uC; void main(){o=vec4(haze(GR(uC.rgb)*(1.+.05*uGr),p),uC.a*(1.-.2*uGr));}`],
  box: [`in vec3 a; in vec3 n; in vec4 i0; in vec4 i1; out vec3 p,N,q; out float k; void main(){vec3 l=a*vec3(i1.x,i1.y,i1.z);float c=cos(i0.w),s=sin(i0.w);p=vec3(c*l.x-s*l.z,l.y,s*l.x+c*l.z)+i0.xyz;N=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);q=vec3(a.x*i1.x+a.z*i1.z,l.y,0.);k=i1.w;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p,N,q; in float k; out vec4 o; uniform float uDim; void main(){vec3 b=k<.5?vec3(.80,.74,.65):k<1.5?vec3(.86,.85,.82):k<2.5?vec3(.38,.37,.37):k<3.5?vec3(.80,.77,.72):k<4.5?vec3(.30,.28,.27):k<5.5?vec3(.34,.38,.41):vec3(.60,.26,.12);
    float l=max(dot(N,SUN),0.);vec3 c=b*(vec3(1.25,1.18,1.04)*l+vec3(.46,.48,.55)*(.74+.26*N.y));
    if(N.y<.5&&k<3.6){float v=q.y*95.,f=fwidth(v);float w=smoothstep(.55,.62,fract(v))*smoothstep(.6,.25,f);float u=q.x*62.,g=fwidth(u);w*=mix(1.,smoothstep(.12,.2,abs(fract(u)-.5)*2.),smoothstep(.6,.2,g));c=mix(c,c*vec3(.52,.55,.62),w*.75);c*=.80+.20*smoothstep(0.,.05,q.y);}
    float gr=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(gr),uDim*.6);c=GR(c);o=vec4(haze(min(c,1.),p),1.);}`],
  fog: [`in vec2 a; uniform float uL; out vec3 p; void main(){p=vec3(a.x*76.+14.,mix(.05,.80,uL),a.y*76.+10.);gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; out vec4 o; uniform float uL,uA; uniform vec3 uFa,uFb; uniform sampler2D uSee,uSee2,uNoise,uHgt; void main(){vec2 w=p.xz,uv=w/vec2(28.,20.);float ed=min(28.-w.x,min(w.y,20.-w.y)),ew=mix(smoothstep(1.7,.15,w.x),smoothstep(.36,-.04,w.x),smoothstep(8.5,9.3,w.y)*smoothstep(16.1,15.3,w.y));
    vec2 s=mix(texture(uSee,uv).rg,texture(uSee2,uv).rg,uMix);float D=max(1.-s.g,(1.-s.r)*mix(.40,.25,smoothstep(-.3,.3,w.x)*smoothstep(14.,13.2,w.x)*smoothstep(6.6,7.4,w.y)*smoothstep(15.8,15.,w.y)));D=max(D,max(ew,smoothstep(1.7,.15,ed))*1.15);D*=uCloud;if(D<.02)discard;
    vec2 t=vec2(uTime*.0011,uTime*.0005);float n=texture(uNoise,w*.031+t).r*.60+texture(uNoise,w*.093-t*1.6).r*.29+texture(uNoise,w*.31+t*3.).r*.11;
    float m=texture(uNoise,(w+vec2(-.5,-.5))*.031+t).r*.60+texture(uNoise,(w+vec2(-.5,-.5))*.093-t*1.6).r*.29+.055;
    float hg=texelFetch(uHgt,ivec2(clamp(w*40.,vec2(0.),vec2(1119.,799.))),0).r;float v=D*(.10+1.55*n);float a=smoothstep(uL*.92+.10,uL*.92+.34,v)*smoothstep(-.005,.13,p.y-hg);if(a<.004)discard;
    float li=clamp(.40+.42*uL+(n-m)*3.0+.10*(v-uL),0.,1.);vec3 c=mix(uFa,uFb,li);o=vec4(haze(c,p),a*uA);}`]
};
return { GLSL, MARK, SH }; })(), night: (() => {
const GLSL = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const vec2 TO=vec2(${CT.x.toFixed(4)},${CT.z.toFixed(4)}),TSZ=vec2(${CT.w.toFixed(6)},${CT.h.toFixed(6)});
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uHaze; uniform float uTime, uPx, uMix, uCloud;
uniform vec3 uHz; uniform float uHk; const vec3 SUN=vec3(-.6183,.4288,-.6582);
uniform float uGr;
vec3 haze(vec3 c,vec3 p){float f=smoothstep(uHaze.x,uHaze.y,distance(p,uEye));return mix(c,uHz,f*uHk);}
`;
const MARK = `
  uniform sampler2D uOwn,uOwnC,uSee,uSee2,uCityT,uNoise; uniform float uHex,uTint,uDim,uTown; uniform vec3 uCo,uCf,uHb,uHc; uniform vec4 uTk; uniform vec2 uHover,uHovC;
  ivec2 hx(vec2 w){float q=.57735*w.x-w.y/3.,r=w.y*2./3.,s=-q-r;float a=floor(q+.5),b=floor(r+.5),c=floor(s+.5);vec3 d=abs(vec3(a-q,b-r,c-s));if(d.x>d.y&&d.x>d.z)a=-b-c;else if(d.y>d.z)b=-a-c;return ivec2(a,b);}
  int own(ivec2 h){ivec2 k=h+ivec2(8,1);if(k.x<0||k.y<0||k.x>31||k.y>15)return 0;return int(texelFetch(uOwn,k,0).r*255.+.5);}
  int ownS(ivec2 h){ivec2 k=h+ivec2(26,-14);if(k.x<0||k.y<0||k.x>63||k.y>63)return 0;return int(texelFetch(uOwnC,k,0).r*255.+.5);}
  int ownAt(vec2 w){int k=ownS(hx(w*4.));return k>8?0:k>0?k:own(hx(w));}
  vec3 oc(int k){return k==1?uCo:uCf;}
  vec3 mark(vec3 c,vec2 w,float px){
    ivec2 S=hx(w*4.);int ks=ownS(S);bool town=ks>0&&ks<9;float sc=town?.25:1.;vec2 W=w/sc;ivec2 H=town?S:hx(W);
    vec2 mid=vec2(1.7320508*(float(H.x)+float(H.y)*.5),1.5*float(H.y)),d=W-mid;
    vec3 e=vec3(d.x,d.x*.5+d.y*.8660254,d.x*.5-d.y*.8660254),ae=abs(e);float m=max(ae.x,max(ae.y,ae.z)),ed=(.8660254-m)*sc;
    vec2 N=ae.x==m?vec2(sign(e.x),0.):ae.y==m?sign(e.y)*vec2(.5,.8660254):sign(e.z)*vec2(.5,-.8660254);
    int k=town?ks:own(H),k2=town?0:own(hx(mid+N*1.7320508));if(ks>8)k=0;
    float ti=town?max(uTint,uTown*.62):uTint;
    if(k==1||k==2){float st=k==2?.62+.38*smoothstep(.35,.45,abs(fract((w.x+w.y)*(town?6.4:1.6))-.5)*2.):1.;c=mix(c,oc(k),ti*st*(k==2?(town?uTk.y:uTk.y*.8):(town?uTk.x:uTk.x*1.2)));}
    if(k==3){float st=smoothstep(.42,.5,abs(fract((w.x-w.y)*(town?5.:2.2))-.5)*2.);c=mix(c,town?mix(vec3(.93,.95,1.),oc(2),st):mix(oc(1),oc(2),st),town?ti*uTk.z:max(ti*uTk.z*2.1,.13));}
    if(town){c=mix(c,uHc,(1.-smoothstep(px*.5,px*1.2,ed))*uTown*uTk.w);if(uHex>0.){ivec2 B=hx(w);vec2 bm=vec2(1.7320508*(float(B.x)+float(B.y)*.5),1.5*float(B.y)),bd=w-bm;vec3 be=abs(vec3(bd.x,bd.x*.5+bd.y*.8660254,bd.x*.5-bd.y*.8660254));c=mix(c,uHb,(1.-smoothstep(px*.4,px*1.3,.8660254-max(be.x,max(be.y,be.z))))*uHex*(1.-uTown));}}
    else c=mix(c,uHb,(1.-smoothstep(px*.4,px*1.3,ed))*uHex);
    if(k!=k2&&k>0&&k2>0){vec3 lc=k==3?vec3(1.):oc(k);float lw=min(px*mix(3.4,1.7,uGr),.030*sc+.012);float l=1.-smoothstep(lw,lw+px,ed);c=mix(c,vec3(1.),(1.-smoothstep(lw+px*1.6,lw+px*2.6,ed))*mix(.8,.12,uGr));c=mix(c,lc,l);}
    if(vec2(H)==(town?uHovC:uHover)){c=mix(c,vec3(1.),.10+(1.-smoothstep(px*1.6,px*2.8,ed))*.75);}
    return c;}
  uniform sampler2D uLife; uniform vec3 uFr; uniform vec3 uWM,uWC,uSo,uSf,uSi,uNu,uNl,uNs,uNh,uNw,uFx,uCh,uCb,uAi; uniform vec4 uNk; uniform float uNl2; uniform vec3 uCl,uCm; uniform float uDk;   // uCl: стороны, вывески, билборды; uCm: фонари, окна, темнота у врага; uDk: высота камеры, м
  #define WM uWM
  #define WC uWC
 
  float h21(vec2 a){a=fract(a*vec2(.1031,.1030));a+=dot(a,a.yx+33.33);return fract((a.x+a.y)*a.x*7.31);}
  float alive(vec2 w){vec2 u=(w-TO)/TSZ;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return ownAt(w)==1?.62:.10;return texture(uLife,u).r;}
  float busy(vec2 w){vec2 u=(w-TO)/TSZ;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return ownAt(w)==1?.62:.10;return texture(uLife,u).a;}
  vec3 boom(vec2 w){vec2 u=(w-TO)/TSZ;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec3(0.);vec2 e=texture(uLife,u).gb;return uNk.w*(uFx*e.x*e.x*1.5+uFr*e.y*e.y*.8);}
  // фонари везде тёплые, сторона только слегка их подкрашивает. С высоты сильнее, вблизи почти нет
  vec3 lamp(vec2 w){int k=ownAt(w);float T=uCl.x*mix(.30,1.,smoothstep(1800.,14000.,uDk)),L=uCm.x;vec3 h=vec3(1.,.80,.57),a=mix(h,uSo,min(T*1.35,1.))*L,b=mix(h,uSf,min(T*1.15,1.))*L*(1.-uCm.z);if(k==1){vec2 u=(w-TO)/TSZ;if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)a*=mix(.07,1.,smoothstep(.005,.06,texture(uLife,u).r));return a;}if(k==2)return b;if(k==3)return mix(a,b,.5);return mix(h,uSi,.4)*L;}
  vec2 known(vec2 w){vec2 uv=w/vec2(28.,20.);vec2 s=mix(texture(uSee,uv).rg,texture(uSee2,uv).rg,uMix);float n=texture(uNoise,w*.23+.17).r*.55+texture(uNoise,w*.9).r*.30+texture(uNoise,w*3.1).r*.15;float K=smoothstep(.34,.60,s.g*.92+(n-.5)*.75),V=smoothstep(.25,.62,s.r*.95+(n-.5)*.6);return vec2(K,K*(.56+.44*V));}
  vec3 ctile(vec2 w){return texture(uCityT,(w-TO)/TSZ).rgb;}
  vec3 street(vec3 T,vec3 S){return uNk.y*(1.+.75*uTint)*(S*mix(S,vec3(.6),.35)*T.r*.26+S*pow(T.r,2.)*.74+vec3(1.,.95,.86)*pow(T.r,4.)*.24+S*S*min(T.b,.17)*.16);}
  vec3 veil(vec3 c,vec2 w,float land){vec2 uv=w/vec2(28.,20.);vec2 see=mix(texture(uSee,uv).rg,texture(uSee2,uv).rg,uMix);float g=dot(c,vec3(.3,.55,.15));c=mix(c,mix(vec3(g),uHz,.20),(1.-see.r)*(.25+.27*land));return mix(c,vec3(g)*vec3(1.01,.995,.985),uDim*.55);}
`;
const SH = {
  land: [`in vec3 a; out vec3 p; void main(){p=vec3(a.x,max(a.y,0.),a.z);gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; out vec4 o; uniform sampler2D uCol,uHgt; uniform float uCont,uNear; uniform vec3 uCn;`+MARK+`
  float hh(vec2 w){vec2 t=w*40.-.5;ivec2 i=ivec2(floor(t));vec2 f=t-vec2(i);ivec2 m=ivec2(1119,799);
    float a=texelFetch(uHgt,clamp(i,ivec2(0),m),0).r,b=texelFetch(uHgt,clamp(i+ivec2(1,0),ivec2(0),m),0).r,c=texelFetch(uHgt,clamp(i+ivec2(0,1),ivec2(0),m),0).r,d=texelFetch(uHgt,clamp(i+ivec2(1,1),ivec2(0),m),0).r;
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
  void main(){vec2 w=p.xz,uv=w/vec2(28.,20.);float h=hh(w);vec2 cu=(w-TO)/TSZ,ce=min(cu,1.-cu);float tl=smoothstep(.002,.03,min(ce.x,ce.y));float cx=length(dFdx(w))+length(dFdy(w)),sf=smoothstep(.0045,.016,cx);vec3 T=texture(uCityT,cu,1.6*sf).rgb*tl;T.r=mix(T.r,min(1.,textureLod(uCityT,cu,3.4).r*1.12*tl),.72*sf);vec3 S=lamp(w);vec2 K=known(w);
    int ks=ownS(hx(w*4.));float tw=ks>0&&ks<9?1.:0.;float g=dot(texture(uCol,uv).rgb,vec3(.3,.55,.15));float n=texture(uNoise,w*1.7).r-.5,n2=texture(uNoise,w*6.3).r-.5;float cty=smoothstep(.02,.14,T.b);
    vec3 nite=uNu*(1.+.8*(texture(uNoise,w*.35).r-.5)+.5*n);
    vec3 c;if(h<0.){float a=texture(uNoise,w*vec2(.9,2.1)+vec2(uTime*.006,uTime*.003)).r,b=texture(uNoise,w*vec2(3.1,7.3)+vec2(uTime*.012,uTime*.02)).r;float sh=smoothstep(-.10,0.,h);vec3 sea=uNs*(1.+.5*n)+uNh*(T.b*.95+sh*sh*.30)*(.80+.28*a+.22*b);c=mix(nite,sea+street(vec3(T.r,0.,0.),S),K.y);}
    else{vec3 land=uNl*(.18+1.55*g*g+.62*g)*(1.+.35*n+.25*n2*uNear)*(1.-cty*.75)+S*.012;c=mix(nite*1.12,land+street(T,S),K.y);}
    {float lf=alive(w)*K.y;if(h>=0.)c+=WM*max(0.,(T.b-.18)/.82)*lf*1.65*tl;
    else{float q=texture(uNoise,vec2(w.x*7.,w.y*2.6+uTime*.012)).r*.6+texture(uNoise,vec2(w.x*17.,w.y*6.3-uTime*.02)).r*.4;c+=mix(S,WM,.55*lf)*T.b*T.b*smoothstep(.40,.90,q)*.26*K.y;}c+=boom(w)*(.25+T.r);}
    c+=vec3(.42,.60,.70)*T.g*mix(.13,.05,K.x);float cw=fwidth(h);c+=vec3(.40,.60,.72)*(1.-smoothstep(.6,1.8,abs(h+.001)/max(cw,1e-5)))*mix(.16,.34,K.x)*(1.-T.r)*smoothstep(.02,.004,cw);
    float px=sqrt(length(dFdx(w))*length(dFdy(w)));
    if(uCont>0.&&h>.012){float v=h*10.,f=fwidth(v);float a=abs(fract(v-.5)-.5)/f;float l=(1.-smoothstep(.45,1.25,a))*smoothstep(.55,.2,f);float V=h*2.,F=fwidth(V);float A=abs(fract(V-.5)-.5)/F;float L=(1.-smoothstep(.8,1.8,A))*smoothstep(.55,.2,F);c+=uCn*max(l*.10,L*.22)*uCont*(1.-tw)*(1.-cty)*mix(.45,1.,K.x);}
    o=vec4(haze(mix(c,mark(c,w,px),.25+.75*K.x),p),1.);}`],
  wall: [`in vec4 a; in vec4 b; in vec3 n; out vec3 p; out float v,t; flat out vec3 col; void main(){p=a.xyz;p.xz+=n.xy*max(.0065,uPx*distance(p,uEye)*1.9);v=a.w;col=b.rgb;t=b.a;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; in float v,t; flat in vec3 col; out vec4 o; uniform vec2 uWl; void main(){float px=uPx*distance(p,uEye)*1.25/uWl.x;float top=1.-smoothstep(px*(uWl.y-.5),px*(uWl.y+.5),1.-v);float a=max(.14+.30*v*v,top);o=vec4(haze(mix(col,vec3(1.),top*.10),p),a);}`],
  town: [`in vec4 a; in vec4 b; in vec3 n; out vec3 p; flat out vec4 k; out vec2 q; flat out vec3 col; out float g; void main(){p=a.xyz;g=a.w;k=b;q=b.z<0.?b.xy:vec2(b.z,a.y);col=n;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; flat in vec4 k; in vec2 q; flat in vec3 col; in float g; out vec4 o; uniform sampler2D uAux;`+MARK+`
  vec4 cell(vec2 uv,float l,float pr,float bh,float of){vec2 z=uv/exp2(l),i=floor(z),f=fract(z);vec2 id=of>.5&&l<1.5?vec2(floor(i.x/6.),i.y):i;float a=h21(id+vec2(bh*311.,l*57.)+k.xy*19.),b=h21(i*1.7+vec2(l*13.,bh*97.)),tw=h21(id+floor(uTime*.03+b*8.)*3.7);
    float on=step(a,pr)*step(.06,tw)*smoothstep(.10,.20,f.x)*smoothstep(.90,.80,f.x)*smoothstep(.22,.32,f.y)*smoothstep(.86,.76,f.y);return vec4(mix(WM,WC,of>.5?step(.35,bh):step(.86,b)),on*(.40+.60*b));}
  void main(){float px=uPx*distance(p,uEye);vec3 c;vec2 w=p.xz;float lf=alive(w);
    vec3 S=lamp(w);vec2 K=known(w);float y=max(p.y-g,0.),st=k.w;vec3 nite=uNu*.9;
    if(k.z<0.){vec3 T=ctile(q);if(st>8.5)c=mix(nite,street(T,S)*1.05,K.y);else c=mix(nite,vec3(.022,.032,.042)+vec3(.105,.150,.180)*smoothstep(.02,.40,y),K.y)+mix(vec3(.42,.60,.70)*.12,mix(S,WC,.55*lf*smoothstep(.08,.2,y))*(.15+.80*smoothstep(.03,.30,y)),K.y)*T.g+boom(w)*.10;}
    else{vec3 N=vec3(k.x,0.,k.y);float l=max(dot(N,SUN),0.);float fl=st>6.5?.007:.0046,v=y/fl,f=fwidth(v);float bh=fract(sin(dot(col,vec3(12.9,78.2,37.7))+g*913.7)*43758.5),of=st>1.5&&st<2.5?step(.42,bh):0.;float pr=(st<1.5?.50:st<2.5?.36:st<3.5?.10:st<4.5?.55:st>6.5&&st<7.5?.26:st>7.5&&st<8.5?.75:0.)*lf*(.35+1.2*bh)*uNk.x*uCm.y*(ownAt(w)==2?(1.-uCm.z)*(1.-uCm.z):1.);
      vec2 uv=vec2(q.x/.0058,v),fw=max(fwidth(uv),vec2(1e-4));float ld=clamp(log2(max(fw.x,fw.y)*2.5),0.,6.),l0=floor(ld),ds=clamp(ld/4.,0.,1.);vec4 w0=cell(uv,l0,pr*mix(1.,.42,ds),bh,of),w1=cell(uv,l0+1.,pr*mix(1.,.42,ds),bh,of);
      float sf=mix(0.,mix(.55,1.,smoothstep(.8,2.6,ld)),smoothstep(.1,.9,ld));vec3 hc=mix(WM,WC,of>.5?step(.35,bh):step(.80,bh)*.6);vec3 glow=mix(mix(w0.rgb*w0.a,w1.rgb*w1.a,ld-l0)*mix(1.25,.95,ds),hc*pr*(.17+.18*texture(uNoise,vec2(q.x*2.1+bh*7.,y*5.)).r),sf)+hc*pr*.10*ds;glow*=smoothstep(-.001,.002,y)*uNl2;if(of>.5&&bh>.90)glow+=WC*.30*lf*smoothstep(.44,.5,fract(q.x/.017))*smoothstep(.56,.5,fract(q.x/.017))*smoothstep(1.2,.3,fwidth(q.x/.017)*4.);if(st>9.5&&st<10.5)glow=WM*.42*lf;
      float lamps=.50*exp(-y/.010)+.13*exp(-y/.050);float tall=smoothstep(.03,.34,y);vec3 b=vec3(.020,.030,.040)+uNw*l*(.30+1.0*tall)+vec3(.030,.045,.058)*tall*(.6+.4*N.x);b*=1.-.34*smoothstep(.40,.48,fract(v))*smoothstep(.98,.90,fract(v))*smoothstep(.7,.25,f);c=mix(nite,b+S*lamps+WM*lf*.10*exp(-y/.016)+glow,K.y)+boom(w)*(.30+.7*max(0.,.4-y*4.));if(st>8.5)c=mix(nite,vec3(.03,.04,.05)+S*.10+(st>11.5?mix(S,vec3(.85,.92,1.),.45)*lf*(.07+.17*exp(-y/.035)):vec3(0.)),K.y);}
    c=mix(c,mark(c,w,px),.25+.75*K.x);o=vec4(haze(min(c,1.),p),1.);}`],
  road: [`in vec4 a; in vec2 b; uniform float uW,uMin,uUp; out vec3 p; void main(){vec3 q=vec3(a.x,a.y+uUp,a.z);float w=max(uW,uMin*uPx*distance(q,uEye));q.xz+=b*a.w*w;p=q;gl_Position=uVP*vec4(q,1.);}`,
  `in vec3 p; out vec4 o; uniform vec4 uC;`+MARK+`void main(){vec2 K=known(p.xz);vec3 S=lamp(p.xz);o=vec4(haze(S*(uC.a>.9?.85:.30),p),(uC.a>.9?1.:.45)*mix(.10,1.,K.y));}`],
  box: [`in vec3 a; in vec3 n; in vec4 i0; in vec4 i1; out vec3 p,N,q; out float k; void main(){vec3 l=a*vec3(i1.x,i1.y,i1.z);float c=cos(i0.w),s=sin(i0.w);p=vec3(c*l.x-s*l.z,l.y,s*l.x+c*l.z)+i0.xyz;N=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);q=vec3(a.x*i1.x+a.z*i1.z,l.y,0.);k=i1.w;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p,N,q; in float k; out vec4 o; `+MARK+` void main(){vec3 b=k<.5?vec3(.80,.74,.65):k<1.5?vec3(.86,.85,.82):k<2.5?vec3(.38,.37,.37):k<3.5?vec3(.80,.77,.72):k<4.5?vec3(.30,.28,.27):k<5.5?vec3(.34,.38,.41):vec3(.60,.26,.12);
    float l=max(dot(N,SUN),0.);vec3 c=b*(vec3(1.25,1.18,1.04)*l+vec3(.46,.48,.55)*(.74+.26*N.y));
    if(N.y<.5&&k<3.6){float v=q.y*95.,f=fwidth(v);float w=smoothstep(.55,.62,fract(v))*smoothstep(.6,.25,f);float u=q.x*62.,g=fwidth(u);w*=mix(1.,smoothstep(.12,.2,abs(fract(u)-.5)*2.),smoothstep(.6,.2,g));c=mix(c,c*vec3(.52,.55,.62),w*.75);c*=.80+.20*smoothstep(0.,.05,q.y);}
    vec2 K=known(p.xz);vec3 S=lamp(p.xz);float lv=alive(p.xz);vec2 wz=vec2(q.x*62.,q.y*95.);float wn=step(h21(floor(wz)+floor(p.xz*9.)*3.1),.34*lv)*step(N.y,.5)*step(k,3.6);c=mix(uNu*.9,vec3(.030,.042,.054)+vec3(.06,.08,.10)*l+S*.40*exp(-max(q.y,0.)/.014)*step(N.y,.5)+WM*wn*.8,K.y);o=vec4(haze(min(c,1.),p),1.);}`],
  flow: [`in vec4 a; in vec2 b; in vec3 n; out vec3 p; out float s,e; flat out vec2 k; void main(){p=a.xyz;float w=max(.0013,uPx*distance(p,uEye)*(n.z>1.5&&n.z<2.5?2.1:1.9));p.xz+=b*n.x*w;s=a.w;e=n.x;k=n.yz;gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; in float s,e; flat in vec2 k; out vec4 o;`+MARK+`void main(){float px=uPx*distance(p,uEye),ty=k.y;float lf=busy(p.xz);vec2 K=known(p.xz);bool tr=ty>1.5&&ty<2.5,air=ty>2.5&&ty<3.5,wide=ty>3.5;
    float L=tr?1.45:air?.055:wide?.42:.072,v=tr?.055:air?.060:wide?.045:.026,ln=tr?.15:air?.030:.026,m=exp2(ceil(max(0.,log2(16.*px/L))));L*=m;ln=max(ln,px*(tr?14.:7.));
    float u=(s-uTime*v)/L,i=floor(u),f=fract(u);float a=h21(vec2(i,k.x*7.+m)),q=h21(vec2(i*3.1,k.x+2.)),at=ln/L+(1.-ln/L-.02)*q,d=(at-f)*L;float pr=(tr?.75:air?.62:wide?.42*step(.3,lf):.72)*(tr||wide?smoothstep(.1,.5,lf):lf);
    float b=step(0.,d)*(tr?step(d,ln)*(.45+.55*step(.25,fract(d/max(.012,px*3.5)))):pow(clamp(1.-d/ln,0.,1.),1.6))*step(a,pr*uNk.z);float sf=smoothstep(.0022,.0062,px);if(!tr&&!air)b=mix(b,.15*pr*uNk.z,sf*.94);b*=smoothstep(1.,.35,abs(e));if(air)b*=smoothstep(.0050,.0028,px);
    bool tail=fract(k.x*.5)>.25;vec3 c=tr?WM*.95:air?uAi*1.5:tail?uCb*.95:uCh*1.15;float hz=1.-smoothstep(uHaze.x,uHaze.y,distance(p,uEye))*uHk;o=vec4(c*b*K.y*hz,1.);if(b<.01)discard;}`],
  spark: [`in vec4 a; in vec2 b; in vec3 n; uniform float uDp; out vec3 c; out float f; void main(){float t=uTime;float i=b.y<.5?.10+pow(.5+.5*sin(t*1.9+b.x),10.):b.y<1.5?1.:.62+.38*sin(t*7.+b.x)*sin(t*4.3+b.x*2.);c=n*i;f=b.y;vec4 q=uVP*vec4(a.xyz,1.);gl_Position=q;gl_PointSize=a.w*uDp*(b.y>1.5?clamp(3.6/q.w,.5,2.2):clamp(5.5/q.w,.55,1.35));}`,
  `in vec3 c; in float f; out vec4 o; void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=exp(-d*d*(f>1.5?5.:16.))+.16*(1.-d)*(1.-d);o=vec4(c*a,1.);}`],
  fog: [`in vec2 a; uniform float uL; out vec3 p; void main(){p=vec3(a.x*76.+14.,mix(.05,.80,uL),a.y*76.+10.);gl_Position=uVP*vec4(p,1.);}`,
  `in vec3 p; out vec4 o; uniform float uL,uA; uniform vec3 uFa,uFb; uniform sampler2D uSee,uSee2,uNoise,uHgt; void main(){vec2 w=p.xz,uv=w/vec2(28.,20.);float ed=min(28.-w.x,min(w.y,20.-w.y)),ew=mix(smoothstep(1.7,.15,w.x),smoothstep(.36,-.04,w.x),smoothstep(8.5,9.3,w.y)*smoothstep(16.1,15.3,w.y));
    vec2 s=mix(texture(uSee,uv).rg,texture(uSee2,uv).rg,uMix);float D=max(1.-s.g,(1.-s.r)*mix(.40,.25,smoothstep(-.3,.3,w.x)*smoothstep(14.,13.2,w.x)*smoothstep(6.6,7.4,w.y)*smoothstep(15.8,15.,w.y)));D=max(D,max(ew,smoothstep(1.7,.15,ed))*1.15);D*=uCloud;if(D<.02)discard;
    vec2 t=vec2(uTime*.0011,uTime*.0005);float n=texture(uNoise,w*.031+t).r*.60+texture(uNoise,w*.093-t*1.6).r*.29+texture(uNoise,w*.31+t*3.).r*.11;
    float m=texture(uNoise,(w+vec2(-.5,-.5))*.031+t).r*.60+texture(uNoise,(w+vec2(-.5,-.5))*.093-t*1.6).r*.29+.055;
    float hg=texelFetch(uHgt,ivec2(clamp(w*40.,vec2(0.),vec2(1119.,799.))),0).r;float v=D*(.10+1.55*n);float a=smoothstep(uL*.92+.10,uL*.92+.34,v)*smoothstep(-.005,.13,p.y-hg);if(a<.004)discard;
    float li=clamp(.40+.42*uL+(n-m)*3.0+.10*(v-uL),0.,1.);vec3 c=mix(uFa,uFb,li);o=vec4(haze(c,p),a*uA);}`]
};
return { GLSL, MARK, SH }; })() };
const DUSK = [`#version 300 es
in vec2 a; out vec2 v; void main(){v=a;gl_Position=vec4(a,0.,1.);}`, `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform float uK,uS; uniform vec3 uE,uF,uR,uU; uniform vec2 uN; in vec2 v; out vec4 o;
float h(vec2 a){a=fract(a*vec2(.1031,.1030));a+=dot(a,a.yx+33.33);return fract((a.x+a.y)*a.x*7.31);}
void main(){vec2 q=v*.5+.5;vec3 D=texture(uA,q).rgb,N=texture(uB,q).rgb;vec3 d=uF+uR*v.x+uU*v.y;float t=d.y<-.004?-uE.y/d.y:400.;vec2 w=uE.xz+d.xz*min(t,60.);float r=distance(w,uN)/uS;
  float g=dot(D,vec3(.3,.55,.15)),set=smoothstep(.02,.24,uK)*smoothstep(.60,.24,uK),dk=smoothstep(.10,.58,uK);
  vec3 c=D*mix(vec3(1.),vec3(1.10,.80,.62),set*.85);c+=vec3(.16,.06,.02)*set*g;c=mix(c,mix(vec3(g),c,.35)*vec3(.105,.150,.225),dk);
  vec2 b=floor(w*vec2(6.1,6.7)+.23*sin(w.yx*3.1));float lit=max(N.r,max(N.g,N.b)),st=(uK-.30)*2.05-min(r,5.)*.135-h(b)*.26*smoothstep(9.,5.,r);float k=smoothstep(0.,.20,st);
  vec3 L=N*(1.+.9*k*(1.-k)*lit*2.);o=vec4(mix(c,max(L,c*(1.-k)*.4),k),1.);if(uK>.985)o.rgb=mix(o.rgb,N,smoothstep(.985,1.,uK));}`];
class Relief {
  // все цвета и сила света лежат в data/style.json: раздел sky, цвета сторон и линии
  look0() { this.L = { city: { ...DATA.files.style.sky.light } }; for (const th of ['day', 'night']) this.L[th] = this.look1(th); this.C = this.L[this.theme]; }
  look1(th) {
    const N = th === 'night', { sides, sky, lines: ln } = DATA.files.style, s = sky[th], pick = (l, k) => N ? l['night' + k[0].toUpperCase() + k.slice(1)] : l[k];
    const C = { own: sides.own.core, foe: sides.foe.core, haze: s.haze, cloud: s.cloud, shade: s.cloudShade, hazeK: s.fog, clouds: s.clouds, mute: s.mute, shift: sky.day.change,
      hexB: pick(ln.hexBig, 'color'), hexC: pick(ln.hexCity, 'color'), cont: pick(ln.contour, 'color'), oCont: pick(ln.contour, 'alpha'), wallW: ln.front.width, wallH: pick(ln.front, 'height') / 1000, oC: pick(ln.hexCity, 'alpha'), oB: pick(ln.hexBig, 'alpha') };
    if (!N) Object.assign(C, { tOwn: s.tintOwn, tFoe: s.tintFoe, tFight: s.tintFight });
    else Object.assign(C, { tOwn: 0, tFoe: 0, tFight: 0, sOwn: s.streetOwn, sFoe: s.streetFoe, sIdle: s.streetIdle, warm: s.warm, cool: s.warm, carF: s.carFront, carB: s.carBack, air: s.air, beacon: s.beacon, fire: s.fire, flash: s.flash, dark: s.unknown, land: s.land, sea: s.sea, shore: s.shore, wall: s.land, win: 1, winL: 1, str: s.street, cars: s.traffic, front: Math.max(.05, s.frontDark), war: s.war });
    C.v = {}; for (const k in C) if (typeof C[k] === 'string') C.v[k] = [1, 3, 5].map(i => parseInt(C[k].slice(i, i + 2), 16) / 255); return C;
  }
  rgba(k, a) { const v = this.C.v[k]; return `rgba(${v.map(q => Math.round(q * 255)).join()},${a})`; }
  constructor(o) {
    Object.assign(this, o); this.ground = new GROUND.Ground(this, o.ground); this.theme = this.theme || 'day'; this.look0(); this.cam = { x: 14, z: 10.6, d: 38, p: 58, y: 0 }; this.shapes = []; this.hover = null; this.moves = {}; this.see = 0; this.seeMix = 0; this.dim = 0; this.dimTo = 0;
    this.opt = { cloud: 1, cont: 1, hex: 1 }; this.q = 1; this.layers = 22; this.t0 = performance.now(); this.need = true; this.ptr = new Map(); this.off = [];
    this.ctx = this.over.getContext('2d'); this.gl = this.base.getContext('webgl2', { antialias: !this.glass, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' });
    if (this.gl) { try { this.initGL(); } catch (e) { console.error('relief', e); this.gl = null; } }
    if (!this.gl) { this.flat = this.base.getContext('2d') ? this.base : null; if (!this.flat) { const c = this.base.cloneNode(); this.base.replaceWith(c); this.base = c; this.flat = c; } this.cam.p = 90; }
    if (this.gl) { this.on(this.base, 'webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.on(this.base, 'webglcontextrestored', () => { this.initGL(); this.lost = false; this.first = false; this.onBack(); }); }
    this.listen(); this.size(); this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
  }
  h(x, z) { const fx = clamp(x * S - .5, 0, NX - 1.001), fz = clamp(z * S - .5, 0, NZ - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, H = this.hgt, k = j * NX + i; return Math.max(0, (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v); }
  raw(x, z) { return this.hgt[clamp(z * S | 0, 0, NZ - 1) * NX + clamp(x * S | 0, 0, NX - 1)]; }
  prog(n, th) { return this.make(n, LOOK[th].SH[n], LOOK[th].GLSL); }
  make(n, pair, GLSL) { const g = this.gl, p = g.createProgram(); pair.forEach((s, i) => { const x = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(x, GLSL + s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(n + i + ' ' + g.getShaderInfoLog(x)); g.attachShader(p, x); }); ['a', 'b', 'n', 'i0', 'i1'].forEach((a, i) => g.bindAttribLocation(p, i, a)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const a = g.getActiveUniform(p, i).name; u[a] = g.getUniformLocation(p, a); } return { p, u }; }
  tex(unit, src, o = {}) { const g = this.gl, t = o.t || g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); if (o.raw) g.texImage2D(g.TEXTURE_2D, 0, o.raw[0], o.w, o.h, 0, o.raw[1], o.raw[2], src); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); const f = o.near ? g.NEAREST : g.LINEAR; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, o.mip ? g.LINEAR_MIPMAP_LINEAR : f); const w = o.rep ? g.REPEAT : g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); if (o.mip) { g.generateMipmap(g.TEXTURE_2D); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, g.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); } return t; }
  initGL() {
    const g = this.gl; this.P = {}; this.progs('day'); this.B = null; this.pM = null;
    this.tex(6, this.cityT, { mip: true }); if (this.cityN) this.setNight(this.cityN); this.tex(7, this.aux, {}); this.tOwnC = this.tex(8, new Uint8Array(4096), { raw: [g.R8, g.RED, g.UNSIGNED_BYTE], w: 64, h: 64, near: true }); this.tex(9, new Uint8Array([255]), { raw: [g.R8, g.RED, g.UNSIGNED_BYTE], w: 1, h: 1 }); this.setTown();
    this.ground.init(); this.siege = this.siege || new Siege(this); this.siege.init(); this.tex(0, this.color, { mip: true }); this.tex(1, this.hgt, { raw: [g.R32F, g.RED, g.FLOAT], w: NX, h: NZ, near: true });
    this.tSee = [this.tex(2, new Uint8Array(4), { raw: [g.RGBA, g.RGBA, g.UNSIGNED_BYTE], w: 1, h: 1 }), this.tex(3, new Uint8Array(4), { raw: [g.RGBA, g.RGBA, g.UNSIGNED_BYTE], w: 1, h: 1 })];
    this.tOwn = this.tex(4, new Uint8Array(512), { raw: [g.R8, g.RED, g.UNSIGNED_BYTE], w: 32, h: 16, near: true }); this.tex(5, this.noise(256), { raw: [g.R8, g.RED, g.UNSIGNED_BYTE], w: 256, h: 256, mip: true, rep: true });
    const st = 2, cx = NX / st, cz = NZ / st, v = new Float32Array(cx * cz * 3), ix = new Uint32Array((cx - 1) * (cz - 1) * 6); let k = 0;
    for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) { const x = i / (cx - 1) * KM.W, z = j / (cz - 1) * KM.H; v[k++] = x; v[k++] = this.h(x, z); v[k++] = z; }
    k = 0; for (let j = 0; j < cz - 1; j++) for (let i = 0; i < cx - 1; i++) { const a = j * cx + i; ix[k++] = a; ix[k++] = a + cx; ix[k++] = a + 1; ix[k++] = a + 1; ix[k++] = a + cx; ix[k++] = a + cx + 1; }
    this.vLand = this.vao([[0, v, 3]], ix); this.nLand = ix.length;
    this.vRoad = this.world.roads.map(r => { const p = r.p, n = p.length / 2, A = [], B = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = Math.hypot(dx, dz) || 1, x = p[i * 2], z = p[i * 2 + 1], y = Math.max(.028, this.h(x, z), this.h(x - dz / l * .03, z + dx / l * .03), this.h(x + dz / l * .03, z - dx / l * .03)); A.push(x, y, z, 1, x, y, z, -1); B.push(-dz / l, dx / l, -dz / l, dx / l); } return { v: this.vao([[0, new Float32Array(A), 4], [1, new Float32Array(B), 2]]), n: n * 2, k: r.k }; });
    const F = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], bv = [], bn = []; F.forEach(n => { const u = n[1] ? [1, 0, 0] : n[0] ? [0, 0, 1] : [1, 0, 0], w = n[1] ? [0, 0, 1] : [0, 1, 0]; [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([s, t]) => { const q = [0, 1, 2].map(i => (n[i] + u[i] * s + w[i] * t) / 2); q[1] += .5; bv.push(...q); bn.push(...n); }); });
    this.bufI = [g.createBuffer(), g.createBuffer()]; this.vBox = this.vao([[0, new Float32Array(bv), 3], [2, new Float32Array(bn), 3]]); g.bindVertexArray(this.vBox); [3, 4].forEach((l, i) => { g.bindBuffer(g.ARRAY_BUFFER, this.bufI[i]); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 4, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(l, 1); }); g.bindVertexArray(null);
    this.vFog = this.vao([[0, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]); this.nBox = 0;
  }
  progs(th) { if (!this.P[th]) this.P[th] = Object.fromEntries(['land', 'road', 'box', 'fog', 'town', 'wall', ...(th === 'night' ? ['flow', 'spark'] : [])].map(n => [n, this.prog(n, th)])); }
  // the light map of the night city arrives after the day is on screen
  setNight(img) { this.cityN = img; if (this.gl) { this.tex(10, img, { mip: true }); this.progs('night'); } else this.cityNF = this.litFlat(img); this.need = true; }
  get night() { return this.theme === 'night'; }
  // размер картины в точках
  get pw() { return this.base.width; }
  get ph() { return this.base.height; }
  setTheme(th, quick) { if (th === this.theme || (th === 'night' && !this.cityN)) return; const now = performance.now(), T = this.L.day.shift * 1000; this.theme = th; const old = this.shift ? this.shift.k : th === 'night' ? 0 : 1; this.shift = quick || calm() || !this.gl || T < 60 ? null : { a: old, b: th === 'night' ? 1 : 0, t: now, d: T * Math.abs((th === 'night' ? 1 : 0) - old), k: old, sig: '' }; if (!this.shift) this.C = this.L[th]; this.need = true; }
  // two pictures for the time of the change, smoothed the same way as the screen itself
  bufs() { const g = this.gl, W = this.pw, H = this.ph; if (this.B && this.B.W === W && this.B.H === H) return this.B; this.unbuf(); const n = Math.min(4, g.getParameter(g.MAX_SAMPLES)), rb = f => { const q = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, q); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, f, W, H); return q; }, B = this.B = { W, H, z: rb(g.DEPTH_COMPONENT24), day: {}, night: {} }; ['day', 'night'].forEach((k, i) => { const o = B[k]; o.c = rb(g.RGBA8); o.m = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, o.m); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, o.c); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, B.z); o.t = this.tex(11 + i, null, { raw: [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE], w: W, h: H }); o.f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, o.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, o.t, 0); }); g.bindFramebuffer(g.FRAMEBUFFER, this.out || null); return B; }
  unbuf() { const B = this.B, g = this.gl; if (!B) return; [B.day.c, B.night.c, B.z].forEach(q => g.deleteRenderbuffer(q)); [B.day.m, B.night.m, B.day.f, B.night.f].forEach(q => g.deleteFramebuffer(q)); [B.day.t, B.night.t].forEach(q => g.deleteTexture(q)); this.B = null; }
  shot1(th, now) { const g = this.gl, B = this.B; g.bindFramebuffer(g.FRAMEBUFFER, B[th].m); this.scene(now, th); g.bindFramebuffer(g.READ_FRAMEBUFFER, B[th].m); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, B[th].f); g.blitFramebuffer(0, 0, B.W, B.H, 0, 0, B.W, B.H, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, this.out || null); }
  // dusk: the day cools down, then quarter after quarter lights up, starting from the Thread; dawn plays it backwards
  drawGL(now) {
    const S = this.shift; if (!S) { this.scene(now, this.theme); return; } const g = this.gl, t = clamp((S.p = (S.p || 0) + (S.last == null ? 0 : Math.min(220, now - S.last))) / Math.max(1, S.d), 0, 1); S.last = now; S.k = mix(S.a, S.b, t); this.C = this.L[S.k > .45 ? 'night' : 'day'];
    if (t >= 1) { this.shift = null; this.C = this.L[this.theme]; this.unbuf(); this.scene(now, this.theme); this.need = true; this.onTheme && this.onTheme(); return; }
    this.bufs(); const sig = [this.cam.x, this.cam.z, this.cam.d, this.cam.p, this.cam.y, this.seeMix, this.dim, this.pw].join(); if (sig !== S.sig) { this.shot1('day', now); S.sig = sig; } this.shot1('night', now);
    if (!this.pM) { const p = g.createProgram(); [g.VERTEX_SHADER, g.FRAGMENT_SHADER].forEach((k, i) => { const x = g.createShader(k); g.shaderSource(x, DUSK[i]); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error('dusk ' + g.getShaderInfoLog(x)); g.attachShader(p, x); }); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); const u = {}; ['uA', 'uB', 'uK', 'uE', 'uF', 'uR', 'uU', 'uN', 'uS'].forEach(n => { u[n] = g.getUniformLocation(p, n); }); this.pM = { p, u }; }
    const { p, u } = this.pM, N = this.world.nit; g.viewport(0, 0, this.pw, this.ph); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.useProgram(p); g.uniform1i(u.uA, 11); g.uniform1i(u.uB, 12); g.uniform1f(u.uK, S.k); g.uniform3fv(u.uE, this.eye); g.uniform3fv(u.uF, this.F); g.uniform3fv(u.uR, this.R.map(v => v * this.tan * this.w / this.vh)); g.uniform3fv(u.uU, this.U.map(v => v * this.tan)); g.uniform2f(u.uN, N[0], N[1]); g.uniform1f(u.uS, clamp(this.cam.d / 7, .7, 3)); g.bindVertexArray(this.vFog); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.bindVertexArray(null); this.need = true;
  }
  // ---- the city: every volume of the generator, walls and roofs in one mesh
  unpack() { const D = this.town, dec = q => Uint8Array.from(atob(q), c => c.charCodeAt(0)), u16 = q => new Uint16Array(dec(q).buffer); const v = new Int16Array(dec(D.v).buffer), cnt = dec(D.cnt), y0 = u16(D.y0), y1 = u16(D.y1), gg = u16(D.g), k = dec(D.k), t = dec(D.t); this.vol = []; let o = 0; for (let i = 0; i < D.n; i++) { const p = []; for (let j = 0; j < cnt[i]; j++, o += 2) p.push([v[o] / D.s + D.o[0], v[o + 1] / D.s + D.o[1]]); this.vol.push({ p, y0: y0[i] / 1e4, y1: y1[i] / 1e4, g: gg[i] / 1e4, k: k[i], c: D.pal[k[i]][t[i]].map(q => q / 255) }); } }
  setTown(skip = {}) {
    const g = this.gl; if (!this.vol) this.unpack(); if (!g) return; const A = [], B = [], N = [], I = []; let n = 0; const put = (x, y, z, G, b, c) => { A.push(x, y, z, G); B.push(...b); N.push(...c); return n++; };
    const near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r;
    for (const v of this.vol) { if (skip.kinds && skip.kinds.includes(v.k)) continue; if (skip.at && skip.at.some(a => near(v.p[0], a, a[2]))) continue; const p = v.p, m = p.length; let ar = 0, cx = 0, cz = 0; for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % m]; ar += a[0] * b[1] - b[0] * a[1]; cx += a[0] / m; cz += a[1] / m; } const sg = ar > 0 ? 1 : -1, lo = v.y0 - v.g < .002 ? v.y0 - .014 : v.y0; let u = 0; const st = v.k;
      for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % m], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 1e-5) continue; const nx = dz / l * sg, nz = -dx / l * sg, w = u + l; const e = [put(a[0], lo, a[1], v.g, [nx, nz, u, st], v.c), put(b[0], lo, b[1], v.g, [nx, nz, w, st], v.c), put(b[0], v.y1, b[1], v.g, [nx, nz, w, st], v.c), put(a[0], v.y1, a[1], v.g, [nx, nz, u, st], v.c)]; I.push(e[0], e[1], e[2], e[0], e[2], e[3]); u = w; }
      const b0 = n; for (const q of p) { const dx = cx - q[0], dz = cz - q[1], l = Math.hypot(dx, dz) || 1, k = Math.min(.0016, l * .3) / l; put(q[0], v.y1, q[1], v.g, [q[0] + dx * k, q[1] + dz * k, -1, st], v.c); } for (const t of this.ears(p, sg)) I.push(b0 + t[0], b0 + t[1], b0 + t[2]); }
    // raised roads
    this.deckP = []; this.lost9 = skip; const grey = [.50, .49, .47]; for (const d of this.town.decks) { const m = d.p.length / 2, P = Array.from({ length: m }, (_, i) => [d.p[i * 2], d.p[i * 2 + 1]]); let L = 0; const S = P.map((q, i) => i ? L += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0); const Y = P.map((q, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 3); j <= Math.min(m - 1, i + 3); j++) { s += Math.max(.006, this.h(...P[j])); c++; } return s / c + d.y * (d.w > .02 ? clamp(Math.min(S[i], L - S[i]) / .3, .06, 1) : 1); }); this.deckP.push({ P, S, Y, w: d.w, gone: P.map(q => !!(skip.at && skip.at.some(a => a[3] && near(q, a, a[2])))) }); let prev = null, since = 0;
      for (let i = 0; i < m; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, w = d.w / 2, gone = skip.at && skip.at.some(q => q[3] && near(P[i], q, q[2])); if (gone) { prev = null; continue; } const y = Y[i], G = Math.max(0, this.h(...P[i])), x1 = P[i][0] + nx * w, z1 = P[i][1] + nz * w, x2 = P[i][0] - nx * w, z2 = P[i][1] - nz * w, t = .0032; const e = [put(x1, y, z1, G, [P[i][0] + nx * w * .93, P[i][1] + nz * w * .93, -1, 9], grey), put(x2, y, z2, G, [P[i][0] - nx * w * .93, P[i][1] - nz * w * .93, -1, 9], grey), put(x1, y, z1, G, [nx, nz, 0, 9], grey), put(x1, y - t, z1, G, [nx, nz, 0, 9], grey), put(x2, y, z2, G, [-nx, -nz, 0, 9], grey), put(x2, y - t, z2, G, [-nx, -nz, 0, 9], grey)]; if (prev) I.push(prev[0], prev[1], e[0], prev[1], e[1], e[0], prev[2], prev[3], e[2], prev[3], e[3], e[2], prev[4], prev[5], e[4], prev[5], e[5], e[4]); prev = e; since += i ? S[i] - S[i - 1] : 0;
        if (since > .032 && y - G > .006) { since = 0; for (const o of d.w > .02 ? [-.55, .55] : [0]) { const px = P[i][0] + nx * w * o, pz = P[i][1] + nz * w * o, h = .0022; for (const [ax, az, bx, bz, qx, qz] of [[-h, h, h, h, 0, 1], [-h, -h, -h, h, -1, 0], [h, h, h, -h, 1, 0]]) { const f = [put(px + ax, G - .01, pz + az, G, [qx, qz, 0, 9], grey), put(px + bx, G - .01, pz + bz, G, [qx, qz, 0, 9], grey), put(px + bx, y - t, pz + bz, G, [qx, qz, 0, 9], grey), put(px + ax, y - t, pz + az, G, [qx, qz, 0, 9], grey)]; I.push(f[0], f[1], f[2], f[0], f[2], f[3]); } } } } }
    if (this.vTown) { this.vTown.b.forEach(b => g.deleteBuffer(b)); g.deleteVertexArray(this.vTown.v); } const v = g.createVertexArray(), b = []; g.bindVertexArray(v); [[0, A, 4], [1, B, 4], [2, N, 3]].forEach(([l, d, c]) => { const q = g.createBuffer(); b.push(q); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, c, g.FLOAT, false, 0, 0); }); const q = g.createBuffer(); b.push(q); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, q); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), g.STATIC_DRAW); g.bindVertexArray(null); this.vTown = { v, b, n: I.length }; this.vFlow = null; this.need = true;
  }
  ears(p, sg) { const n = p.length, id = p.map((_, i) => i), o = [], X = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sg; let guard = 0; while (id.length > 3 && guard++ < 400) { let cut = false; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (X(p[a], p[b], p[c]) <= 0) continue; if (id.some(k => k !== a && k !== b && k !== c && X(p[a], p[b], p[k]) >= 0 && X(p[b], p[c], p[k]) >= 0 && X(p[c], p[a], p[k]) >= 0)) continue; o.push([a, b, c]); id.splice(i, 1); cut = true; break; } if (!cut) { const a = id[0], b = id[1], c = id[2]; o.push([a, b, c]); id.splice(1, 1); } } if (id.length === 3) o.push(id); return o; }
  setOwnC(f) { this.ownC = f; const d = new Uint8Array(4096); for (let r = 14; r < 78; r++) for (let q = -26; q < 38; q++) { const k = f(q, r); if (k) d[(r - 14) * 64 + q + 26] = k; else if (r < 44) { const m = HC.mid(q, r); if (inTile(m[0], m[1]) && this.raw(m[0], m[1]) < 0) d[(r - 14) * 64 + q + 26] = 9; } } if (this.gl) { const g = this.gl; this.tex(8, d, { t: this.tOwnC, raw: [g.R8, g.RED, g.UNSIGNED_BYTE], w: 64, h: 64, near: true }); this.setWall(f); this.setLife(f); } this.need = true; }
  // у каких гексов идёт бой, где фронт и где нет электричества. Дальше город живёт сам: siege.js
  setLife(f) { const X = [], off = new Set(this.town.hx.filter(h => this.dark && this.dark.has(h[2])).map(h => h[0] + ',' + h[1])); for (const [q, r] of this.town.hx) if (f(q, r) === 3) X.push(HC.mid(q, r)); this.hot = X; this.siege.map(f, off); this.vFlow = null; }
  setFlow() {
    const A = [], B = [], N = [], h = (x, z) => Math.max(.004, this.h(x, z)); let seed = 1;
    const lane = (P, Y, off, ty, cut) => { const n = P.length, sd = seed++; let S = 0, prev = null; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; if (i) S += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const c = [P[i][0] + nx * off, Y[i], P[i][1] + nz * off, S, nx, nz]; if (cut && cut[i]) { prev = null; continue; } if (prev) for (const [q, e] of [[prev, -1], [prev, 1], [c, 1], [prev, -1], [c, 1], [c, -1]]) { A.push(q[0], q[1], q[2], q[3]); B.push(q[4], q[5]); N.push(e, sd, ty); } prev = c; } };
    const both = (P, Y, off, ty, cut) => { if (seed % 2) seed++; lane(P, Y, off, ty, cut); lane([...P].reverse(), [...Y].reverse(), off, ty, cut && [...cut].reverse()); };
    const fine = (p, st) => { const o = []; for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(l / st)); for (let k = 0; k < n; k++) o.push([mix(p[i], p[i + 2], k / n), mix(p[i + 1], p[i + 3], k / n)]); } o.push(p.slice(-2)); return o; };
    for (const d of this.deckP) if (d.w > .02) for (const o of d.w > .035 ? [.22, .36] : [.24]) both(d.P, d.Y.map(y => y + .0016), d.w * o, 0, d.gone);
    for (const a of this.town.arts || []) { const P = fine(a.p, .08); both(P, P.map(q => h(...q) + .0022), a.w * .22, 0); }
    for (const rl of [this.lost9.rail ? null : this.town.rail, this.town.freight]) if (rl) { const P = fine(rl, .1), Y = P.map(q => h(...q) + .006); both(P, Y, .008, 2); }
    // air lanes of the core
    const T = this.world.nit, g = this.h(...T), ring = (R, y, n = 60) => { const P = Array.from({ length: n + 1 }, (_, i) => [T[0] + Math.cos(i / n * 6.28319) * R, T[1] + Math.sin(i / n * 6.28319) * R * .92]); both(P, P.map(() => g + y), .012, 3); }; ring(.72, .335);
    for (const [x, z, y] of [[10.2, 9.0, .30], [3.0, 12.2, .32], [6.7, 9.35, .29]]) { const n = 24, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, b = Math.sin(t * 3.1416) * .22; return [mix(T[0], x, t) + b * (z > T[1] ? 1 : -1), mix(T[1], z, t) + b * .6]; }); both(P, P.map((q, i) => g + mix(.36, y, i / n)), .012, 3); }
    for (const d of this.world.roads) { const P = []; for (let i = 0; i < d.p.length; i += 2) P.push([d.p[i], d.p[i + 1]]); if (P.length > 1) both(P, P.map(q => h(...q) + .012), .007, 4); }
    this.vFlow = this.vao([[0, new Float32Array(A), 4], [1, new Float32Array(B), 2], [2, new Float32Array(N), 3]]); this.nFlow = A.length / 4;
    const K = this.L.night.v, fire = K.fire.map(v => v * this.L.night.war), a = [], b = [], c = [], dot = (x, y, z, s, k, col) => { a.push(x, y, z, s); b.push(Math.sin(x * 91 + z * 57) * 9, k); c.push(...col); }, mid = v => { let x = 0, z = 0; for (const q of v.p) { x += q[0]; z += q[1]; } return [x / v.p.length, z / v.p.length]; }, kinds = this.lost9.kinds || [];
    const tw = this.vol.filter(v => v.k === 2 && v.y1 - v.g > .15).map(v => ({ v, m: mid(v) })); for (const t of tw) { if (t.v.y1 - t.v.g < .185 || tw.some(u => u !== t && u.v.y1 > t.v.y1 && Math.hypot(u.m[0] - t.m[0], u.m[1] - t.m[1]) < .022)) continue; dot(t.m[0], t.v.y1 + .004, t.m[1], 15, 0, K.beacon); }
    for (let i = 0; i < 10; i++) { const w = i / 10 * 6.28319; if (!window.CITY) dot(T[0] + Math.cos(w) * .058, g + .262, T[1] + Math.sin(w) * .058, 9, 1, [.62, .80, .95]); } dot(T[0], g + .485, T[1], 20, 0, K.beacon);
    if (!kinds.includes(9)) this.vol.forEach((v, i) => { if (v.k === 9 && v.y1 - v.g > .036 && i % 3 === 0) { const m = mid(v); dot(m[0], v.y1 + .003, m[1], 9, 1, [.62, .58, .50]); } });
    for (const m of this.hot || []) for (let i = 0; i < 2; i++) { const x = m[0] + Math.sin(m[0] * 77 + i * 2.4) * .13, z = m[1] + Math.cos(m[1] * 91 + i * 1.7) * .13; dot(x, h(x, z) + .03, z, 30, 2, fire); }
    const S = this.town.stn; if (kinds.includes(8) && S) for (const o of [-.1, .02, .12]) dot(S[0] + o, h(...S) + .015, S[1] + o * .2, 34, 2, fire); for (const q of this.lost9.at || []) dot(q[0], h(q[0], q[1]) + .015, q[1], 30, 2, fire);
    this.vSpark = this.vao([[0, new Float32Array(a), 4], [1, new Float32Array(b), 2], [2, new Float32Array(c), 3]]); this.nSpark = a.length / 4;
  }
  // the front inside the city is a see-through wall that stands between the houses
  setWall(f) { const g = this.gl, A = [], B = [], N = [], D = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], H = 1; for (const [q, r] of this.town.hx) { if (f(q, r) !== 2) continue; const m = HC.mid(q, r); D.forEach((d, i) => { const n = f(q + d[0], r + d[1]); if (n === 2) return; const c = HC.mid(q + d[0], r + d[1]); if (!n && this.raw(...c) < 0) return; const P = k => { const t = (k * 60 - 30) * Math.PI / 180; return [m[0] + Math.cos(t) * CT.R, m[1] + Math.sin(t) * CT.R]; }, a = P(i), b = P(i + 1), l = Math.hypot(c[0] - m[0], c[1] - m[1]), nx = (c[0] - m[0]) / l, nz = (c[1] - m[1]) / l; for (const [o, col] of [[-1, this.C.v.foe], [1, this.C.v.own]]) for (let k = 0; k < 4; k++) { const e = [k / 4, (k + 1) / 4].map(t => { const x = mix(a[0], b[0], t), z = mix(a[1], b[1], t); return [x, Math.max(0, this.h(x, z)), z, t]; }); const [u, w] = e; for (const [p, v] of [[u, 0], [w, 0], [w, 1], [u, 0], [w, 1], [u, 1]]) { A.push(p[0], p[1], p[2], v); B.push(...col, p[3]); N.push(nx * o, nz * o, 0); } } }); } if (this.vWall) for (const k in this.vWall) g.deleteVertexArray(this.vWall[k]); this.vWall = null; if (A.length) { this.vWall = {}; for (const th of ['day', 'night']) this.vWall[th] = this.vao([[0, new Float32Array(A.map((v, i) => i % 4 === 1 ? v + (A[i + 2] ? this.L[th].wallH : -.01) : v)), 4], [1, new Float32Array(B), 4], [2, new Float32Array(N), 3]]); } this.nWall = A.length / 4; }
  inCity(x, z) { return !!(this.ownC && this.ownC(...HC.at(x, z))); }
  // the shortest way along the streets
  way(a, b) {
    const W = 640, H = 400, K = W / CT.w, C = this.cost; if (!C || !inTile(...a, .05) || !inTile(...b, .05)) return [a, b]; const at = p => clamp((p[1] - CT.z) * K | 0, 0, H - 1) * W + clamp((p[0] - CT.x) * K | 0, 0, W - 1), s = at(a), e = at(b), D = new Float32Array(W * H).fill(1e9), F = new Int32Array(W * H).fill(-1), hp = [[0, s]]; D[s] = 0; const ex = e % W, ez = e / W | 0;
    const push = v => { let i = hp.push(v) - 1; while (i) { const p = i - 1 >> 1; if (hp[p][0] <= v[0]) break; hp[i] = hp[p]; i = p; } hp[i] = v; }, pop = () => { const t = hp[0], v = hp.pop(); if (hp.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hp[c + 1][0] < hp[c][0]) c++; if (hp[c][0] >= v[0]) break; hp[i] = hp[c]; i = c; } hp[i] = v; } return t; };
    let ok = false, it = 0; while (hp.length && it++ < 170000) { const [, u] = pop(); if (u === e) { ok = true; break; } const x = u % W, z = u / W | 0; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const v = Z * W + X, c = C[v]; if (c > 900 && v !== e) continue; const d = D[u] + (dx && dz ? 1.414 : 1) * c; if (d < D[v]) { D[v] = d; F[v] = u; push([d + Math.hypot(X - ex, Z - ez), v]); } } }
    if (!ok) return [a, b]; const P = [b]; let u = F[e], k = 0; while (u >= 0 && u !== s) { if (k++ % 3 === 0) P.push([CT.x + (u % W + .5) / K, CT.z + ((u / W | 0) + .5) / K]); u = F[u]; } P.push(a); P.reverse(); for (let n = 0; n < 2; n++) for (let i = 1; i < P.length - 1; i++) P[i] = [(P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4]; return P;
  }
  vao(at, ix) { const g = this.gl, v = g.createVertexArray(); g.bindVertexArray(v); at.forEach(([l, d, n]) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 0, 0); }); if (ix) { g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW); } g.bindVertexArray(null); return v; }
  noise(n) { const o = new Float32Array(n * n); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let amp = .5; for (const f of [4, 8, 16, 32, 64]) { const l = Array.from({ length: f * f }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const I = (i + 1) % f, J = (j + 1) % f; o[y * n + x] += amp * ((l[j * f + i] * (1 - a) + l[j * f + I] * a) * (1 - b) + (l[J * f + i] * (1 - a) + l[J * f + I] * a) * b); } amp *= .55; } let a = 9, b = -9; o.forEach(v => { a = Math.min(a, v); b = Math.max(b, v); }); return Uint8Array.from(o, v => (v - a) / (b - a) * 255); }
  setBoxes(list) { if (!this.gl) return; const g = this.gl, a = [], b = []; list.forEach(([x, z, w, d, h, r, k, y]) => { a.push(x, (y ?? this.h(x, z)) - .01, z, r); b.push(w, h + .01, d, k); }); [a, b].forEach((v, i) => { g.bindBuffer(g.ARRAY_BUFFER, this.bufI[i]); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW); }); this.nBox = list.length; this.need = true; }
  setSee(circles, slow) { const c = document.createElement('canvas'); c.width = 280; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 280, 200); x.globalCompositeOperation = 'lighten'; circles.forEach(([a, b, r, now]) => { const g = x.createRadialGradient(a * 10, b * 10, 0, a * 10, b * 10, r * 10), k = now ? '255,255,0' : '0,255,0'; g.addColorStop(0, `rgb(${k})`); g.addColorStop(.62, `rgb(${k})`); g.addColorStop(1, 'rgb(0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 280, 200); }); this.seeC = c; const to = this.first ? 1 - this.see : 0; if (this.gl) { this.tex(2 + to, c, { t: this.tSee[to] }); if (!this.first) this.tex(3, c, { t: this.tSee[1] }); } this.see = to; const inst = !this.first || calm(); this.first = true; this.seeT = inst ? null : { a: this.seeMix, b: to, t: performance.now(), d: slow ? 2200 : 700 }; if (inst) this.seeMix = to; this.need = true; }
  setOwn(f) { this.own = f; const d = new Uint8Array(512); for (let r = -1; r < 15; r++) for (let q = -8; q < 24; q++) d[(r + 1) * 32 + q + 8] = f(q, r); if (this.gl) { const g = this.gl; this.tex(4, d, { t: this.tOwn, raw: [g.R8, g.RED, g.UNSIGNED_BYTE], w: 32, h: 16, near: true }); } this.need = true; }
  size() { const r = this.host.getBoundingClientRect(), k = this.host.offsetWidth ? r.width / this.host.offsetWidth : 1; const w = this.host.offsetWidth || 1, h = this.host.offsetHeight || 1, dp = Math.min(devicePixelRatio || 1, 1.75) * this.q; this.zoomK = k || 1; if (w !== this.w || h !== this.vh || dp !== this.dp) { this.w = w; this.vh = h; this.dp = dp; this.base.width = w * dp; this.base.height = h * dp; const od = Math.min(devicePixelRatio || 1, 2); this.od = od; this.over.width = w * od; this.over.height = h * od; this.need = true; } }
  litFlat(img) { const c = document.createElement('canvas'); c.width = 2048; c.height = 1280; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 2048, 1280); const d = x.getImageData(0, 0, 2048, 1280), v = d.data; for (let i = 0; i < v.length; i += 4) { const a = v[i] / 255, g = v[i + 1] / 255, b = v[i + 2] / 255, l = a * a * .8 + a * .22 + g * .10, q = Math.min(1, a * 1.6 + g * .8 + b * 1.4); v[i] = 16 + 150 * l + 6 * b; v[i + 1] = 24 + 205 * l + 34 * b; v[i + 2] = 34 + 225 * l + 62 * b; v[i + 3] = 255 * q; } x.putImageData(d, 0, 0); return c; }
  mats() {
    const c = this.cam, f = 26 * Math.PI / 180, p = c.p * Math.PI / 180, y = c.y, ty = this.flat ? 0 : (this.ty = mix(this.ty ?? 0, this.h(c.x, c.z) * .6, this.ty == null ? 1 : .12)), T = [c.x, ty, c.z], cp = Math.cos(p), sp = Math.sin(p);
    const D = c.d * Math.max(1, .62 / (this.w / this.vh) * 1.0); this.D = D;
    const E = [T[0] + D * cp * Math.sin(y), ty + D * sp, T[2] + D * cp * Math.cos(y)]; this.eye = E;
    const F = [-cp * Math.sin(y), -sp, -cp * Math.cos(y)], R = [Math.cos(y), 0, -Math.sin(y)], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]].map(v => v); this.F = F; this.R = R; this.U = U;
    const n = D * .12, fr = D * 5 + 60, t = 1 / Math.tan(f / 2), a = this.w / this.vh, d = v => v[0] * E[0] + v[1] * E[1] + v[2] * E[2]; this.tan = Math.tan(f / 2);
    const V = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -d(R), -d(U), d(F), 1], Pm = [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0], M = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += Pm[k * 4 + j] * V[i * 4 + k]; M[i * 4 + j] = s; } this.M = M;
  }
  prj(x, y, z) { const m = this.M, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < this.D * .05) return null; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 * this.w + this.w / 2, this.vh / 2 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5 * this.vh, w]; }
  gp(x, z, up = 0) { return this.prj(x, (this.flat ? 0 : this.h(x, z)) + up, z); }
  ray(sx, sy) { const a = (sx / this.w * 2 - 1) * this.tan * this.w / this.vh, b = (1 - sy / this.vh * 2) * this.tan; return [0, 1, 2].map(i => this.F[i] + this.R[i] * a + this.U[i] * b); }
  plane(sx, sy, y = 0) { const r = this.ray(sx, sy); if (r[1] > -.02) return null; const t = (y - this.eye[1]) / r[1]; return [this.eye[0] + r[0] * t, this.eye[2] + r[2] * t]; }
  pick(sx, sy) { const r = this.ray(sx, sy), E = this.eye; if (r[1] > -.02) return null; if (this.flat) return this.plane(sx, sy); let a = (2.3 - E[1]) / r[1]; const e = (0 - E[1]) / r[1]; if (a < 0) a = 0; const n = 110; let p = a; for (let i = 1; i <= n; i++) { const t = a + (e - a) * i / n, x = E[0] + r[0] * t, z = E[2] + r[2] * t; if (E[1] + r[1] * t <= this.h(x, z)) { let lo = p, hi = t; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (E[1] + r[1] * m <= this.h(E[0] + r[0] * m, E[2] + r[2] * m)) hi = m; else lo = m; } return [E[0] + r[0] * hi, E[2] + r[2] * hi]; } p = t; } return [E[0] + r[0] * e, E[2] + r[2] * e]; }
  dmin(x, z) { return inTile(x, z, -.4) ? 2 : 1.7; }
  fit() { const c = this.cam; c.x = clamp(c.x, 1, KM.W - 1); c.z = clamp(c.z, 1, KM.H - 1); c.d = clamp(c.d, this.dmin(c.x, c.z), 40); c.p = this.flat ? 90 : clamp(c.p, 28, 90); this.need = true; }
  // how: как разгоняться, по умолчанию плавно с двух сторон
  fly(to, ms = 1100, how) { const a = { ...this.cam }; const b = { ...a, ...to }; b.d = clamp(b.d, this.dmin(b.x, b.z), 40); if (this.flat) { b.p = 90; b.y = 0; } b.x = clamp(b.x, 1, KM.W - 1); b.z = clamp(b.z, 1, KM.H - 1); while (b.y - a.y > Math.PI) a.y += 2 * Math.PI; while (a.y - b.y > Math.PI) a.y -= 2 * Math.PI; if (calm()) { this.cam = b; this.fit(); this.mats(); this.onView(); return; } this.flight = { a, b, t: performance.now(), ms, how }; this.need = true; }
  // keeps the point clear of the dock at the bottom
  look(x, z, d) { const c = this.cam, dd = d ?? Math.min(c.d, 15), s = dd * .075; this.fly({ x: x + Math.sin(c.y) * s, z: z + Math.cos(c.y) * s, d: dd }); }
  zoom(k, sx = this.w / 2, sy = this.vh / 2) { this.flight = null; const y = this.ty || 0, a = this.plane(sx, sy, y); this.cam.d = clamp(this.cam.d * k, this.dmin(this.cam.x, this.cam.z), 40); this.mats(); const b = this.plane(sx, sy, y); if (a && b) { this.cam.x += a[0] - b[0]; this.cam.z += a[1] - b[1]; } this.fit(); this.onView(); }
  on(el, ev, fn, o) { el.addEventListener(ev, fn, o); this.off.push(() => el.removeEventListener(ev, fn, o)); }
  xy(e) { const r = this.host.getBoundingClientRect(), k = this.w / (r.width || 1); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; }
  listen() {
    const o = this.over; let a = null, moved = 0, pin = null;
    this.on(o, 'pointerdown', e => { const p = this.xy(e); this.ptr.set(e.pointerId, p); try { o.setPointerCapture(e.pointerId); } catch (x) {} this.flight = null; if (this.ptr.size === 1) { a = { p, rot: e.button === 2 || e.shiftKey, g: this.plane(p[0], p[1], this.ty || 0), y: this.cam.y, t: this.cam.p }; moved = 0; } else { const [u, v] = [...this.ptr.values()]; pin = { l: Math.hypot(u[0] - v[0], u[1] - v[1]) }; moved = 99; } });
    this.on(o, 'pointermove', e => { const p = this.xy(e); if (!this.ptr.has(e.pointerId)) { this.cur = p; this.curDirty = true; return; } this.ptr.set(e.pointerId, p); if (this.ptr.size > 1 && pin) { const [u, v] = [...this.ptr.values()], l = Math.hypot(u[0] - v[0], u[1] - v[1]); this.zoom(pin.l / l, (u[0] + v[0]) / 2, (u[1] + v[1]) / 2); pin.l = l; return; } if (!a) return; moved = Math.max(moved, Math.hypot(p[0] - a.p[0], p[1] - a.p[1])); if (moved < 5) return; this.cur = null; if (a.rot) { this.cam.y = a.y - (p[0] - a.p[0]) * .006; this.cam.p = clamp(a.t + (p[1] - a.p[1]) * .15, 28, 90); this.fit(); this.onView(); } else { this.mats(); const g = this.plane(p[0], p[1], this.ty || 0); if (g && a.g) { this.cam.x += clamp(a.g[0] - g[0], -4, 4); this.cam.z += clamp(a.g[1] - g[1], -4, 4); this.fit(); } } o.style.cursor = 'grabbing'; });
    const up = e => { const p = this.xy(e); const one = this.ptr.size === 1; this.ptr.delete(e.pointerId); if (this.ptr.size === 0) { o.style.cursor = this.aim ? 'crosshair' : 'grab'; if (e.type === 'pointerup' && one && moved < 5 && e.button !== 2) { this.mats(); const g = this.pick(p[0], p[1]); if (g) this.onTap(clamp(g[0], .1, KM.W - .1), clamp(g[1], .1, KM.H - .1)); } a = null; pin = null; } else { const r = [...this.ptr.values()][0]; a = { p: r, g: this.plane(r[0], r[1], this.ty || 0), y: this.cam.y, t: this.cam.p }; } };
    this.on(o, 'pointerup', up); this.on(o, 'pointercancel', up); this.on(o, 'pointerleave', () => { this.cur = null; this.hover = null; this.onHover(null); this.need = true; }); this.on(o, 'contextmenu', e => e.preventDefault());
    this.on(this.host, 'wheel', e => { if (e.target.closest && e.target.closest('[data-scroll]')) return; e.preventDefault(); const p = this.xy(e); this.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -140, 140) * .0016), p[0], p[1]); }, { passive: false });
    this.on(o, 'keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); const s = this.cam.d * .06, c = Math.cos(this.cam.y), n = Math.sin(this.cam.y); this.cam.x += (k[0] * c + k[1] * n) * s; this.cam.z += (-k[0] * n + k[1] * c) * s; this.fit(); } else if (e.key === '+' || e.key === '=') this.zoom(.8); else if (e.key === '-') this.zoom(1.25); });
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(this.host);
  }
  loop(now) {
    this.raf = requestAnimationFrame(this.loop); if (this.paused) return; const c = this.cam; let busy = this.need || this.ptr.size;
    if (this.flight) { const f = this.flight, t = clamp((now - f.t) / f.ms, 0, 1), e = (f.how || ease)(t); for (const k of ['x', 'z', 'p', 'y']) c[k] = mix(f.a[k], f.b[k], e); c.d = Math.exp(mix(Math.log(f.a.d), Math.log(f.b.d), e)); if (t >= 1) { this.flight = null; } this.mats(); this.onView(); busy = true; }
    if (this.seeT) { const s = this.seeT, t = clamp((now - s.t) / s.d, 0, 1); this.seeMix = mix(s.a, s.b, ease(t)); if (t >= 1) this.seeT = null; busy = true; }
    if (Math.abs(this.dim - this.dimTo) > .01) { this.dim = calm() ? this.dimTo : mix(this.dim, this.dimTo, .12); busy = true; } else this.dim = this.dimTo;
    for (const k in this.moves) { busy = true; if (now - this.moves[k].t > this.moves[k].d) delete this.moves[k]; }
    if (this.curDirty && this.cur) { this.curDirty = false; const g = this.pick(...this.cur), h = g && g[0] > 0 && g[1] > 0 && g[0] < KM.W && g[1] < KM.H ? HEX.at(...g) : null; this.gc = g; const hc = h && this.zoomIn() > .3 && this.inCity(...g) ? HC.at(...g) : null; this.hover = h; this.hovC = hc; this.onHover(h && { x: g[0], z: g[1], hex: HEX.name(...h), city: hc, h: this.raw(...g) }); busy = true; }
    if (Math.abs((this.ty || 0) - this.h(c.x, c.z) * .6) > .004 && !this.flat) busy = true;
    const idle = calm() || !this.gl ? 1e9 : document.hasFocus() ? this.night ? 32 : 45 : 120; if (!busy && now - (this.last || 0) < idle) return; this.need = false;
    if (busy && this.last && this.gl && !this.shift) { const dt = now - this.last; if (dt < 400) { this.avg = mix(this.avg ?? 16, dt, .06); this.cnt = (this.cnt || 0) + 1; if (this.cnt > 45 && this.avg > 34) { this.cnt = 0; this.avg = 16; if (this.q > .6) { this.q = this.q > .8 ? .75 : .55; this.size(); } else if (this.layers > 8) this.layers = 8; } } }
    this.last = now; this.draw(now);
  }
  zoomIn() { return clamp((13.5 - this.cam.d) / 4.5, 0, 1); }
  draw(now = performance.now()) { this.mats(); if (this.lost) return; if (this.gl) this.drawGL(now); else this.drawFlat(); }
  scene(now, th) {
    const night = th === 'night', C = this.L[th], P = this.P[th], g = this.gl, c = this.cam, T = (now - this.t0) / 1000 + 40; g.viewport(0, 0, this.pw, this.ph); g.clearColor(...C.v.haze, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true); this.siege.tick(now);
    const use = p => { const { u } = p; g.useProgram(p.p); g.uniformMatrix4fv(u.uVP, false, this.M); g.uniform3fv(u.uEye, this.eye); g.uniform2f(u.uHaze, this.D * 1.08, this.D * 1.95); u.uTime && g.uniform1f(u.uTime, T); u.uPx && g.uniform1f(u.uPx, 2 * this.tan / this.vh); u.uMix && g.uniform1f(u.uMix, this.seeMix); u.uCloud && g.uniform1f(u.uCloud, this.opt.cloud * C.clouds); [['uCol', 0], ['uHgt', 1], ['uSee', 2], ['uSee2', 3], ['uOwn', 4], ['uNoise', 5], ['uCityT', night ? 10 : 6], ['uAux', 7], ['uOwnC', 8], ['uLife', 9]].forEach(([n, i]) => u[n] && g.uniform1i(u[n], i)); u.uDim && g.uniform1f(u.uDim, this.dim); u.uDp && g.uniform1f(u.uDp, this.dp); [['uHz', 'haze'], ['uCo', 'own'], ['uCf', 'foe'], ['uHb', 'hexB'], ['uHc', 'hexC'], ['uCn', 'cont'], ['uFa', 'shade'], ['uFb', 'cloud'], ['uSo', 'sOwn'], ['uSf', 'sFoe'], ['uSi', 'sIdle'], ['uWM', 'warm'], ['uWC', 'cool'], ['uNu', 'dark'], ['uNl', 'land'], ['uNs', 'sea'], ['uNh', 'shore'], ['uNw', 'wall'], ['uFx', 'flash'], ['uFr', 'fire'], ['uCh', 'carF'], ['uCb', 'carB'], ['uAi', 'air']].forEach(([n, k]) => u[n] && C.v[k] && g.uniform3fv(u[n], C.v[k])); u.uHk && g.uniform1f(u.uHk, C.hazeK); u.uGr && g.uniform1f(u.uGr, C.mute || 0); u.uTk && g.uniform4f(u.uTk, C.tOwn, C.tFoe, C.tFight, C.oC); u.uWl && g.uniform2f(u.uWl, C.wallH, C.wallW); u.uNk && g.uniform4f(u.uNk, C.win, C.str, C.cars, C.war); u.uNl2 && g.uniform1f(u.uNl2, C.winL); { const c = this.L.city; u.uCl && g.uniform3f(u.uCl, c.side, c.signs, c.boards); u.uCm && g.uniform3f(u.uCm, .35 + c.lamps * 1.3, c.windows * 2, c.dark); u.uDk && g.uniform1f(u.uDk, this.D * 1000); } return u; };
    const st = clamp((c.d - 17) / 12, 0, 1), op = clamp((c.d - 6.5) / 4, 0, 1);
    const zi = this.zoomIn(), hb = this.hover && op > .1 && !this.hovC ? this.hover : [99, 99], hs = this.hovC || [99, 99], grid = u => { g.uniform1f(u.uHex, this.opt.hex * op * mix(.667, 1, st) * C.oB); g.uniform1f(u.uTint, this.opt.hex * st); g.uniform1f(u.uTown, this.opt.hex * zi); g.uniform2f(u.uHover, hb[0], hb[1]); g.uniform2f(u.uHovC, hs[0], hs[1]); };
    let u = use(P.land); this.ground.uniforms(u); grid(u); g.uniform1f(u.uCont, this.opt.cont * this.ground.val['map.cont'] * C.oCont / .42 * (1 - st * .6)); g.uniform1f(u.uNear, clamp((14 - c.d) / 8, 0, 1));
    g.bindVertexArray(this.vLand); g.drawElements(g.TRIANGLES, this.nLand, g.UNSIGNED_INT, 0);
    u = use(P.road); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.enable(g.POLYGON_OFFSET_FILL); g.depthMask(false);
    for (const [w, m, col, up, of] of [[.034, 1.7, [.24, .18, .30, .62], .004, -3], [.020, .85, night ? [1, 1, 1, 1] : [.985, .975, .965, 1], .006, -6]]) { g.polygonOffset(of, of * 4); g.uniform4fv(u.uC, col); g.uniform1f(u.uUp, up); for (const r of this.vRoad) { const k = r.k === 1 ? 1 : .62; g.uniform1f(u.uW, w * k); g.uniform1f(u.uMin, m * k); g.bindVertexArray(r.v); g.drawArrays(g.TRIANGLE_STRIP, 0, r.n); } }
    g.disable(g.POLYGON_OFFSET_FILL); g.depthMask(true); g.disable(g.BLEND);
    if (this.vTown) { grid(use(P.town)); g.bindVertexArray(this.vTown.v); g.drawElements(g.TRIANGLES, this.vTown.n, g.UNSIGNED_INT, 0); }
    if (this.center) this.center(th, use, grid);
    this.ground.draw(th, use, grid);
    if (this.nBox) { use(P.box); g.bindVertexArray(this.vBox); g.drawArraysInstanced(g.TRIANGLES, 0, 30, this.nBox); }
    const wl = this.vWall && this.vWall[th]; if (wl && this.opt.hex) { use(P.wall); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(wl); g.drawArrays(g.TRIANGLES, 0, this.nWall); g.depthMask(true); g.disable(g.BLEND); }
    if (night && !this.vFlow && this.deckP) this.setFlow();
    if (night && this.vFlow) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); use(P.flow); g.bindVertexArray(this.vFlow); g.drawArrays(g.TRIANGLES, 0, this.nFlow); if (c.d < 17) { use(P.spark); g.bindVertexArray(this.vSpark); g.drawArrays(g.POINTS, 0, this.nSpark); } g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(true); g.disable(g.BLEND); }
    this.siege.draw(th, use);
    if (this.opt.cloud > .02) { u = use(P.fog); g.enable(g.BLEND); g.depthMask(false); g.bindVertexArray(this.vFog); const n = this.layers; g.uniform1f(u.uA, 1 - Math.pow(night ? .70 : .54, 15 / n)); for (let i = 0; i < n; i++) { g.uniform1f(u.uL, i / (n - 1)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); } g.depthMask(true); g.disable(g.BLEND); }
    g.bindVertexArray(null);
  }
  drawFlat() { if (this.night && this.cityNF) this.drawFlatN(); else this.drawFlatD(); }
  drawFlatD() {
    const x = this.base.getContext('2d'), a = this.prj(0, 0, 0), b = this.prj(KM.W, 0, KM.H), k = this.dp; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = this.C.haze; x.fillRect(0, 0, this.w, this.vh); if (!a || !b) return; const r = [a[0], a[1], b[0] - a[0], b[1] - a[1]]; x.imageSmoothingEnabled = true; x.drawImage(this.color, ...r); { const p = this.prj(CT.x, 0, CT.z), q = this.prj(CT.x + CT.w, 0, CT.z + CT.h); x.drawImage(this.cityT, p[0], p[1], q[0] - p[0], q[1] - p[1]); }
    x.lineJoin = 'round'; for (const [w, c] of [[4, 'rgba(60,45,75,.6)'], [2, '#fbf9f6']]) for (const d of this.world.roads) { x.lineWidth = w * (d.k === 1 ? 1 : .65); x.strokeStyle = c; x.beginPath(); for (let i = 0; i < d.p.length; i += 2) { const q = this.prj(d.p[i], 0, d.p[i + 1]); x.lineTo(q[0], q[1]); } x.stroke(); }
    const op = clamp((this.cam.d - 6.5) / 4, 0, 1), st = clamp((this.cam.d - 17) / 12, 0, 1); if (op > 0 && this.own) for (let i = 0; i < 14; i++) for (let j = -7; j < 17; j++) { const m = HEX.mid(j, i); if (m[0] < -1 || m[0] > 29) continue; const o = this.own(j, i); x.beginPath(); for (let k = 0; k < 6; k++) { const t = (k * 60 - 30) * Math.PI / 180, q = this.prj(m[0] + Math.cos(t), 0, m[1] + Math.sin(t)); x.lineTo(q[0], q[1]); } x.closePath(); if (o && st) { x.fillStyle = o === 1 ? this.rgba('own', .24 * st) : this.rgba('foe', .28 * st); x.fill(); } x.lineWidth = 1; x.strokeStyle = `rgba(43,31,61,${.24 * op})`; x.stroke(); }
    if (this.ownC) { const zi = this.zoomIn(), hx = (q, r, k) => { const m = HC.mid(q, r), o = []; for (let i = 0; i < 6; i++) { const t = (i * 60 - 30) * Math.PI / 180; o.push(this.prj(m[0] + Math.cos(t) * CT.R, 0, m[1] + Math.sin(t) * CT.R)); } return o; }, D = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; for (const h of this.town.hx) { const k = this.ownC(h[0], h[1]), p = hx(h[0], h[1]); x.beginPath(); p.forEach(q => x.lineTo(q[0], q[1])); x.closePath(); const a = Math.max(st, zi * .7); if (a > 0) { x.fillStyle = k === 1 ? this.rgba('own', this.C.tOwn * 1.2 * a) : k === 2 ? this.rgba('foe', this.C.tFoe * a) : `rgba(255,255,255,${.3 * a})`; x.fill(); } if (zi > .05) { x.lineWidth = 1; x.strokeStyle = `rgba(255,255,255,${.35 * zi})`; x.stroke(); } if (k === 2) D.forEach((d, i) => { const n = this.ownC(h[0] + d[0], h[1] + d[1]); if (n && n !== 2) { const a = p[i], b = p[(i + 1) % 6]; this.edge = this.edge || 0; for (const [w, c] of [[6, '#fff'], [3, this.C.foe]]) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } } }); } }
    if (this.seeC) { if (!this.fogC) this.fogC = document.createElement('canvas'); const f = this.fogC; f.width = 280; f.height = 200; const y = f.getContext('2d'), s = this.seeC.getContext('2d').getImageData(0, 0, 280, 200), o = y.createImageData(280, 200); for (let i = 0; i < s.data.length; i += 4) { const D = Math.max(1 - s.data[i + 1] / 255, (1 - s.data[i] / 255) * .4); o.data[i] = 232; o.data[i + 1] = 237; o.data[i + 2] = 242; o.data[i + 3] = D * 235 * this.opt.cloud; } y.putImageData(o, 0, 0); x.drawImage(f, ...r); }
  }
  drawFlatN() {
    const x = this.base.getContext('2d'), a = this.prj(0, 0, 0), b = this.prj(KM.W, 0, KM.H), k = this.dp; x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = this.C.haze; x.fillRect(0, 0, this.w, this.vh); if (!a || !b) return; const r = [a[0], a[1], b[0] - a[0], b[1] - a[1]]; x.imageSmoothingEnabled = true; x.drawImage(this.color, ...r); x.fillStyle = 'rgba(8,14,21,.80)'; x.fillRect(...r); { const p = this.prj(CT.x, 0, CT.z), q = this.prj(CT.x + CT.w, 0, CT.z + CT.h); x.drawImage(this.cityNF, p[0], p[1], q[0] - p[0], q[1] - p[1]); }
    x.lineJoin = 'round'; for (const [w, c] of [[4, 'rgba(8,14,21,.7)'], [2, '#7fb0cf']]) for (const d of this.world.roads) { x.lineWidth = w * (d.k === 1 ? 1 : .65); x.strokeStyle = c; x.beginPath(); for (let i = 0; i < d.p.length; i += 2) { const q = this.prj(d.p[i], 0, d.p[i + 1]); x.lineTo(q[0], q[1]); } x.stroke(); }
    const op = clamp((this.cam.d - 6.5) / 4, 0, 1), st = clamp((this.cam.d - 17) / 12, 0, 1); if (op > 0 && this.own) for (let i = 0; i < 14; i++) for (let j = -7; j < 17; j++) { const m = HEX.mid(j, i); if (m[0] < -1 || m[0] > 29) continue; const o = this.own(j, i); x.beginPath(); for (let k = 0; k < 6; k++) { const t = (k * 60 - 30) * Math.PI / 180, q = this.prj(m[0] + Math.cos(t), 0, m[1] + Math.sin(t)); x.lineTo(q[0], q[1]); } x.closePath(); if (o && st) { x.fillStyle = o === 1 ? this.rgba('own', .24 * st) : this.rgba('foe', .28 * st); x.fill(); } x.lineWidth = 1; x.strokeStyle = `rgba(43,31,61,${.24 * op})`; x.stroke(); }
    if (this.ownC) { const zi = this.zoomIn(), hx = (q, r, k) => { const m = HC.mid(q, r), o = []; for (let i = 0; i < 6; i++) { const t = (i * 60 - 30) * Math.PI / 180; o.push(this.prj(m[0] + Math.cos(t) * CT.R, 0, m[1] + Math.sin(t) * CT.R)); } return o; }, D = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; for (const h of this.town.hx) { const k = this.ownC(h[0], h[1]), p = hx(h[0], h[1]); x.beginPath(); p.forEach(q => x.lineTo(q[0], q[1])); x.closePath(); const a = Math.max(st, zi * .7); if (a > 0) { x.fillStyle = k === 1 ? this.rgba('own', this.C.tOwn * 1.2 * a) : k === 2 ? this.rgba('foe', .20 * a) : this.rgba('foe', .08 * a); x.fill(); } if (zi > .05) { x.lineWidth = 1; x.strokeStyle = `rgba(255,255,255,${.10 * zi})`; x.stroke(); } if (k === 2) D.forEach((d, i) => { const n = this.ownC(h[0] + d[0], h[1] + d[1]); if (n && n !== 2) { const a = p[i], b = p[(i + 1) % 6]; this.edge = this.edge || 0; for (const [w, c] of [[6, '#fff'], [3, this.C.foe]]) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } } }); } }
    if (this.seeC) { if (!this.fogC) this.fogC = document.createElement('canvas'); const f = this.fogC; f.width = 280; f.height = 200; const y = f.getContext('2d'), s = this.seeC.getContext('2d').getImageData(0, 0, 280, 200), o = y.createImageData(280, 200); for (let i = 0; i < s.data.length; i += 4) { const D = Math.max(1 - s.data[i + 1] / 255, (1 - s.data[i] / 255) * .4); o.data[i] = 8; o.data[i + 1] = 13; o.data[i + 2] = 19; o.data[i + 3] = D * 235 * this.opt.cloud; } y.putImageData(o, 0, 0); x.drawImage(f, ...r); }
  }
  line(pts, up = .012) { const o = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / .12)); for (let k = i ? 1 : 0; k <= n; k++) { const q = this.gp(mix(a, c, k / n), mix(b, d, k / n), up); if (q) o.push(q); } } return o; }
  ring(x, z, r) { const o = []; for (let i = 0; i <= 56; i++) { const a = i / 56 * 6.28319, q = this.gp(clamp(x + Math.cos(a) * r, 0, 28), clamp(z + Math.sin(a) * r, 0, 20), .012); if (q) o.push(q); } return o; }
  stroke(p, w, c, dash) { const x = this.ctx; if (p.length < 2) return; x.lineWidth = w; x.strokeStyle = c; x.setLineDash(dash || []); x.beginPath(); p.forEach(q => x.lineTo(q[0], q[1])); x.stroke(); x.setLineDash([]); }
  // цвет с прозрачностью
  hue(c, a = 1) { return `rgba(${[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join()},${a})`; }

  drawThread(l, now) {
    const x = this.ctx, T = this.world.nit, up = Math.cos(this.cam.p * Math.PI / 180); if (this.flat || up <= .05) return;
    const y0 = this.h(...T) + .48, top = this.eye[1] + 40, b = []; let y = y0;
    while (y < top) { const q = this.prj(T[0], y, T[1]); if (!q || q[1] < -400) { if (q) b.push(q); break; } b.push(q); y += .12 + (y - y0) * .08; }
    if (b.length < 2) return;
    const main = l.color, edge = l.haloColor; x.globalAlpha = clamp(up * 3, 0, 1);
    if (this.C === this.L.night) this.stroke(b, l.nightHalo, this.hue(l.nightHaloColor, l.nightHaloAlpha)); else this.stroke(b, l.halo, this.hue(l.haloColor, l.haloAlpha));
    this.stroke(b, l.width, main);
    if (!calm() || this.cap == null) this.cap = (now / 26000) % 1;
    for (const k of [this.cap, (this.cap + .47) % 1]) { const q = this.prj(T[0], y0 + k * 7, T[1]); if (q) { const c = l.cabin; x.fillStyle = edge; x.fillRect(q[0] - 3.5 * c, q[1] - 6 * c, 7 * c, 12 * c); x.fillStyle = main; x.fillRect(q[0] - 1.5 * c, q[1] - 4 * c, 3 * c, 8 * c); } }
    x.globalAlpha = 1;
  }
  posOf(m, now) { const v = this.moves[m.id]; if (!v || v.p.length < 2) return [m.x, m.z]; const t = ease(clamp((now - v.t) / v.d, 0, 1)); let L = 0; const l = v.p.slice(1).map((q, i) => { const s = Math.hypot(q[0] - v.p[i][0], q[1] - v.p[i][1]); L += s; return s; }); let s = t * L; for (let i = 0; i < l.length; i++) { if (s <= l[i] || i === l.length - 1) { const k = l[i] ? clamp(s / l[i], 0, 1) : 1; return [mix(v.p[i][0], v.p[i + 1][0], k), mix(v.p[i][1], v.p[i + 1][1], k)]; } s -= l[i]; } return [m.x, m.z]; }
  stop() { cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.ro && this.ro.disconnect(); const x = this.gl && this.gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); }
}
