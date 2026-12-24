// Стекло: земля в одном тоне, поверх неё слой знаков, затем свечение и дефекты монитора.
// Планета целиком рисуется в GLOBE, экран в LENS. Цвета и сила эффектов лежат в data/style.json: sky/planet и glass/planet.
const HEAD = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uR;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7)*.08;}
`;
// Шар в космосе
const GLOBE = HEAD + `
uniform sampler2D uSurf,uNet,uInfo,uOwnA,uOwnB; uniform vec3 uGlobe; uniform mat3 uRot; uniform vec2 uV,uTexel;
uniform float uS,uTime,uLit,uTerr,uHoldK,uFlat,uMesh,uStep; uniform vec3 uLo,uMid,uHi,uLamp,uGrid,uAir;
float rule(float a,float st,float k){float d=abs(fract(a/st+.5)-.5)*st/k;return smoothstep(.72+1./uS,.62,d)*smoothstep(9.,34.,st/k);}
float knot(vec2 a,float st,vec2 k){vec2 d=abs(fract(a/st+.5)-.5)*st/k;return exp(-dot(d,d)/6.)*smoothstep(22.,60.,st/max(k.x,k.y));}
vec2 at(vec2 q){float r=length(q);if(r>.9995)q*=.9995/r;vec3 d=uRot*vec3(q,sqrt(max(1.-dot(q,q),0.)));return vec2(atan(d.x,d.z)/6.2831853+.5,.5-asin(clamp(d.y,-1.,1.))/3.14159265);}
float star(vec2 p,float n){vec2 i=floor(p/n),f=p/n-i;float h=h21(i);vec2 o=vec2(h21(i+3.1),h21(i+7.7))*.8+.1;return step(.80,h)*smoothstep(1.5/n,0.,length(f-o))*(.25+.75*fract(h*91.));}
void main(){
  vec2 s=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y)/uS, q=(s-uGlobe.xy)/uGlobe.z; q.y=-q.y; float r=length(q), R=uGlobe.z;
  const vec3 sun=normalize(vec3(-.74,.26,.62));
  // космос: редкие звёзды и еле заметная туманность
  vec2 sk=s+uRot[2].xz*40.; float neb=fbm(sk*.0032+4.);
  vec3 c=uLo*(.24+.5*neb)+vec3(.030,.018,.050)*smoothstep(.45,.8,neb)+vec3(.72,.78,.86)*(star(sk,46.)*.95+star(sk+900.,19.)*.40);
  float lim=smoothstep(-.55,.85,dot(q/max(r,1e-3),normalize(sun.xy)));            // освещённая сторона края
  float body=smoothstep(1.+.8/(R*uS),1.-.8/(R*uS),r);
  if(r<1.01){
    vec2 uv=at(q), e=vec2(1./(R*uS),0.), dx=at(q+e.xy)-uv, dy=at(q+e.yx)-uv; dx.x-=round(dx.x); dy.x-=round(dy.x);
    float z=sqrt(max(1.-r*r,0.)); vec3 n=vec3(q,z); float day=smoothstep(-.30,.95,dot(n,sun));
    float g=textureGrad(uSurf,uv,dx,dy).r, lamp=textureGrad(uNet,uv,dx,dy).r; vec3 inf=textureGrad(uInfo,uv,dx,dy).rgb; float water=smoothstep(.35,.65,inf.r);
    vec3 w=uRot*n; float grit=vn(w.xy*90.+w.z*70.), murk=fbm(w.xz*3.1+w.y*2.3); g*=.90+.20*grit;
    vec3 h=mix(textureGrad(uOwnA,uv,dx,dy).rgb,textureGrad(uOwnB,uv,dx,dy).rgb,uHoldK); float sd=h.r-.5+(vn(w.xy*46.+w.z*31.)-.5)*.22+(vn(w.zy*17.-w.x*13.)-.5)*.26;
    float v=pow(clamp(g*1.12,0.,1.),1.30)*mix(.70,1.22,murk);
    vec3 k=v<.36?mix(uLo,uMid,v/.36):mix(uMid,uHi,(v-.36)/.64);
    // вода почти чёрная, у берега светлеет мелководьем
    float shelf=smoothstep(.36,.505,inf.g); vec3 sea=uLo*(.62+.5*murk)+vec3(.19,.16,.30)*shelf*shelf*(.55+.6*grit); k=mix(k,sea,water*.92);
    // владения: лёгкая окраска и рваная светящаяся граница
    float land=1.-water, foe=smoothstep(-.02,.05,sd); vec3 side=sd>0.?vec3(.66,.04,.08):vec3(.03,.20,.36);
    k=mix(k,side*(.10+.95*v),uTerr*land*(sd>0.?1.5:.55));
    float px1=max(length(vec2(dFdx(h.r),dFdy(h.r))),.0015); px1=min(px1,.08); float rim=exp(-abs(sd)/(px1*2.6+.02))*step(.02,h.r)*step(h.r,.98);
    k+=(sd>0.?vec3(1.,.13,.17):vec3(.10,.42,.9))*rim*land*.24;
    k*=mix(.30,1.32,day);
    // огни городов: ночью ярче, под противником красные
    k+=mix(uLamp,vec3(1.,.15,.19),foe)*pow(lamp,1.75)*uLit*mix(1.15,.80,day)*land;
    // облака и тень от них
    float cl=textureGrad(uInfo,uv+vec2(uTime*.00022,0.),dx,dy).b; k*=1.-.30*cl; k+=vec3(.30,.29,.36)*cl*cl*(.10+.62*day)*.42;
    // воздух: дымка к краю диска
    float haze=pow(1.-z,2.6); k=mix(k,uAir*.42*day+uLo,haze*.62*(.35+.65*lim)); k*=mix(1.,.55,smoothstep(.55,1.,r)*(1.-lim));
    c=mix(c,k,body);
    if(uFlat<.999){ vec2 ll=vec2(uv.x*360.,uv.y*180.), kk=max(vec2(length(vec2(dx.x,dy.x))*360.,length(vec2(dx.y,dy.y))*180.)*uS,vec2(1e-6));
      float near_=smoothstep(46.,76.,2./kk.y), gl=max(max(rule(ll.x,30.,kk.x),rule(ll.y,30.,kk.y))*1.3,max(max(rule(ll.x,10.,kk.x),rule(ll.y,10.,kk.y)),max(rule(ll.x,2.,kk.x),rule(ll.y,2.,kk.y))*near_*.6));
      c+=uMesh*uGrid*(gl*.17+knot(ll,10.,kk)*.50+knot(ll,2.,kk)*near_*.22)*body*mix(.7,1.,day)*(1.-uFlat); }
  }
  // атмосфера: тонкий обод на свету и мягкое сияние наружу
  float d=(r-1.)*R; float in_=exp(-max(-d,0.)/5.5)*body, out_=exp(-max(d,0.)/6.)*(1.-body);
  c+=uAir*lim*lim*(in_*.95+out_*.85+exp(-abs(d)/46.)*.17+exp(-max(d,0.)/110.)*(1.-body)*.07)+uAir*(1.-lim)*exp(-abs(d)/3.)*.06;
  float vg=length((s/uV-.5)*vec2(1.5,1.65)); c*=mix(1.22,.52,smoothstep(.2,1.12,vg));
  vec2 qg=s-uV*.5, gq=qg+qg*dot(qg,qg)/(uV.x*uV.x)*.05, gp=abs(fract(gq/uStep+.5)-.5)*uStep; float ln=1./uS;
  float gl=max(smoothstep(.7+ln,.7,gp.x),smoothstep(.7+ln,.7,gp.y)), dt=exp(-dot(gp,gp)/7.);
  c+=uMesh*mix(.16,1.,uFlat)*uGrid*(gl*.10+dt*.32)*mix(1.,.45,smoothstep(.4,1.1,vg))*mix(.62,1.,body);
  o=vec4(c,1);
}`;
const JOIN = HEAD + `uniform sampler2D uA,uB; void main(){vec2 p=gl_FragCoord.xy/uR;vec4 m=texture(uB,vec2(p.x,1.-p.y));o=vec4(texture(uA,p).rgb*(1.-m.a)+m.rgb,1);}`;
const PICK = HEAD + `uniform sampler2D uA; void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){c+=texture(uA,(gl_FragCoord.xy+vec2(i%2,i/2)-.5)/uR).rgb;}c*=.25;float m=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b));o=vec4(c*smoothstep(.34,.80,m)*(.35+.65*smoothstep(.1,.5,m-n)),1);}`;
const BLUR = HEAD + `uniform sampler2D uA; uniform vec2 uD; void main(){vec2 p=gl_FragCoord.xy/uR;vec3 c=vec3(0);float s=0.;for(int i=-7;i<=7;i++){float k=exp(-float(i*i)/18.);c+=texture(uA,p+uD*float(i)/uR).rgb*k;s+=k;}o=vec4(c/s,1);}`;
const LENS = HEAD + `
uniform sampler2D uA,uB,uC; uniform float uTime,uGlitch,uS,uDark,uBend,uEdge,uGlow,uLines,uGrain,uShade; uniform vec3 uGrid;
void main(){
  vec2 p=gl_FragCoord.xy/uR, c=p-.5; float r2=dot(c,c);
  p=.5+c*(1.+r2*.045*uBend)*(1.-.011*uBend);                                     // лёгкая бочка
  float row=floor(p.y*46.), n=h21(vec2(row,floor(uTime*18.)));
  p.x+=uGlitch*(step(.62,n)*(n-.8)*.10+sin(p.y*40.+uTime*30.)*.0015);
  float soft=smoothstep(.16,.46,r2)*1.5*uEdge, ab=(.0005+r2*.0022)*uEdge+uGlitch*.004;   // мягкие и цветные края
  vec3 a=vec3(textureLod(uA,p+c*ab,soft).r,textureLod(uA,p,soft).g,textureLod(uA,p-c*ab,soft).b);
  a+=(texture(uB,p).rgb*.62+texture(uC,p).rgb*.78)*uGlow;               // ближнее и дальнее свечение
  float y=gl_FragCoord.y/uS; a*=1.-.045*uLines*(1.-sin(y*2.1)); a*=1.+.05*uLines*smoothstep(.93,1.,fract(y/900.-uTime*.11));
  a+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.045*uGrain;
  a+=uGrid*uGlitch*step(.9,h21(vec2(row,floor(uTime*24.))))*.16;
  a*=1.-smoothstep(.22,.62,r2)*.55*uShade; a*=1.+uLines*.015*(sin(uTime*37.)*sin(uTime*5.3)-1.);
  float band=exp(-pow((fract(p.y*.5-uTime*.045)-.5)*26.,2.)); a*=1.+band*.10*uLines; a+=uLines*uGrid*band*.018*h21(vec2(floor(p.y*420.),floor(uTime*30.)));   // медленная полоса помех
  a*=1.-uDark; a=a/(1.+max(a-.75,0.)*.55);
  o=vec4(pow(max(a,0.),vec3(.94)),1);
}`;
class Glass {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('webgl2');
    this.canvas = canvas; this.P = {}; this.T = {};
    for (const [k, f] of Object.entries({ globe: GLOBE, join: JOIN, pick: PICK, blur: BLUR, lens: LENS })) this.P[k] = this.prog(f);
    g.bindVertexArray(g.createVertexArray());
    this.T.marks = this.tex();
  }
  prog(f) {
    const g = this.g, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}'], [g.FRAGMENT_SHADER, f]]) {
      const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x);
      if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); g.attachShader(p, x);
    }
    g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); }
    return { p, u };
  }
  tex(min) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_MIN_FILTER, min || g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  image(name, bmp, one, around) {
    const g = this.g, t = this.T[name] = this.tex(g.LINEAR_MIPMAP_LINEAR); g.texImage2D(g.TEXTURE_2D, 0, one ? g.R8 : g.RGB8, one ? g.RED : g.RGB, g.UNSIGNED_BYTE, bmp); g.generateMipmap(g.TEXTURE_2D);
    const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameteri(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); if (around) g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); return t;
  }
  // новая карта владений: прежняя уходит в A, свежая ложится в B
  hold(px, w, h, k, around) { const g = this.g, T = this.T, A = k + 'A', B = k + 'B', first = !T[A]; if (first) { T[A] = this.tex(); T[B] = this.tex(); } [T[A], T[B]] = [T[B], T[A]]; const put = t => { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); if (around) g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, px); }; put(T[B]); if (first) put(T[A]); }
  target(w, h, mip) { const g = this.g, t = this.tex(mip ? g.LINEAR_MIPMAP_LINEAR : 0), f = g.createFramebuffer(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  size(w, h) {
    const g = this.g; this.canvas.width = w; this.canvas.height = h; for (const b of Object.values(this.F || {})) { g.deleteTexture(b.t); g.deleteFramebuffer(b.f); }
    const a = k => [Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))];
    this.F = { g: this.target(w, h), j: this.target(w, h, 1), n1: this.target(...a(4)), n2: this.target(...a(4)), f1: this.target(...a(14)), f2: this.target(...a(14)) };
  }
  pass(k, out, tex, set = {}) {
    const g = this.g, { p, u } = this.P[k]; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, out ? out.f : null); const w = out ? out.w : this.canvas.width, h = out ? out.h : this.canvas.height; g.viewport(0, 0, w, h);
    g.uniform2f(u.uR, w, h); Object.entries(tex).forEach(([n, t], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u[n], i); });
    for (const [n, v] of Object.entries(set)) if (u[n]) typeof v === 'number' ? g.uniform1f(u[n], v) : v.length === 9 ? g.uniformMatrix3fv(u[n], false, v) : g['uniform' + v.length + 'fv'](u[n], v);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  draw(marks, set) {
    const g = this.g, T = this.T, F = this.F; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, T.marks); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, marks); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.pass('globe', F.g, { uSurf: T.surf, uNet: T.net, uInfo: T.info, uOwnA: T.ownA, uOwnB: T.ownB }, set);
    this.pass('join', F.j, { uA: F.g.t, uB: T.marks });
    this.pass('pick', F.n1, { uA: F.j.t }); this.pass('blur', F.n2, { uA: F.n1.t }, { uD: [1, 0] }); this.pass('blur', F.n1, { uA: F.n2.t }, { uD: [0, 1] });
    this.pass('blur', F.f2, { uA: F.n1.t }, { uD: [1, 0] }); this.pass('blur', F.f1, { uA: F.f2.t }, { uD: [0, 1] });
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, F.j.t); g.generateMipmap(g.TEXTURE_2D);
    this.pass('lens', null, { uA: F.j.t, uB: F.n1.t, uC: F.f1.t }, set);
  }
}
