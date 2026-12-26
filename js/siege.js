// Жизнь города у линии фронта. Это картинка, а не правила: на ход игры она не влияет.
// Одно событие тянет за собой другое: снаряд летит, бьёт, сеть моргает, кварталы гаснут волной,
// остаётся пожар с дымом, потом свет возвращается по одному кварталу.
//   map()   раскладывает город на кварталы вдоль улиц и считает, кто как близко к фронту
//   tick()  двигает события и складывает свет в одну картинку: R окна и фонари, G вспышки, B пожары, A машины
//   draw()  рисует дым, трассеры и огни
// Силу всего задаёт data/style.json, раздел sky.war.
const SIEGE_GL = {
  puff: [`in vec4 i0; in vec4 i1; uniform vec3 uR,uU; out vec2 q; out float al,li,sd; out vec3 p; void main(){vec2 c=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;q=c;al=i1.x;li=i1.z;sd=i1.w;float s=sin(i1.y),k=cos(i1.y);vec2 r=vec2(c.x*k-c.y*s,c.x*s+c.y*k)*i0.w;p=i0.xyz+uR*r.x+uU*r.y;gl_Position=uVP*vec4(p,1.);}`,
    `in vec2 q; in float al,li,sd; in vec3 p; out vec4 o; uniform sampler2D uNoise; uniform vec3 uSm,uFr; void main(){float d=length(q);if(d>1.)discard;float n=texture(uNoise,q*.16+sd).r*.62+texture(uNoise,q*.43+sd*1.7+uTime*.01).r*.38;float a=smoothstep(1.,.15,d+(n-.5)*1.1)*al;if(a<.004)discard;vec3 c=uSm*(.45+1.15*n);c+=uFr*li*(.35+n)*smoothstep(1.1,.0,d);o=vec4(haze(c,p),a);}`],
  dot: [`in vec4 a; in vec3 n; uniform float uDp; out vec3 c; void main(){c=n;vec4 q=uVP*vec4(a.xyz,1.);gl_Position=q;gl_PointSize=max(1.5,a.w*uDp*clamp(7./q.w,.42,2.4));}`,
    `in vec3 c; out vec4 o; void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;o=vec4(c*(exp(-d*d*9.)+.14*(1.-d)*(1.-d)),1.);}`]
};

class Siege {
  constructor(E) { this.E = E; this.W = 400; this.H = 250; this.t = 0; this.last = 0; this.shells = []; this.flash = []; this.fires = []; this.blow = 1.5; this.seed = 7; }
  get set() { return DATA.files.style.sky.war; }
  rnd() { return (this.seed = this.seed * 16807 % 2147483647) / 2147483647; }
  pick(a) { return a[this.rnd() * a.length | 0]; }

