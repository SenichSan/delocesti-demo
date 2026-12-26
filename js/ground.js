// Земля и деревья. Рисунки лежат отдельными картинками в map/materials, где что растёт говорят маски
// map/ground-cover.webp, а цвета и числа приходят из data/materials.json и меняются на ходу.
const GROUND = (() => {
  const F = [], K = [];
  for (const g of SETUP) for (const r of g.rows) (r.length === 2 ? K : F).push(g.id + '.' + r[0]);
  const def = [...F.map((id, i) => `#define P_${id.replace('.', '_')} uS[${i}]`), ...K.map((id, i) => `#define C_${id.replace('.', '_')} uK[${i}]`)].join('\n');
  const TILE = [.48, .30, .16, .70, .26, .20, .42];   // сколько километров занимает одна картинка
  // colour as seen in daylight on flat ground -> what the light then multiplies
  const FLAT = [1.218, 1.211, 1.22];
  const paint = hex => [1, 3, 5].map((i, n) => { const y = Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 1.1) / 1.13; return y / (1 - .3 * y) / FLAT[n]; });
  const plain = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const HEAD = `
  ${def}
  uniform float uS[${F.length}]; uniform vec3 uK[${K.length}];
  vec3 suns(){return vec3(1.60,1.49,1.28)*P_light_sun*vec3(1.+.12*P_light_warm,1.,1.-.16*P_light_warm);}
  vec3 skies(){return vec3(.44,.49,.60)*P_light_sky;}
  vec3 tone(vec3 c){c=c/(1.+.30*c)*1.13*P_light_lift;c=pow(clamp(c,0.,1.),vec3(.909));float g=(c.r+c.g+c.b)/3.;return clamp(mix(vec3(g),c,1.02*P_light_color),0.,1.);}
`;
  const land = MARK => `precision highp sampler2DArray;
  in vec3 p; out vec4 o; uniform sampler2D uHgt,uNoise,uCov,uLit,uCgr,uFid,uFpr; uniform sampler2DArray uMat; uniform float uCont,uNear,uFine; uniform vec3 uCn,uMean[7];` + HEAD + MARK + `
  float hh(vec2 w){vec2 t=w*40.-.5;ivec2 i=ivec2(floor(t));vec2 f=t-vec2(i);ivec2 m=ivec2(1119,799);
    float a=texelFetch(uHgt,clamp(i,ivec2(0),m),0).r,b=texelFetch(uHgt,clamp(i+ivec2(1,0),ivec2(0),m),0).r,c=texelFetch(uHgt,clamp(i+ivec2(0,1),ivec2(0),m),0).r,d=texelFetch(uHgt,clamp(i+ivec2(1,1),ivec2(0),m),0).r;
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
  vec2 gx,gy;
  // a picture without visible repeats: two shifted copies melt into each other, far away a larger copy keeps the ground alive
  vec4 pic(int m,vec2 w,float t){vec2 u=w/t,a=gx/t,b=gy/t;vec4 A;
    if(uFine>.5){float k=textureLod(uNoise,u*.085+.13*float(m),0.).r*9.,i=floor(k),f=k-i;vec2 oa=sin(vec2(3.,7.)*i),ob=sin(vec2(3.,7.)*(i+1.));vec4 q=textureGrad(uMat,vec3(u+oa,m),a,b),r=textureGrad(uMat,vec3(u+ob,m),a,b);A=mix(q,r,smoothstep(.3,.7,f-.25*(q.a-r.a)));}
    else A=textureGrad(uMat,vec3(u,m),a,b);
    return A;}
  vec4 mat(int m,vec2 w,float size,float re,float px){float t=float[7](${TILE.map(v => v.toFixed(2)).join()})[m]*size;vec4 A=pic(m,w,t);vec3 r=A.rgb/uMean[m];float far=smoothstep(t/300.,t/40.,px);if(far>.01){float T=t*8.3;vec4 B=textureGrad(uMat,vec3(w/T+.37,m),gx/T,gy/T);r=mix(r,r*mix(vec3(1.),B.rgb/uMean[m],.55),far);A.a=mix(A.a,B.a,far*.6);}return vec4(max(mix(vec3(1.),r,re),.04),A.a);}
  void main(){vec2 w=p.xz,uv=w/vec2(28.,20.);gx=dFdx(w);gy=dFdy(w);float px=sqrt(length(gx)*length(gy)),h=hh(w);
    vec4 cov=texture(uCov,uv);vec2 lit=texture(uLit,uv).rg;float e=cov.a*2.-1.,wd=e*.06/(1.-min(abs(e),.985));   // wd: km from the shore, water is above zero
    vec2 cu=(w-TO)/TSZ;float ins=step(0.,min(min(cu.x,cu.y),min(1.-cu.x,1.-cu.y)));vec2 cg=texture(uCgr,cu).rg*ins;float ck=smoothstep(.25,.75,cg.r);
    float n0=texture(uNoise,w*.043).r,n1=texture(uNoise,w*.21+.4).r,n2=texture(uNoise,w*1.05+.7).r,n3=texture(uNoise,mat2(.79,-.61,.61,.79)*w*4.7+.3).r;
    float wet=smoothstep(-px*.6,px*.6,wd);vec3 A=vec3(0.);float dir=lit.r,ao=lit.g,sh=clamp(dir/.43,0.,1.),shade=1.;
    if(wet<.999&&ck<.999){
      float t=smoothstep(.30,.70,n0*.55+n1*.30+n2*.15+(P_meadow_dry-.5)*1.1);vec4 M=mat(1,w,P_meadow_tile,P_meadow_relief,px);A=mix(C_meadow_tint,C_meadow_tint2,clamp(t+(M.a-.5)*.25,0.,1.))*M.rgb;
      // stone: slopes, bright tops, craters
      float st=cov.g*1.4+(P_rock_amount-.5)*1.1,hi=smoothstep(.34,.72,h+.14*(n1-.5)*1.6+.05*(n2-.5)*2.+(P_rock_top-.5)*.9),ba=clamp(1.-cov.b*2.,0.,1.);
      if(st>.35||hi>.01||ba>.02){vec4 R=mat(3,w,P_rock_tile,P_rock_relief,px);float j=(R.a-.5)*.35;hi=smoothstep(.22,.78,hi+j*.8);ba=smoothstep(.12,.85,ba+j*.7)*.92;float s=smoothstep(.60,.80,st+j);
        A=mix(A,C_rock_chalk*mix(vec3(1.),R.rgb,.62),hi);A=mix(A,C_rock_basalt*R.rgb,ba);A=mix(A,mix(C_rock_tint,C_rock_tint2,smoothstep(.3,.72,n2*.6+n3*.4))*R.rgb,s);}
      // salt flat
      float sa=cov.b*2.-1.;if(sa>.05){vec4 S=mat(4,w,P_salt_tile,P_salt_relief,px);float T=5.6;vec4 B=textureGrad(uMat,vec3(w/T+vec2(.11,.23),4),gx/T,gy/T);vec3 big=mix(vec3(1.),min(B.rgb/uMean[4],1.06),P_salt_cracks);A=mix(A,C_salt_tint*S.rgb*big,smoothstep(.34,.62,sa+(S.a-.5)*.35));}
      // fields under pivots
      int id=int(texelFetch(uFid,ivec2(w*50.),0).r*255.+.5);
      if(id>0){vec4 f=texelFetch(uFpr,ivec2(id-1,0),0);vec2 d=w-f.xy;float r=length(d);if(r<f.z){int ty=int(f.w);float an=fract(f.w)*6.2831853,a=atan(d.y,d.x)-an;a=a-6.2831853*floor(a/6.2831853);float ns=2.+float((id*7)%3),se=floor(a/6.2831853*ns),hs=fract(sin(float(id)*12.99+se*78.23)*43758.5);
        bool ring=ty==1||ty==2||ty==4;mat2 ro=mat2(cos(an),-sin(an),sin(an),cos(an));vec2 c=ring?vec2(a*floor(r*60.+1.)/60.,r):ro*d;float tl=.16*P_fields_tile;float g=max(length(gx),length(gy))/tl;vec4 C=textureGrad(uMat,vec3(c/tl+hs,2),vec2(g,0.),vec2(0.,g));vec3 re=max(mix(vec3(1.),C.rgb/uMean[2],P_fields_relief),.05);
        vec3 co=ty==0?C_fields_c0:ty==1?C_fields_c1:ty==2?C_fields_c2:ty==3?C_fields_c3:C_fields_c4;co=mix(co,C_fields_c3,step(.78,hs)*.55)*(.90+.22*hs)*(1.+.05*sin(r*230.));
        float se2=min(fract(a/6.2831853*ns),1.-fract(a/6.2831853*ns))*6.2831853/ns*r;co*=re*(1.-.22*(1.-smoothstep(.002,.002+px,se2)));float arm=abs(dot(d,vec2(sin(an),-cos(an)))),on=step(0.,dot(d,vec2(cos(an),sin(an))));co=mix(co,vec3(.80,.78,.72),(1.-smoothstep(.0011,.0011+px,arm))*on*smoothstep(.02,.004,px)*.8);
        float ed=smoothstep(f.z,f.z-max(px*1.5,.002),r);co*=1.-.25*smoothstep(f.z-.012,f.z-.006,r)*smoothstep(.012,.003,px);A=mix(A,co,ed*P_fields_show);}}
      // forest, its border is cut by the crowns themselves
      float T=1.-P_forest_amount,v=cov.r;if(v>T-.16){vec4 W=mat(0,w,P_forest_tile,P_forest_relief,px);float s=v+(W.a-.5)*.13;float f=smoothstep(T-.012-px*.8,T+.012+px*.8,s);A=mix(A,C_forest_tint*W.rgb,f);
        float up=texture(uCov,(w+vec2(-.684,-.729)*.017)/vec2(28.,20.)).r+(W.a-.5)*.10;shade=1.-.42*smoothstep(T-.01,T+.05,up)*(1.-f)*smoothstep(.030,.008,px);}
      // beach
      float be=smoothstep(.030,.010,(h+.012*(n2-.5))/max(P_sand_width,.02))*smoothstep(-.16,-.10,wd)*smoothstep(.80,.55,st)*step(.01,P_sand_width);if(be>.01&&h<.12){vec4 S=mat(5,w,P_sand_tile,P_sand_relief,px);A=mix(A,C_sand_tint*S.rgb*(1.-.20*smoothstep(-.012,-.002,wd)),smoothstep(.25,.7,be+(S.a-.5)*.3));}
      A*=1.+.10*(n2-.5)+.07*(n3-.5);
    }
    vec3 L=dir*shade*suns()+pow(ao,1.25)*mix(1.,shade,.35)*skies()+vec3(.09,.08,.07);vec3 c=tone(A*L);
    vec3 wa=vec3(0.);
    if(wet>.001){float dp=(max(-h,0.)*.85+min(max(wd,0.)*.32,.15)+.006)*P_water_depth;float shw=clamp(texture(uLit,uv,3.).r/.43,0.,1.);float k=smoothstep(0.,.035,dp),k2=smoothstep(.03,.30,dp);wa=mix(mix(C_water_shoal,C_water_mid,k),C_water_deep,k2)*(.74+.26*shw)*P_light_lift;
      wa=mix(wa,tone(C_sand_tint*L)*.80,(1.-smoothstep(0.,.030,dp))*.35);
      float tm=uTime*P_water_speed,t1=.42*P_water_tile;vec4 X=textureGrad(uMat,vec3(w/t1+vec2(tm*.004,tm*.0026),6),gx/t1,gy/t1),Y=textureGrad(uMat,vec3(mat2(.88,.47,-.47,.88)*w/(t1*2.7)-vec2(tm*.0021,tm*.0017),6),mat2(.88,.47,-.47,.88)*gx/(t1*2.7),mat2(.88,.47,-.47,.88)*gy/(t1*2.7));float wv=((X.g+Y.g)/uMean[6].g-2.)*mix(1.,.45,smoothstep(.0,.01,h));wa*=1.+wv*.85*P_water_waves;
      if(h<.02&&ck<.999){float sf=exp(-pow((wd-.004)/.004,2.))*.32;float ln=wd*150.+tm*.35+n3*3.+n2*4.;float ro=smoothstep(.80,.97,.5+.5*sin(ln))*smoothstep(.040,.006,wd)*smoothstep(0.,.004,wd)*smoothstep(.012,.003,px);wa+=vec3(.75,.82,.80)*(sf+ro*(.25+.5*n3))*P_water_surf;}
      c=mix(c,clamp(wa,0.,1.),wet);}
    int ks=ownS(hx(w*4.));float tw=ks>0&&ks<9?1.:0.;
    if(ck>.001){vec3 ct=texture(uCityT,cu).rgb;float gr=smoothstep(.25,.95,cg.g);vec4 G=vec4(1.);if(gr>.02&&uNear>.02)G=mat(1,w,P_meadow_tile*.6,1.,px);float n4=texture(uNoise,mat2(.79,-.61,.61,.79)*w*19.).r-.5,n5=texture(uNoise,w*41.).r-.5;
      ct*=mix(vec3(1.),C_meadow_tint/vec3(0.4355,0.4785,0.3251),gr*.8);ct*=mix(vec3(1.+((n3-.5)*.05+n4*.09+n5*.09)*uNear*P_map_town*(1.-wet)),mix(vec3(1.),G.rgb,.85*P_map_town),gr*uNear);if(wet>.01){float t1=.42*P_water_tile,tm=uTime*P_water_speed;vec4 X=textureGrad(uMat,vec3(w/t1+vec2(tm*.004,tm*.0026),6),gx/t1,gy/t1);ct*=1.+(X.g/uMean[6].g-1.)*mix(.7,.35,smoothstep(.0,.01,h))*P_water_waves*wet;}
      c=mix(c,ct,ck);}
    if(h<0.){float tm=uTime*P_water_speed,a=texture(uNoise,w*vec2(.9,2.1)+vec2(tm*.006,tm*.003)).r,b=texture(uNoise,w*vec2(1.3,2.9)-vec2(tm*.005,-tm*.004)).r;float g=smoothstep(.52,.95,a*.5+b*.55);c+=vec3(.085,.115,.13)*g*P_water_waves*(.35+.65*smoothstep(0.,-.08,h))*(1.-.55*uNear);}
    if(uCont>0.&&h>.012&&wet<.5){float v=h*10.,f=fwidth(v);float a=abs(fract(v-.5)-.5)/f;float l=(1.-smoothstep(.45,1.25,a))*smoothstep(.55,.2,f);float V=h*2.,F=fwidth(V);float A2=abs(fract(V-.5)-.5)/F;float L2=(1.-smoothstep(.8,1.8,A2))*smoothstep(.55,.2,F);c=mix(c,uCn,max(l*.24,L2*.42)*uCont*(1.-tw)*(1.-.6*uNear));}
    c=veil(c,w,step(0.,h));o=vec4(haze(mark(c,w,px),p),1.);}`;

  // ---- деревья: одна модель на породу, тысячи копий
  const GROW = `in vec3 a; in vec3 n; in vec4 i0; in vec4 i1; uniform float uFar,uUp; `;
  const tree = (MARK, night) => [GROW + HEAD + `out vec3 p,N; out vec4 k; void main(){float r=i0.w*P_trees_size,g=smoothstep(uFar,uFar*.74,distance(i0.xyz,uEye))*uUp;float c=cos(i1.z*6.2832),s=sin(i1.z*6.2832);vec3 q=vec3(c*a.x-s*a.z,a.y*P_trees_tall*(.86+.3*i1.w),s*a.x+c*a.z);
    q.xz+=vec2(sin(uTime*1.7+i0.x*31.+i0.z*17.),cos(uTime*1.3+i0.z*29.))*.035*a.y*P_trees_wind;p=i0.xyz+q*r*g;p.y-=(1.-g)*.002;N=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);k=vec4(i1.xy,a.y,g);gl_Position=g<.02?vec4(2.,2.,2.,1.):uVP*vec4(p,1.);}`,
  `in vec3 p,N; in vec4 k; out vec4 o; uniform sampler2D ${night ? '' : 'uNoise,'}uLit; uniform vec3 uTr;` + HEAD + MARK + (night
    ? `void main(){vec3 n=normalize(N);vec2 K=known(p.xz);vec3 S=lamp(p.xz);float l=max(dot(n,normalize(vec3(-.5,.7,-.5))),0.);vec3 c=mix(uNu*1.1,uNu*.9+uNl*(.10+.55*l)*(.6+.5*k.x)+S*.02*max(n.y,0.),K.y);o=vec4(haze(min(c,1.),p),1.);}`
    : `void main(){vec3 n=normalize(N);vec2 uv=p.xz/vec2(28.,20.);float lit=clamp(texture(uLit,uv).r/.40,0.,1.);float q=texture(uNoise,p.xz*46.+p.y*37.).r,q2=texture(uNoise,p.zx*121.+p.y*90.).r;n=normalize(n+vec3(q-.5,0.,q2-.5)*.9);
      vec3 A=uTr*(.68+.62*k.x)*mix(vec3(.90,1.,.95),vec3(1.22,1.05,.78),k.y)*(.62+.42*q+.36*q2);float l=dot(n,SUN);float d=max(l,0.)*.85+max(l*.5+.5,0.)*.15;float ao=.34+.66*smoothstep(.0,1.5,k.z);
      vec3 c=tone(A*(suns()*d*lit*mix(.75,1.,ao)+skies()*ao*(.72+.38*n.y)+vec3(.08,.08,.05)));c=veil(c,p.xz,1.);
      int w=ownAt(p.xz);float ti=max(uTint,uTown*.62);if(w==1||w==2)c=mix(c,oc(w),ti*(w==2?uTk.y:uTk.x)*.8);o=vec4(haze(c,p),1.);}`)];
  const blob = [GROW + HEAD + `out vec2 q; out float g; void main(){float r=i0.w*P_trees_size;g=smoothstep(uFar,uFar*.74,distance(i0.xyz,uEye))*uUp;float L=r*1.75*2.106*P_trees_tall*(.86+.3*i1.w)*.86;vec2 d=vec2(.8217,.5699);d=normalize(vec2(.6183,.6582));vec2 s=vec2(-d.y,d.x);q=a.xz;vec2 w=i0.xz+d*(L*(a.z*.5+.5)-r*.35)*g+s*a.x*r*.98*g;gl_Position=uVP*vec4(w.x,i0.y+.0012,w.y,1.);}`,
  HEAD + `in vec2 q; in float g; out vec4 o; void main(){float y=q.y*.5+.5;float r=length(vec2(q.x/mix(1.,.72,y),q.y));float a=(1.-smoothstep(.72,1.,r))*P_trees_shadow*g;o=vec4(mix(vec3(1.),vec3(.42,.47,.58),a),1.);}`];

  // ---- the two shapes
  const ico = () => { const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => { const l = Math.hypot(...p); return p.map(q => q / l); }), f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; return { v, f }; };
  // лиственное дерево вблизи это пять сросшихся шапок листвы, издали одна
  const crown = fine => { const { v, f } = ico(), P = [], N = [], I = [], L = fine ? [[0, 1.16, 0, .70], [.46, .86, .14, .56], [-.20, .80, .50, .58], [-.48, .92, -.20, .53], [.16, .76, -.52, .57]] : [[0, .98, 0, 1]];
    L.forEach(([x, y, z, r], q) => { const b = P.length / 3; v.forEach((p, i) => { const k = r * (1 + .13 * Math.sin(i * 2.7 + q * 1.9)), a = [x + p[0] * k, y + p[1] * k * .86, z + p[2] * k], c = [a[0], a[1] - .72, a[2]], l = Math.hypot(...c) || 1, n = p.map((s, m) => s * .62 + c[m] / l * .38), h = Math.hypot(...n) || 1; P.push(...a); N.push(...n.map(s => s / h)); }); f.forEach(t => I.push(...t.map(i => i + b))); }); return { P, N, I }; };
  const cone = fine => { const P = [], N = [], I = [], n = fine ? 8 : 6; (fine ? [[.0, 1.0, 1.35], [.72, .76, 1.15], [1.38, .50, 1.12]] : [[.0, 1.0, 1.5], [1.0, .62, 1.5]]).forEach(([y, r, h], q) => { const b = P.length / 3; for (let i = 0; i < n; i++) { const a = (i + q * .5) / n * 6.2832, k = r * (i % 2 ? .84 : 1.06), s = h / Math.hypot(h, r); P.push(Math.cos(a) * k, y, Math.sin(a) * k); N.push(Math.cos(a) * s, r / Math.hypot(h, r), Math.sin(a) * s); } P.push(0, y + h, 0); N.push(0, 1, 0); for (let i = 0; i < n; i++) I.push(b + i, b + n, b + (i + 1) % n); }); return { P, N, I }; };

  const CH = .32;   // деревья готовятся квадратами по 320 метров
  class Ground {
    constructor(e, d) { this.e = e; Object.assign(this, d); this.val = { ...this.val }; this.sf = new Float32Array(F.length); this.sk = new Float32Array(K.length * 3); this.mean = new Float32Array(21).fill(.5); this.pics = {}; this.small = Math.min(innerWidth, innerHeight) < 820; this.all(); this.sortTown(); }
    all() { for (const id in this.val) this.put(id, this.val[id]); }
    put(id, v) { const i = F.indexOf(id); if (i >= 0) this.sf[i] = +v; else { const j = K.indexOf(id); if (j >= 0) this.sk.set(id.startsWith('water.') ? plain(v) : paint(v), j * 3); } }
    set(id, v) { if (!(id in this.val)) return; this.val[id] = v; this.put(id, v); if (/^(forest\.amount|trees\.(count|town|pine))$/.test(id)) this.drop(); if (id === 'map.cloud') this.e.opt.cloud = v; this.e.need = true; }
    drop() { const g = this.e.gl; if (g && this.ch) this.ch.forEach(c => c && c.bufs.forEach(b => b && (g.deleteBuffer(b.b), b.vs.forEach(v => g.deleteVertexArray(v))))); this.ch = new Map(); }
    init() {
      const e = this.e, g = e.gl, R8 = [g.R8, g.RED, g.UNSIGNED_BYTE]; this.ch = new Map(); this.P = {};
      const pack = (t, u, m, n) => { g.activeTexture(g.TEXTURE0 + u); return e.tex(u, m.d, { raw: n === 4 ? [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE] : [g.RG8, g.RG, g.UNSIGNED_BYTE], w: m.w, h: m.h, mip: true }); };
      pack('cov', 13, this.cov, 4); pack('lit', 14, this.lit, 2); pack('cgr', 15, this.cgr, 2);
      const fs = e.world.fields || [], id = new Uint8Array(1400 * 1000), pr = new Float32Array(Math.max(1, fs.length) * 4), best = new Float32Array(1400 * 1000).fill(9);
      fs.forEach(([x, z, r, k, a], n) => { pr.set([x, z, r, k + a / 6.2832 * .999], n * 4); const m = r + .03; for (let j = Math.max(0, (z - m) * 50 | 0); j <= Math.min(999, (z + m) * 50 | 0); j++) for (let i = Math.max(0, (x - m) * 50 | 0); i <= Math.min(1399, (x + m) * 50 | 0); i++) { const d = Math.hypot((i + .5) / 50 - x, (j + .5) / 50 - z) - r, q = j * 1400 + i; if (d < .03 && d < best[q]) { best[q] = d; id[q] = n + 1; } } });
      e.tex(16, id, { raw: R8, w: 1400, h: 1000, near: true }); e.tex(17, pr, { raw: [g.RGBA32F, g.RGBA, g.FLOAT], w: Math.max(1, fs.length), h: 1, near: true });
      const S = this.S = this.small ? 512 : 1024, L = Math.log2(S) + 1; this.tMat = g.createTexture(); g.activeTexture(g.TEXTURE0 + 18); g.bindTexture(g.TEXTURE_2D_ARRAY, this.tMat); g.texStorage3D(g.TEXTURE_2D_ARRAY, L, g.RGBA8, S, S, 7);
      g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MAG_FILTER, g.LINEAR); const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(this.small ? 4 : 8, g.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      const grey = new Uint8Array(S * S * 4).fill(128); for (let i = 0; i < 7; i++) g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, g.RGBA, g.UNSIGNED_BYTE, grey); g.generateMipmap(g.TEXTURE_2D_ARRAY); this.mean.fill(128 / 255); for (const i in this.pics) this.setPic(+i, this.pics[i]);
      this.mesh = [crown(true), cone(true), crown(false), cone(false), { P: [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], N: Array(12).fill(0), I: [0, 1, 2, 1, 3, 2] }].map(m => { const b = d => { const q = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); return q; }, i = g.createBuffer(); g.bindVertexArray(null); const o = { p: b(m.P), n: b(m.N), i, c: m.I.length }; g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, i); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.I), g.STATIC_DRAW); return o; });
    }
    // a picture of any size becomes one layer; its height comes from brightness
    setPic(i, img) {
      this.pics[i] = img; const g = this.e.gl; if (!g || !this.tMat) return null; const S = this.S, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, S, S); const I = x.getImageData(0, 0, S, S), d = I.data, m = [0, 0, 0]; let s = 0, q = 0; const n = S * S;
      for (let k = 0; k < d.length; k += 4) { m[0] += d[k]; m[1] += d[k + 1]; m[2] += d[k + 2]; const l = d[k] * .3 + d[k + 1] * .55 + d[k + 2] * .15; s += l; q += l * l; } s /= n; const sd = Math.sqrt(Math.max(1, q / n - s * s)); for (let k = 0; k < d.length; k += 4) { const l = d[k] * .3 + d[k + 1] * .55 + d[k + 2] * .15; d[k + 3] = Math.min(255, Math.max(0, 128 + (l - s) / sd * 52)); }
      this.mean.set(m.map(v => Math.max(4, v / n) / 255), i * 3); g.activeTexture(g.TEXTURE0 + 18); g.bindTexture(g.TEXTURE_2D_ARRAY, this.tMat); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(d.buffer)); g.generateMipmap(g.TEXTURE_2D_ARRAY); this.e.need = true;
      return '#' + m.map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('');
    }
    uniforms(u) { const g = this.e.gl; [['uCov', 13], ['uLit', 14], ['uCgr', 15], ['uFid', 16], ['uFpr', 17], ['uMat', 18]].forEach(([n, i]) => u[n] && g.uniform1i(u[n], i)); u['uS[0]'] && g.uniform1fv(u['uS[0]'], this.sf); u['uK[0]'] && g.uniform3fv(u['uK[0]'], this.sk); u['uMean[0]'] && g.uniform3fv(u['uMean[0]'], this.mean); u.uFine && g.uniform1f(u.uFine, this.small || this.e.q < .6 ? 0 : 1); }
    at(m, x, z, k) { const fx = clamp(x * m.w - .5, 0, m.w - 1.001), fz = clamp(z * m.h - .5, 0, m.h - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, n = m.n, d = m.d, q = (j * m.w + i) * n + k; return ((d[q] * (1 - a) + d[q + n] * a) * (1 - b) + (d[q + m.w * n] * (1 - a) + d[q + m.w * n + n] * a) * b) / 255; }
    sortTown() { this.street = new Map(); const b = this.trees; if (!b) return; for (let i = 0; i + 5 < b.length; i += 6) { const x = (b[i] | b[i + 1] << 8) / 65535 * 14, z = (b[i + 2] | b[i + 3] << 8) / 65535 * 10 + 6, k = (x / CH | 0) + ',' + (z / CH | 0); let l = this.street.get(k); if (!l) this.street.set(k, l = []); l.push(x, z, b[i + 4] / 60 / 368, (b[i + 5] & 254) / 255); } }
    chunk(ci, cj) {
      const e = this.e, V = this.val, T = 1 - V['forest.amount'], sp = .0117 / Math.sqrt(V['trees.count']), n = Math.ceil(CH / sp), st = CH / n, A = [[], []], B = [[], []]; let s = (ci * 73856093 ^ cj * 19349663) >>> 0 || 1; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
      const put = (x, z, r, pine, lone, tn) => { if (window.MM && MM(x, z)) return; const y = e.h(x, z); (lone ? A : B)[pine ? 1 : 0].push(x, y - r * .10, z, r, tn ?? Math.pow(rnd(), 1.4), Math.pow(rnd(), 2) * (pine ? .35 : .9), rnd(), rnd()); };
      const x0 = ci * CH, z0 = cj * CH, wob = (x, z) => .5 + .28 * Math.sin(x * 5.1 + Math.sin(z * 3.3) * 1.7) + .28 * Math.sin(z * 4.3 + Math.sin(x * 2.7) * 1.9), pn = V['trees.pine'];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + (i + .5 + (rnd() - .5) * .9 + (j & 1) * .5) * st, z = z0 + (j + .5 + (rnd() - .5) * .9) * st, a = rnd(), b = rnd(); if (x < .1 || z < .1 || x > 27.9 || z > 19.9) continue; const v = this.at(this.cov, x / 28, z / 20, 0); if (v < T - .22 || v < .02) continue; const pine = wob(x, z) * .7 + b * .3 < pn * 1.15 - .08; if (v > T + (a - .5) * .03) put(x, z, (pine ? .0052 : .0060) * (.72 + .56 * b), pine, v < T + .07); else if (a < .035 * (1 - (T - v) / .22) * (1 - (T - v) / .22) + .0015) put(x, z, .0048 * (.7 + .6 * b), pine, true); }
      const L = this.street.get(ci + ',' + cj), tw = V['trees.town']; if (L) for (let i = 0; i < L.length; i += 4) if (rnd() < tw) put(L[i], L[i + 1], L[i + 2] * .92, false, true, L[i + 3]);
      if (tw > 0 && x0 < CT.x + CT.w && z0 + CH > CT.z && z0 < CT.z + CT.h) { const m = Math.ceil(CH / (.0155 / Math.sqrt(Math.max(.2, tw)))), t = CH / m; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = x0 + (i + .5 + (rnd() - .5) * .95) * t, z = z0 + (j + .5 + (rnd() - .5) * .95) * t, a = rnd(), b = rnd(), u = (x - CT.x) / CT.w, v = (z - CT.z) / CT.h; if (u < 0 || v < 0 || u > 1 || v > 1) continue; const G = this.at(this.cgr, u, v, 1); if (G < .89) continue; const den = smooth(.42, .62, wob(x * 2.3, z * 2.3)) * .85 + .10; if (a < den) put(x, z, .0052 * (.75 + .6 * b), b < .18, true); } }
      const g = e.gl, bufs = [0, 1].map(k => { const a = A[k], d = new Float32Array(a.length + B[k].length); d.set(a); d.set(B[k], a.length); if (!d.length) return null; const b = g.createBuffer(); g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); const vs = [k, k + 2, 4].map(q => { const M = this.mesh[q], v = g.createVertexArray(); g.bindVertexArray(v); [[0, M.p], [2, M.n]].forEach(([l, o]) => { g.bindBuffer(g.ARRAY_BUFFER, o); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 3, g.FLOAT, false, 0, 0); }); g.bindBuffer(g.ARRAY_BUFFER, b); [3, 4].forEach((l, i) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 4, g.FLOAT, false, 32, i * 16); g.vertexAttribDivisor(l, 1); }); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, M.i); g.bindVertexArray(null); return v; }); return { b, vs, n: d.length / 8, lone: a.length / 8 }; });
      return { bufs, y: e.h(x0 + CH / 2, z0 + CH / 2), t: 0 };
    }
    seen(far) { // squares in front of the camera, nearest first
      const e = this.e, E = e.eye, flat = Math.sqrt(Math.max(0, far * far - Math.max(0, E[1] - .7) ** 2)), o = [], tx = e.tan * e.w / e.vh, ty = e.tan, R = CH * .85 + .05; if (!flat) return o;
      for (let j = Math.max(0, (E[2] - flat) / CH | 0); j <= Math.min(20 / CH, (E[2] + flat) / CH); j++) for (let i = Math.max(0, (E[0] - flat) / CH | 0); i <= Math.min(28 / CH, (E[0] + flat) / CH); i++) { const x = (i + .5) * CH - E[0], z = (j + .5) * CH - E[2], y = e.h((i + .5) * CH, (j + .5) * CH) - E[1], d = Math.hypot(x, y, z); if (d - R > far) continue; const f = x * e.F[0] + y * e.F[1] + z * e.F[2], a = Math.abs(x * e.R[0] + y * e.R[1] + z * e.R[2]), b = Math.abs(x * e.U[0] + y * e.U[1] + z * e.U[2]); if (f < -R || a > f * tx + R * 1.5 || b > f * ty + R * 1.5) continue; o.push([d, i, j]); }
      return o.sort((a, b) => a[0] - b[0]); }
    // trees: how far they are drawn depends on the machine
    draw(th, use, grid) {
      const e = this.e, g = e.gl, far = this.val['trees.far'] * (this.small ? .95 : 1) * (e.q < .6 ? .55 : e.q < .8 ? .75 : 1); if (far < .3 || e.eye[1] > far + .6) return; const L = this.seen(far); let made = 0, more = false; const t0 = performance.now(), on = [];
      for (const [d, i, j] of L) { const k = i * 100 + j; let c = this.ch.get(k); if (!c) { if (made && performance.now() - t0 > 9) { more = true; continue; } c = this.chunk(i, j); c.b = calm() ? -1e9 : t0; this.ch.set(k, c); made++; } c.t = e.last || 0; c.d = d; c.up = 1 - Math.pow(1 - clamp((t0 - c.b) / 500, 0, 1), 3); if (c.up < 1) more = true; on.push(c); } if (more) e.need = true;
      if (this.ch.size > 420) [...this.ch].sort((a, b) => a[1].t - b[1].t).slice(0, 120).forEach(([k, c]) => { if (on.includes(c)) return; c.bufs.forEach(b => b && (g.deleteBuffer(b.b), b.vs.forEach(v => g.deleteVertexArray(v)))); this.ch.delete(k); });
      if (!this.P[th]) this.P[th] = { tree: e.make('tree', tree(LOOK[th].MARK, th === 'night'), LOOK[th].GLSL), blob: e.make('blob', blob, LOOK[th].GLSL) }; const P = this.P[th];
      if (th === 'day' && this.val['trees.shadow'] > 0) { const u = use(P.blob); this.uniforms(u); g.uniform1f(u.uFar, far); g.enable(g.BLEND); g.blendFunc(g.ZERO, g.SRC_COLOR); g.depthMask(false); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(-3, -12); for (const c of on) for (const b of c.bufs) if (b && b.lone) { g.uniform1f(u.uUp, c.up); g.bindVertexArray(b.vs[2]); g.drawElementsInstanced(g.TRIANGLES, 6, g.UNSIGNED_SHORT, 0, b.lone); } g.disable(g.POLYGON_OFFSET_FILL); g.depthMask(true); g.disable(g.BLEND); }
      const u = use(P.tree); this.uniforms(u); grid(u); g.uniform1f(u.uFar, far); const near = this.small ? 1.6 : 2.9; this.count = 0; for (const k of [0, 1]) { u.uTr && g.uniform3fv(u.uTr, paint(this.val[k ? 'trees.tint2' : 'trees.tint'])); for (const c of on) { const b = c.bufs[k]; if (!b) continue; const q = c.d > near ? 1 : 0; g.uniform1f(u.uUp, c.up); g.bindVertexArray(b.vs[q]); g.drawElementsInstanced(g.TRIANGLES, this.mesh[k + q * 2].c, g.UNSIGNED_SHORT, 0, b.n); this.count += b.n; } } g.bindVertexArray(null);
    }
  }
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  return { land, Ground };
})();
