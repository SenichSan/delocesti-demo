// Стекло: карта и всё, что нарисовано поверх неё, выходит на экран через одну линзу, как на штабной карте.
// Карта рисуется в картину, знаки и надписи (screen.js) на прозрачный лист, потом линза складывает их вместе.
// Сила каждого эффекта лежит в data/style.json, раздел glass/city.
const LENS = (() => {
  const HEAD = `#version 300 es
precision highp float; uniform vec2 uR; out vec4 o;
float h21(vec2 a){a=fract(a*vec2(.1031,.1030));a+=dot(a,a.yx+33.33);return fract((a.x+a.y)*a.x*7.31);}
`;
  return {
    // сетка ложится на карту, знаки поверх сетки
    join: HEAD + `uniform sampler2D uA,uB; uniform float uNet,uStep; uniform vec3 uGrid; void main(){vec2 p=gl_FragCoord.xy/uR;vec3 c=texture(uA,p).rgb;vec4 m=texture(uB,vec2(p.x,1.-p.y));
      vec2 d=abs(mod(gl_FragCoord.xy-uR*.5+uStep*.5,uStep)-uStep*.5);float w=max(.75,uStep*.009),l=max(1.-smoothstep(w*.5,w*1.2,d.x),1.-smoothstep(w*.5,w*1.2,d.y)),k=exp(-dot(d,d)/(w*w*7.));
      c+=uGrid*(l*.22+k*.75)*uNet;o=vec4(c*(1.-m.a)+m.rgb,1.);}`,
    // светится то, что нарисовано знаками; от самой карты только самое яркое
    pick: HEAD + `uniform sampler2D uA,uB; uniform float uOwn; vec3 f(vec3 c,float a){float m=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b));return c*smoothstep(a,a+.46,m)*(.35+.65*smoothstep(.1,.5,m-n));}
      void main(){vec3 c=vec3(0.),q=vec3(0.);for(int i=0;i<4;i++){vec2 p=(gl_FragCoord.xy+vec2(i%2,i/2)-.5)/uR;c+=texture(uA,p).rgb;q+=texture(uB,vec2(p.x,1.-p.y)).rgb;}o=vec4(f(q*.25,.34)+f(c*.25,.52)*uOwn,1.);}`,
    blur: HEAD + `uniform sampler2D uA; uniform vec2 uD; void main(){vec2 p=gl_FragCoord.xy/uR;vec3 c=vec3(0.);float s=0.;for(int i=-7;i<=7;i++){float k=exp(-float(i*i)/18.);c+=texture(uA,p+uD*float(i)/uR).rgb*k;s+=k;}o=vec4(c/s,1.);}`,
    lens: HEAD + `uniform sampler2D uA,uB,uC; uniform float uTime,uGlitch,uS,uDark,uBend,uEdge,uGlow,uLines,uGrain,uShade; uniform vec3 uGrid;
      void main(){
        vec2 p=gl_FragCoord.xy/uR,c=p-.5;float r2=dot(c,c);
        p=.5+c*(1.+r2*.045*uBend)*(1.-.011*uBend);                       // лёгкая бочка, та же формула в bend()
        float row=floor(p.y*46.),n=h21(vec2(row,floor(uTime*18.)));
        p.x+=uGlitch*(step(.62,n)*(n-.8)*.10+sin(p.y*40.+uTime*30.)*.0015);
        float soft=smoothstep(.20,.48,r2)*1.3*uEdge,ab=(.0004+r2*.0020)*uEdge+uGlitch*.004;   // мягкие и цветные края
        vec3 a=vec3(textureLod(uA,p+c*ab,soft).r,textureLod(uA,p,soft).g,textureLod(uA,p-c*ab,soft).b);
        a+=(texture(uB,p).rgb*.55+texture(uC,p).rgb*.70)*uGlow;           // ближнее и дальнее свечение
        float y=gl_FragCoord.y/uS;a*=1.-.045*uLines*(1.-sin(y*2.1));a*=1.+.04*uLines*smoothstep(.93,1.,fract(y/900.-uTime*.11));
        a+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.045*uGrain;
        a+=uGrid*uGlitch*step(.9,h21(vec2(row,floor(uTime*24.))))*.16;
        a*=1.-smoothstep(.22,.62,r2)*.55*uShade;
        float band=exp(-pow((fract(p.y*.5-uTime*.045)-.5)*26.,2.));a*=1.+band*.08*uLines;   // медленная полоса помех
        a*=1.-uDark;a=a/(1.+max(a-.75,0.)*.55);o=vec4(pow(max(a,0.),vec3(.95)),1.);
      }`
  };
})();