  init() {
    const E = this.E, g = E.gl; this.P = {}; for (const th of ['day', 'night']) this.P[th] = Object.fromEntries(Object.entries(SIEGE_GL).map(([k, s]) => [k, E.make('siege ' + k, s, LOOK[th].GLSL)]));
    const vao = (n, at) => { const v = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b); for (const [l, c, o] of at) { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, c, g.FLOAT, false, n * 4, o * 4); if (l > 2) g.vertexAttribDivisor(l, 1); } g.bindVertexArray(null); return { v, b }; };
    this.vPuff = vao(8, [[3, 4, 0], [4, 4, 4]]); this.vDot = vao(7, [[0, 4, 0], [2, 3, 4]]); this.tLife = null; if (this.cell) this.light();
  }

  // ——— кварталы: растут от своих середин и упираются в улицы, поэтому гаснут по улицам, а не кругами
  blocks() {
    const { W, H } = this, C = this.E.cost, cell = this.cell = new Uint16Array(W * H).fill(65535), D = new Float32Array(W * H).fill(1e9), mid = this.mid = [], Q = []; const step = .30 / (CT.w / W);
    const road = (x, y) => C && C[Math.min(399, y * 400 / H | 0) * 640 + Math.min(639, x * 640 / W | 0)] < 4 ? 5 : 1;
    const push = v => { let i = Q.push(v) - 1; while (i) { const p = i - 1 >> 1; if (Q[p][0] <= v[0]) break; Q[i] = Q[p]; i = p; } Q[i] = v; }, pop = () => { const t = Q[0], v = Q.pop(); if (Q.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[c][0] >= v[0]) break; Q[i] = Q[c]; i = c; } Q[i] = v; } return t; };
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) { const X = clamp(x + (this.rnd() - .5) * step * .8 | 0, 0, W - 1), Y = clamp(y + (this.rnd() - .5) * step * .8 | 0, 0, H - 1), i = Y * W + X; D[i] = 0; cell[i] = mid.length; mid.push([CT.x + (X + .5) / W * CT.w, CT.z + (Y + .5) / H * CT.h]); push([0, i]); }
    while (Q.length) { const [d, i] = pop(); if (d > D[i]) continue; const x = i % W, y = i / W | 0; for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X, n = d + road(X, Y); if (n < D[j]) { D[j] = n; cell[j] = cell[i]; push([n, j]); } } }
    const N = mid.map(() => new Set()); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x, a = cell[i]; for (const b of [cell[i + 1], cell[i + W]]) if (a !== b) { N[a].add(b); N[b].add(a); } } this.near = N.map(s => [...s]);
    this.pw = mid.map(() => ({ v: 1, s: 'on', t: 0, to: 0 }));
  }

  // ——— фронт сдвинулся: заново считаем, где живо, где темно и откуда стреляют
  map(f, off) {
    const E = this.E, { W, H } = this; if (!this.cell) this.blocks(); this.E.L || E.look0(); const front = E.L.night.front, depth = Math.max(.3, this.set.depth), foe = [], base = this.base = new Float32Array(W * H), fr = new Float32Array(this.mid.length); this.edge = []; this.ours = []; this.theirs = []; this.rear = [];
    const D = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; for (const [q, r] of E.town.hx) { const k = f(q, r), m = HC.mid(q, r); if (k > 1) foe.push(m); const nb = D.map(d => f(q + d[0], r + d[1])); if (k === 1 && nb.some(n => n > 1)) this.ours.push(m); if (k === 2 && nb.some(n => n === 1 || n === 3)) this.theirs.push(m); if (k === 3) { this.ours.push(m); this.theirs.push(m); }
      if (k === 2) D.forEach((d, i) => { const n = nb[i]; if (n !== 1 && n !== 3) return; const c = HC.mid(q + d[0], r + d[1]), P = t => { const a = (t * 60 - 30) * Math.PI / 180; return [m[0] + Math.cos(a) * CT.R, m[1] + Math.sin(a) * CT.R]; }; this.edge.push([P(i), P(i + 1), (c[0] - m[0]) / Math.hypot(c[0] - m[0], c[1] - m[1]), (c[1] - m[1]) / Math.hypot(c[0] - m[0], c[1] - m[1])]); }); }
    const far = (x, z) => { let a = 99; for (const m of foe) { const u = m[0] - x, v = m[1] - z, l = u * u + v * v; if (l < a) a = l; } return Math.sqrt(a); };
    for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) { const x = CT.x + (i + 1) / W * CT.w, z = CT.z + (j + 1) / H * CT.h; let t = clamp((far(x, z) - .28) / front, 0, 1); t = t * t * (3 - 2 * t); t = off.size && off.has(HC.at(x, z).join()) ? 0 : .07 + .93 * t; for (const k of [0, 1, W, W + 1]) base[j * W + i + k] = t; }
    this.mid.forEach((m, i) => { const h = HC.at(...m), k = f(...h), a = far(...m); fr[i] = k === 1 || k === 3 ? clamp(1 - (a - .2) / depth, 0, 1) : 0; if (off.has(h.join())) fr[i] = 0; if (k === 1 && a > depth + .4 && a < 6) this.rear.push(m); }); this.fr = fr; this.pw.forEach((p, i) => { if (!fr[i]) { p.v = 1; p.s = 'on'; } });
    // постоянные пожары: спорные гексы, часть кварталов на самой линии и всё, что разрушено раньше
    const F = this.stay = [], add = (x, z, k) => F.push({ x, z, k, y: E.h(x, z), ph: (x * 7.3 + z * 3.1) % 6.28, at: -99 }); for (const m of E.hot || []) add(m[0] + Math.sin(m[0] * 77) * .1, m[1] + Math.cos(m[1] * 91) * .1, 1); [...this.ours, ...this.theirs].forEach((m, i) => { const h = Math.abs(Math.sin(m[0] * 127.1 + m[1] * 311.7) * 43758.5) % 1; if (h < .16 && !(E.hot || []).includes(m)) add(m[0] + (h - .08) * 1.6, m[1] + (.08 - h) * 1.3, .55 + h * 2); }); for (const q of E.lost9 && E.lost9.at || []) add(q[0], q[1], .8);
    this.fires = this.fires.filter(q => q.till); this.dirty = true; if (calm()) this.still(); this.light();
  }
  // без движения: часть кварталов у фронта просто стоит тёмной
  still() { this.pw.forEach((p, i) => { p.v = this.fr[i] > .12 && Math.abs(Math.sin(i * 12.98) * 43758.5) % 1 < this.fr[i] * .42 * this.set.outage ? 0 : 1; }); }

  // ——— сеть
  fail(i, sharp, gen = 0, wait = 0) { const p = this.pw[i]; if (p.s !== 'on' || !this.fr[i]) return; p.s = 'drop'; p.t = this.t + wait; p.to = p.t + (sharp ? .25 : .9 + this.rnd() * 1.1); p.gen = gen; p.sharp = sharp; }
  grid(dt) {
    const S = this.set, fr = this.fr, t = this.t; for (let i = 0; i < this.pw.length; i++) { const p = this.pw[i], f = fr[i]; if (!f) continue;
      if (p.s === 'on') { p.v = Math.min(1, p.v + dt * .7); if (this.rnd() < dt * .010 * S.outage * S.heat * (.12 + f * f)) this.fail(i, false); else if (p.dip > t) p.v = Math.max(.55, p.v - dt * 3); else if (this.rnd() < dt * .05 * f * S.outage * S.heat) p.dip = t + .12 + this.rnd() * .25; }
      else if (p.s === 'drop') { if (t < p.t) continue; if (t < p.to) { { const u = (t - p.t) / (p.to - p.t); p.v = (1 - u * u) * (.78 + .22 * Math.sin(t * 13 + i)); continue; } } p.v = 0; p.s = 'off'; p.t = t + (12 + this.rnd() * 24) * (p.sharp ? 1.3 : 1); if (p.gen < 5) for (const j of this.near[i]) if (this.rnd() < .06 + .34 * fr[j]) this.fail(j, false, p.gen + 1, .5 + this.rnd() * 1.4); }
      else if (p.s === 'off') { if (t > p.t) { p.s = 'back'; p.t = t; p.to = t + .3 + this.rnd() * .7; } }
      else { if (t < p.to) p.v = .3 * (t - p.t) / (p.to - p.t); else { p.s = 'on'; p.v = .3; for (const j of this.near[i]) { const n = this.pw[j]; if (n.s === 'off' && n.t > t + 1 && this.rnd() < .6) n.t = t + .8 + this.rnd() * 2.4; } } } }
  }

  // ——— огонь
  salvo() {
    const S = this.set, foeFires = this.rnd() < .58, T = foeFires ? this.ours : this.theirs; if (!T.length) return; const deep = foeFires && this.rear.length && this.rnd() < .07; let m = this.pick(deep ? this.rear : T); const jit = r => (this.rnd() - .5) * r, tx = m[0] + jit(.4) + (foeFires && !deep ? this.away(m)[0] * this.rnd() * .5 : 0), tz = m[1] + jit(.4) + (foeFires && !deep ? this.away(m)[1] * this.rnd() * .5 : 0);
    let from = foeFires ? this.pick(this.theirs) : this.rear.length ? this.pick(this.rear) : this.pick(this.ours); if (!from) return; const n = deep ? 1 : 1 + (this.rnd() * 2.2 | 0); let w = 0; for (let i = 0; i < n; i++) { const L = Math.hypot(from[0] - tx, from[1] - tz); this.shells.push({ ax: from[0] + jit(.08), az: from[1] + jit(.08), bx: tx + jit(.24), bz: tz + jit(.24), at: this.t + w, d: .55 + L * .16, h: .10 + L * .16, k: deep ? 1.5 : .7 + this.rnd() * .5, own: !foeFires }); w += .5 + this.rnd() * 1.1; }
  }
  away(m) { const e = this.edge.length && this.edge.reduce((a, b) => (Math.hypot(b[0][0] - m[0], b[0][1] - m[1]) < Math.hypot(a[0][0] - m[0], a[0][1] - m[1]) ? b : a)); return e ? [e[2], e[3]] : [0, 0]; }
  hit(s) {
    const E = this.E, x = s.bx, z = s.bz; this.flash.push({ x, z, y: E.h(x, z) + .02, k: s.k, at: this.t }); const wet = E.raw(x, z) < 0; if (wet) return; const R = .16 + s.k * .14; this.mid.forEach((m, i) => { const d = Math.hypot(m[0] - x, m[1] - z); if (d < R) this.fail(i, true, 1); else if (d < R * 3) this.pw[i].dip = this.t + .2 + this.rnd() * .3; });
    if (this.fires.length < 16 && this.rnd() < .75) { const big = this.rnd() < .4 || s.k > 1.3; this.fires.push({ x, z, y: E.h(x, z), k: (big ? .9 : .4) * s.k, ph: this.rnd() * 6, at: this.t, till: this.t + (big ? 34 : 13) + this.rnd() * 14 }); }
  }
  burn(q) { const a = this.t - q.at, b = q.till ? q.till - this.t : 99; return q.k * clamp(a / 1.5, 0, 1) * clamp(b / 6, 0, 1); }

  tick(now) {
    if (!this.cell || now === this.seen) return; this.seen = now; const dt = Math.min(.1, (now - (this.last || now)) / 1000); this.last = now; if (calm()) { this.t = 40; if (this.dirty) this.light(); return; } this.step(dt); if (now - (this.lit || 0) > 40) { this.lit = now; this.light(); }
  }
  step(dt) {
    this.t += dt; const S = this.set; this.grid(dt); if (S.heat > 0 && this.t > this.blow) { this.salvo(); this.blow = this.t + (.5 + this.rnd() * 2.6) / S.heat; }
    this.shells = this.shells.filter(s => { if (this.t < s.at) return true; if (!s.gone) { s.gone = 1; this.flash.push({ x: s.ax, z: s.az, y: this.E.h(s.ax, s.az) + .03, k: .28, at: this.t }); } if (this.t < s.at + s.d) return true; if (!s.done) { s.done = this.t; this.hit(s); } return this.t < s.done + .25; });
    this.flash = this.flash.filter(q => this.t - q.at < 1.3); this.fires = this.fires.filter(q => this.t < q.till);
  }
  power(q) { const a = this.t - q.at; return q.k * (Math.exp(-a / .11) + (a > .14 ? .6 * Math.exp(-(a - .14) / .26) : 0)); }

  // ——— всё, что светит, в одну картинку для видеокарты
  light() {
    const { W, H, base, cell, pw, E } = this; if (!E.gl) return; const n = W * H, d = this.pix || (this.pix = new Uint8Array(n * 4)), G = this.G || (this.G = new Float32Array(n)), B = this.B || (this.B = new Float32Array(n)); G.fill(0); B.fill(0);
    const spot = (A, x, z, k, r, tail) => { const cx = (x - CT.x) / CT.w * W, cy = (z - CT.z) / CT.h * H, R = Math.ceil(tail * 3), s = CT.w / W, r2 = r * r; for (let j = Math.max(0, cy - R | 0); j < Math.min(H, cy + R); j++) for (let i = Math.max(0, cx - R | 0); i < Math.min(W, cx + R); i++) { const u = (i + .5 - cx) * s, v = (j + .5 - cy) * s, l = u * u + v * v; A[j * W + i] += k * (Math.exp(-l / r2) + .32 * Math.exp(-Math.sqrt(l) * 3 / (tail * s))) * Math.max(0, 1 - Math.sqrt(l) / (R * s)); } };
    if (!calm()) for (const q of this.flash) spot(G, q.x, q.z, this.power(q), .075, 13 * Math.min(1.3, q.k + .3)); for (const q of [...this.stay, ...this.fires]) { const f = this.set.fires * this.burn(q) * (.84 + .10 * Math.sin(this.t * 3.7 + q.ph) + .06 * Math.sin(this.t * 8.3 + q.ph * 3)); if (f > .02) spot(B, q.x, q.z, f * .7, .06, 6); }
    for (let i = 0, k = 0; i < n; i++, k += 4) { const b = base[i], c = cell[i]; d[k] = 255 * b * (c === 65535 ? 1 : pw[c].v); d[k + 1] = Math.min(255, Math.sqrt(G[i] / 1.5) * 255); d[k + 2] = Math.min(255, Math.sqrt(B[i]) * 255); d[k + 3] = 255 * b; }
    const g = E.gl; if (!this.tLife) this.tLife = E.tex(9, d, { raw: [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE], w: W, h: H }); else { g.activeTexture(g.TEXTURE0 + 9); g.bindTexture(g.TEXTURE_2D, this.tLife); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, d); } this.dirty = false;
  }

  draw(th, use) {
    if (!this.cell) return; const E = this.E, g = E.gl, S = this.set, night = th === 'night', hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), T = this.t, d = E.cam.d; g.enable(g.BLEND); g.depthMask(false);
    const srcs = [...this.stay, ...this.fires, ...this.flash.filter(q => q.k > .5).map(q => ({ ...q, puff: 1 }))]; if (S.smoke > 0) { const A = [], n = d < 14 ? 15 : 10; for (const q of srcs) { const k = q.puff ? 0 : this.burn(q); const age = T - q.at; if (q.puff) { const a = clamp(age / 1.3, 0, 1); for (let i = 0; i < 4; i++) { const w = i * 1.7 + q.x * 9; A.push([q.x + Math.cos(w) * .05 * a, q.y + .02 + a * .09, q.z + Math.sin(w) * .05 * a, .03 + .07 * a, .5 * (1 - a), w, .9 * Math.exp(-age / .2), w]); } continue; } if (k < .05) continue; const top = .34 + .50 * Math.min(1, q.k); for (let i = 0; i < n; i++) { const u = (T * .045 + i / n + q.ph) % 1; if (q.till && u * 22 > age + 3) continue; const y = Math.pow(u, .8) * top, sw = Math.sin(q.ph + u * 5 + i) * .02; A.push([q.x + u * u * .46 * top + sw, q.y + .015 + y, q.z - u * u * .16 * top + sw * .6, (.034 + .17 * u) * (.7 + .5 * Math.min(1.2, q.k)), S.smoke * Math.min(1, k * 1.6) * .72 * clamp(u / .06, 0, 1) * Math.pow(1 - u, .75), i * 2.4 + q.ph + T * .05, night ? (Math.exp(-u * 7) * 1.1 + .05) * k : Math.exp(-u * 22) * .35 * k, i * .37 + q.ph]); } }
      if (A.length) { const e = E.eye; A.sort((a, b) => ((b[0] - e[0]) ** 2 + (b[1] - e[1]) ** 2 + (b[2] - e[2]) ** 2) - ((a[0] - e[0]) ** 2 + (a[1] - e[1]) ** 2 + (a[2] - e[2]) ** 2)); const u = use(this.P[th].puff); g.uniform3fv(u.uR, E.R); g.uniform3fv(u.uU, E.U); g.uniform3fv(u.uFr, hex(E.L.night.fire)); g.uniform3fv(u.uSm, hex(night ? S.smokeNight : S.smokeDay)); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.bindVertexArray(this.vPuff.v); g.bindBuffer(g.ARRAY_BUFFER, this.vPuff.b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(A.flat()), g.DYNAMIC_DRAW); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, A.length); } }
    const D = [], fl = hex(E.L.night.flash), fi = hex(E.L.night.fire), tr = hex(S.tracer), dim = night ? 1 : .8, dot = (x, y, z, s, c, k) => D.push(x, y, z, s, c[0] * k, c[1] * k, c[2] * k);
    if (!calm()) {
      for (const q of this.flash) { const p = this.power(q); if (p > .02) { dot(q.x, q.y, q.z, 26 + 50 * q.k, fl, Math.min(1.6, p * 1.5) * dim); dot(q.x, q.y, q.z, 14 + 16 * q.k, [1, .95, .85], Math.min(1.3, p * 1.3) * dim); } }
      for (const s of this.shells) { const u = (T - s.at) / s.d; if (u < 0) continue; for (let i = 0; i < 34; i++) { const w = u - i * .0065 / Math.max(.4, s.d * .7); if (w < 0 || w > 1) continue; const y = mix(E.h(s.ax, s.az), E.h(s.bx, s.bz), w) + .03 + 4 * s.h * w * (1 - w); dot(mix(s.ax, s.bx, w), y, mix(s.az, s.bz, w), i ? 5.2 - i * .09 : 10, tr, S.tracers * dim * (i ? .42 * (1 - i / 34) ** 1.4 : 1.2)); } }
      const h = v => { const q = Math.sin(v) * 43758.5453; return q - Math.floor(q); }; if (S.gunfire > 0) this.edge.forEach((e, i) => { for (let j = 0; j < 5; j++) { const id = i * 5 + j, slow = T * .32 + h(id * 1.7) * 9; if (h(Math.floor(slow) * 3.3 + id) > .30 * S.heat) continue; const side = j % 2 ? 1 : -1, a = h(id * 5.1), o = side * (.05 + .10 * h(id * 9.7)), x = mix(e[0][0], e[1][0], a) + e[2] * o, z = mix(e[0][1], e[1][1], a) + e[3] * o, y = E.h(x, z) + .012 + .03 * h(id * 2.9), beat = Math.floor(T * 6 + id * .37); if (h(beat * .71 + id * 3.3) < .42) dot(x, y, z, 9 + 5 * h(beat), fl, S.gunfire * .85 * dim);
        if (d < 15) { const c = (T * 2.1 + h(id * 7.7) * 5) % 1, go = h(Math.floor(T * 2.1 + h(id * 7.7) * 5) + id * 2.2); if (go < .34 * S.heat) { const r = .22 + .2 * h(id * 4.4), sx = (h(beat * 0 + id * 6.1) - .5) * .5; for (let k = 0; k < 5; k++) { const w = c * 1.15 - k * .035; if (w < 0 || w > 1) continue; dot(x - (e[2] + -e[3] * sx) * side * r * w, y + .015 * Math.sin(w * 3), z - (e[3] + e[2] * sx) * side * r * w, 3.6, tr, S.tracers * dim * .55 * (1 - k * .17)); } } } } }); }
    for (const q of [...this.stay, ...this.fires]) { const k = this.burn(q) * S.fires; if (k < .05) continue; const w = .88 + .12 * Math.sin(T * 3.7 + q.ph) * Math.sin(T * 2.3 + q.ph * 2); for (let i = 0; i < 3; i++) dot(q.x + Math.sin(i * 2.4 + q.ph) * .022, q.y + .012 + i * .004, q.z + Math.cos(i * 2.4 + q.ph) * .022, (20 + 14 * Math.min(1, q.k)) * (i ? .6 : 1), fi, Math.min(1.1, k * w) * (i ? .7 : .9) * dim); }
    if (D.length) { use(this.P[th].dot); g.blendFunc(g.ONE, g.ONE); g.bindVertexArray(this.vDot.v); g.bindBuffer(g.ARRAY_BUFFER, this.vDot.b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(D), g.DYNAMIC_DRAW); g.drawArrays(g.POINTS, 0, D.length / 7); }
    g.bindVertexArray(null); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(true); g.disable(g.BLEND);
  }
}