class Glass extends Relief {
  get glass() { return true; }
  get set() { return DATA.files.style.glass.city; }
  // картина карты может быть грубее экрана, если машина не тянет; знаки и буквы всегда чёткие
  get pw() { return this.sw || 2; }
  get ph() { return this.sh || 2; }

  initGL() {
    super.initGL(); const g = this.gl; this.fb = null; this.out = null; this.LP = {}; this.empty = g.createVertexArray();
    for (const k in LENS) {
      const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}'], [g.FRAGMENT_SHADER, LENS[k]]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error('lens ' + k + ' ' + g.getShaderInfoLog(x)); g.attachShader(p, x); }
      g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } this.LP[k] = { p, u };
    }
    this.tInk = this.plate(20, 2, 2); this.fresh = true; if (this.w) { this.w = 0; this.size(); }
  }
  // своя картинка на свободном месте: места 0–18 заняты картой
  plate(unit, w, h, mip) { const g = this.gl, t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  target(unit, w, h, mip) { const g = this.gl, t = this.plate(unit, w, h, mip), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h, unit }; }
  frames() {
    const g = this.gl; if (this.fb && this.fb.w === this.pw && this.fb.h === this.ph && this.fb.W === this.base.width && this.fb.H === this.base.height) return this.fb;
    if (this.fb) { for (const k of ['map', 'all', 'n1', 'n2', 'f1', 'f2']) { g.deleteTexture(this.fb[k].t); g.deleteFramebuffer(this.fb[k].f); } g.deleteFramebuffer(this.fb.m); g.deleteRenderbuffer(this.fb.c); g.deleteRenderbuffer(this.fb.z); }
    const w = this.pw, h = this.ph, W = this.base.width, H = this.base.height, n = Math.min(4, g.getParameter(g.MAX_SAMPLES)), F = this.fb = { w, h, W, H }, a = k => [Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k))];
    const rb = f => { const q = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, q); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, f, w, h); return q; }; F.c = rb(g.RGBA8); F.z = rb(g.DEPTH_COMPONENT24);
    F.m = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, F.m); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, F.c); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, F.z);
    F.map = this.target(21, w, h); F.all = this.target(22, W, H, true); F.n1 = this.target(23, ...a(4)); F.n2 = this.target(24, ...a(4)); F.f1 = this.target(25, ...a(14)); F.f2 = this.target(26, ...a(14)); g.bindFramebuffer(g.FRAMEBUFFER, null); return F;
  }
  pass(k, out, tex, set = {}) {
    const g = this.gl, { p, u } = this.LP[k], w = out ? out.w : this.base.width, h = out ? out.h : this.base.height; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, out ? out.f : null); g.viewport(0, 0, w, h); g.uniform2f(u.uR, w, h);
    for (const n in tex) g.uniform1i(u[n], tex[n]); for (const n in set) if (u[n]) typeof set[n] === 'number' ? g.uniform1f(u[n], set[n]) : g['uniform' + set[n].length + 'fv'](u[n], set[n]); g.drawArrays(g.TRIANGLES, 0, 3);
  }

  size() {
    const h0 = this.host, w = h0.offsetWidth || 1, h = h0.offsetHeight || 1, dpr = Math.min(devicePixelRatio || 1, 2), od = dpr * Math.min(1, 2560 / (w * dpr)), dp = Math.min(od, 1.75) * this.q; if (w === this.w && h === this.vh && dp === this.dp && od === this.od) return;
    if (!this.ink) { this.ink = this.gl ? document.createElement('canvas') : this.over; this.ctx = this.ink.getContext('2d'); }
    this.w = w; this.vh = h; this.dp = dp; this.od = od; this.base.width = Math.round(w * od); this.base.height = Math.round(h * od); this.sw = Math.max(2, Math.round(w * dp)); this.sh = Math.max(2, Math.round(h * dp)); this.ink.width = this.base.width; this.ink.height = this.base.height; this.fresh = true; this.need = true; this.onSize && this.onSize();
  }

  // место касания с поправкой на выпуклое стекло, и обратно
  bend([x, y]) { if (!this.gl) return [x, y]; const b = this.set.bend, a = x / this.w - .5, c = y / this.vh - .5, f = (1 + (a * a + c * c) * .045 * b) * (1 - .011 * b); return [(.5 + a * f) * this.w, (.5 + c * f) * this.vh]; }
  unbend([sx, sy]) { let x = sx, y = sy; for (let i = 0; i < 5; i++) { const l = this.bend([x, y]); x += sx - l[0]; y += sy - l[1]; } return [x, y]; }
  xy(e) { return this.bend(super.xy(e)); }

  // приборы и карточки нарисованы на том же холсте, поэтому сначала спрашиваем их, а потом карту
  listen() {
    const o = this.over, S = () => this.screen; let d = null;
    const stop = e => { e.stopImmediatePropagation(); this.cur = null; if (this.hover) { this.hover = this.hovC = null; this.onHover(null); this.need = true; } };
    this.on(o, 'pointerdown', e => { const p = this.xy(e), it = S() && !this.ptr.size && S().hit(p); d = null; if (!it) return; d = { it, p, y: p[1], id: e.pointerId, far: 0 }; try { o.setPointerCapture(e.pointerId); } catch (x) {} S().point(p); stop(e); });
    this.on(o, 'pointermove', e => { const p = this.xy(e); if (d && d.id === e.pointerId) { d.far = Math.max(d.far, Math.hypot(p[0] - d.p[0], p[1] - d.p[1])); if (d.it.roll && d.far > 5) d.it.roll(d.y - p[1]); d.y = p[1]; stop(e); return; } if (this.ptr.size || !S()) return; if (S().point(p)) { o.style.cursor = 'pointer'; stop(e); } else o.style.cursor = this.aim ? 'crosshair' : 'grab'; });
    const up = e => { this.tapP = this.xy(e); if (!d || d.id !== e.pointerId) return; const { it, far } = d; d = null; e.stopImmediatePropagation(); if (e.type === 'pointerup' && far < 6 && it.go) it.go(); if (e.pointerType === 'touch') S().point(null); };
    this.on(o, 'pointerup', up); this.on(o, 'pointercancel', up); this.on(o, 'pointerleave', () => S() && S().point(null));
    this.on(this.host, 'wheel', e => { const it = S() && S().hit(this.xy(e)); if (it && it.roll) { it.roll(e.deltaY * (e.deltaMode ? 24 : 1)); e.preventDefault(); e.stopImmediatePropagation(); } }, { passive: false });
    super.listen();
  }

  jolt(k = 1) { if (!calm()) { this.pulse = k; this.need = true; } }
  draw(now = performance.now()) {
    this.mats(); if (this.lost) return; const n0 = this.night, dt = Math.min(.1, (now - (this.drawn || now)) / 1000); this.drawn = now; this.pulse = Math.max(0, (this.pulse || 0) - dt * 2.2); if (this.pulse > 0) this.need = true;
    if (!this.gl) { this.drawFlat(); if (!n0) { const x = this.base.getContext('2d'); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#6f6c7d'; x.fillRect(0, 0, this.w, this.vh); x.globalCompositeOperation = 'source-over'; } if (this.screen) { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.ink.width, this.ink.height); this.screen.paint(now); } return; }
    const g = this.gl, F = this.frames(), s = this.set, n = n0; this.out = F.m; g.bindFramebuffer(g.FRAMEBUFFER, F.m); this.drawGL(now);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, F.m); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, F.map.f); g.blitFramebuffer(0, 0, F.w, F.h, 0, 0, F.w, F.h, g.COLOR_BUFFER_BIT, g.NEAREST);
    if (this.screen && (this.screen.stale(now) || this.fresh)) { this.screen.paint(now); this.fresh = false; g.activeTexture(g.TEXTURE0 + 20); g.bindTexture(g.TEXTURE_2D, this.tInk); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.ink); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.bindVertexArray(this.empty); const grid = [1, 3, 5].map(i => parseInt(s.grid.slice(i, i + 2), 16) / 255), k = this.od;
    this.pass('join', F.all, { uA: 21, uB: 20 }, { uNet: s.net * (n ? s.nightNet : 1), uStep: s.step * k * (this.unit || 1), uGrid: grid });
    this.pass('pick', F.n1, { uA: 21, uB: 20 }, { uOwn: n ? s.nightLight : s.dayLight }); this.pass('blur', F.n2, { uA: 23 }, { uD: [1, 0] }); this.pass('blur', F.n1, { uA: 24 }, { uD: [0, 1] }); this.pass('blur', F.f2, { uA: 23 }, { uD: [1, 0] }); this.pass('blur', F.f1, { uA: 26 }, { uD: [0, 1] });
    g.activeTexture(g.TEXTURE0 + 22); g.bindTexture(g.TEXTURE_2D, F.all.t); g.generateMipmap(g.TEXTURE_2D);
    this.pass('lens', null, { uA: 22, uB: 23, uC: 25 }, { uTime: calm() ? 3 : (now - this.t0) / 1000 % 600, uGlitch: this.pulse, uS: k, uDark: this.fade || 0, uBend: s.bend, uEdge: s.edge, uGlow: s.glow, uLines: s.lines, uGrain: s.grain, uShade: s.shade, uGrid: grid });
    g.bindVertexArray(null); g.enable(g.DEPTH_TEST);
  }
}
