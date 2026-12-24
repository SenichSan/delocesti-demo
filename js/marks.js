// Знаки штабной карты: эмблемы сторон, дуги обороны, стрелки, кольца, выноски и снимки.
// Одни и те же для города и планеты. Рисуются на холсте экрана и проходят через стекло.
// Цвета сторон, толщины и цвета рамки лежат в data/style.json: разделы sides, lines, marks, screen.
const MARKS = (() => {
const FONT = '"Fira Sans Condensed","Arial Narrow",sans-serif', TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => 1 - (1 - clamp(x)) ** 3, swing = x => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const SIDE = { own: {}, foe: {}, tech: {}, draft: {} }, TXT = {}, FRAME = {}, LINE = {}, SIZE = {};
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join();
// цвет линии: имя стороны или свой '#rrggbb'
const TONES = {}, tone = c => SIDE[c] || TONES[c] || (TONES[c] = { core: c, deep: rgb(c), hot: c, text: c });
function use({ sides, lines, marks, screen: { text: t, frame } }) {
  for (const k in SIDE) Object.assign(SIDE[k], sides[k], { deep: rgb(sides[k].deep) }); Object.assign(LINE, lines); Object.assign(SIZE, marks); Object.assign(FRAME, frame);
  const bar = c => `rgba(${rgb(c)},${t.barAlpha})`; Object.assign(TXT, t, { halo: `rgba(${rgb(t.halo)},${t.haloAlpha})`, bar: { own: bar(t.barOwn), foe: bar(t.barFoe), fight: bar(t.barFight) } });
}

// Союз Вереси тянется вверх: стрела-Нить и ветви вереска. Директория Карст бьёт вниз: клин провала и кристалл над ним.
const EMBLEM_D = (() => {
  let s = 'M0 -52L7 -38L4.500 -12L4.500 38L0 52L-4.500 38L-4.500 -12L-7 -38Z';
  for (const d of [1, -1]) for (const [y, x, h] of [[-22, 27, 12], [-2, 38, 13], [19, 49, 14]]) s += `M${9 * d} ${y - 6}L${x * d} ${y + (x - 9) * .62 - 6}L${x * d} ${y + (x - 9) * .62 + h - 4}L${9 * d} ${y + h - 4}Z`;
  let k = 'M0 -52L13 -30L0 0L-13 -30Z';
  for (const d of [1, -1]) k += `M${52 * d} -44L${33 * d} -40L${4 * d} 14L${4 * d} 52L${15 * d} 30L${41 * d} -12L${37 * d} -20Z`;
  return { own: s, foe: k, tech: s };
})();
const GLYPHS = {}, glyph = d => GLYPHS[d] || (GLYPHS[d] = new Path2D(d));   // значок задан контуром 24×24
const EMBLEM = Object.fromEntries(Object.entries(EMBLEM_D).map(([k, d]) => [k, new Path2D(d)]));

class Marks {
  constructor(x) { this.x = x; this.u = 1; this.th = 1; this.bold = 1; }   // bold: во сколько раз толще рамки и черты карточки
  text(s, x, y, size, { c = '#e6f2f0', a = 1, al = 'left', w = 500, sp = 0, base = 'alphabetic' } = {}) { const g = this.x; g.globalAlpha = a; g.font = `${w} ${size}px ${FONT}`; g.letterSpacing = sp + 'px'; g.textAlign = al; g.textBaseline = base; g.fillStyle = c; g.fillText(s, x, y); g.globalAlpha = 1; }
  width(s, size, w = 500, sp = 0) { const g = this.x; g.font = `${w} ${size}px ${FONT}`; g.letterSpacing = sp + 'px'; return g.measureText(s).width; }

  // эмблема части: вспыхивает, садится на место, подписана коротким именем
  unit(side, [x, y], size, k, { name = '', white = false, a = 1, ghost = 0 } = {}) {
    if (k <= 0) return; size *= this.u; if (this.mute) name = ''; const g = this.x, S = SIDE[side], e = ease(k), z = size / 100 * (1 + (1 - e) * .9); g.save(); g.globalAlpha = a * clamp(k * 3);
    if (k < 1) { g.strokeStyle = S.core; g.lineWidth = 2; g.globalAlpha = a * (1 - k); g.beginPath(); g.arc(x, y, size * (.4 + k * 1.1), 0, TAU); g.stroke(); g.globalAlpha = a * clamp(k * 3); }
    g.translate(x, y); g.scale(z, z); g.lineJoin = 'round';
    if (ghost) { g.setLineDash([9, 7]); g.lineDashOffset = -ghost * 8; g.strokeStyle = S.core; g.lineWidth = 5; g.globalAlpha *= .8 + .2 * Math.sin(ghost * 3); g.stroke(EMBLEM[side]); g.setLineDash([]); }
    else { for (const [w, o] of [[30, .16], [18, .28], [8, .62]]) { g.strokeStyle = `rgba(${S.deep},${o})`; g.lineWidth = w; g.stroke(EMBLEM[side]); } g.fillStyle = white || k < .35 ? S.hot : S.core; g.fill(EMBLEM[side]); }
    g.restore(); if (name) this.tag(name.toUpperCase(), x, y + size * .5 + 21, S, a * clamp(k * 2 - 1));
  }
  tag(s, x, y, S, a) { const g = this.x; g.lineJoin = 'round'; g.globalAlpha = a; g.font = `600 19px ${FONT}`; g.letterSpacing = '1px'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.strokeStyle = 'rgba(3,7,12,.8)'; g.lineWidth = 6; g.strokeText(s, x, y); g.fillStyle = S.text; g.fillText(s, x, y); g.globalAlpha = 1; }

  // кривая по опорным точкам (Катмулл-Ром), равный шаг
  curve(P, step = 4) { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c, n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3))); } } return o; }
  cut(p, k) { return p.slice(0, Math.max(2, Math.ceil(p.length * clamp(k)))); }
  norm(p, i) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }
  path(p, off = 0) { const g = this.x; g.beginPath(); p.forEach((q, i) => { const n = off ? this.norm(p, i) : [0, 0]; g[i ? 'lineTo' : 'moveTo'](q[0] + n[0] * off, q[1] + n[1] * off); }); }

  // оборона: толстая дуга, зубцы смотрят на противника (dir), в тылу пунктир. l: вид линии из data/style.json
  front(side, pts, k, { dir = 1, a = 1, l = LINE.fort } = {}) {
    if (k <= 0) return; const g = this.x, S = l.color === 'own' ? SIDE[side] : tone(l.color), h = this.th, B = l.band, p = this.cut(this.curve(pts), ease(k)); g.save(); g.globalAlpha = a; g.lineCap = 'butt'; g.lineJoin = 'round';
    for (const [w, o] of [[24 / 9, .13], [14 / 9, .47], [1, 1]]) if (B) { this.path(p, dir * 4 * h); g.strokeStyle = `rgba(${S.deep},${o * l.bandAlpha})`; g.lineWidth = w * B * h; g.stroke(); }
    if (l.halo) { this.path(p); g.strokeStyle = l.haloColor; g.lineWidth = (l.width + l.halo) * h; g.stroke(); }
    this.path(p); g.strokeStyle = S.core; g.lineWidth = l.width * h; g.stroke(); g.beginPath(); for (let i = 2; i < p.length; i += 2) { const n = this.norm(p, i); g.moveTo(...p[i]); g.lineTo(p[i][0] + n[0] * dir * l.tooth * h, p[i][1] + n[1] * dir * l.tooth * h); } if (l.tooth) { g.lineWidth = l.width * .77 * h; g.stroke(); }
    this.path(p, -dir * 6 * h); if (l.back) { g.setLineDash([4, 5]); g.lineWidth = l.back; g.globalAlpha = a * .6; g.stroke(); } g.restore();
  }
  // окружение или опорный пункт: кольцо с зубцами внутрь и разрывом, снаружи пунктир
  ring(side, [x, y], r, k, t, a = 1) {
    if (k <= 0) return; r *= this.u; const g = this.x, S = SIDE[side], e = ease(k), R = r * (1.35 - .35 * e), s = -Math.PI / 2 + t * .10, sw = (TAU - .34) * e; g.save(); g.globalAlpha = a * clamp(k * 2); g.translate(x, y); g.rotate(s);
    for (const [w, o] of [[28, .14], [18, .5], [11, .95]]) { g.beginPath(); g.arc(0, 0, R, .17, .17 + sw); g.strokeStyle = `rgba(${S.deep},${o})`; g.lineWidth = w; g.stroke(); }
    g.strokeStyle = S.core; g.lineWidth = 3.4; g.beginPath(); g.arc(0, 0, R - 5, .17, .17 + sw); g.stroke();
    g.beginPath(); const n = Math.round(R / 3.1); for (let i = 0; i <= n * e; i++) { const f = .17 + (TAU - .34) * i / n; g.moveTo(Math.cos(f) * (R - 5), Math.sin(f) * (R - 5)); g.lineTo(Math.cos(f) * (R + (i % 4 ? 1 : 6)), Math.sin(f) * (R + (i % 4 ? 1 : 6))); } g.lineWidth = 2.6; g.stroke();
    g.rotate(-t * .22); g.setLineDash([5, 5]); g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, R + 13, 0, TAU); g.stroke(); g.restore();
  }
  // удар: стрелка набирает ширину и плотность к наконечнику
  arrow(side, pts, k, { w = 34, a = 1 } = {}) {
    if (k <= 0) return; const g = this.x, c = LINE.strike.color, S = c === 'own' ? SIDE[side] : tone(c), full = this.curve(pts, 3), p = this.cut(full, swing(k)); if (p.length < 6) return; const tip = p[p.length - 1], hl = w * 1.55; let j = p.length - 1; while (j > 1 && Math.hypot(p[j][0] - tip[0], p[j][1] - tip[1]) < hl) j--;
    const W = i => w * (.22 + .34 * (i / full.length) ** .8), L = [], R = []; for (let i = 0; i <= j; i++) { const n = this.norm(p, i), v = W(i); L.push([p[i][0] + n[0] * v, p[i][1] + n[1] * v]); R.push([p[i][0] - n[0] * v, p[i][1] - n[1] * v]); }
    const d = [tip[0] - p[j][0], tip[1] - p[j][1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l], b = [p[j][0] - d[0] * .16, p[j][1] - d[1] * .16], H = m => [b[0] + n[0] * w * m, b[1] + n[1] * w * m];
    const s = new Path2D(); [...L, H(1.02), tip, H(-1.02), ...R.reverse()].forEach((q, i) => s[i ? 'lineTo' : 'moveTo'](...q)); s.closePath();
    g.save(); g.globalAlpha = a; g.lineJoin = 'miter'; const G = g.createLinearGradient(...p[0], ...tip); G.addColorStop(0, `rgba(${S.deep},.05)`); G.addColorStop(.35, `rgba(${S.deep},.55)`); G.addColorStop(1, S.core);
    g.strokeStyle = `rgba(${S.deep},.28)`; g.lineWidth = w * .4; g.stroke(s); g.fillStyle = G; g.fill(s); const E = g.createLinearGradient(...p[0], ...tip); E.addColorStop(0, `rgba(${S.deep},0)`); E.addColorStop(1, side === 'foe' ? S.text : S.hot); g.strokeStyle = E; g.lineWidth = 2; g.stroke(s);
    g.restore();
  }
  // точка на карте с пунктирным кругом
  dot([x, y], k, t) { if (k <= 0) return; const g = this.x; g.save(); g.globalAlpha = clamp(k * 3); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.setLineDash([4, 3.6]); g.lineDashOffset = t * 6; g.beginPath(); g.arc(x, y, 15 + (1 - ease(k)) * 40, 0, TAU); g.stroke(); g.restore(); }
  leader(P, k, dash) { if (k <= 0) return; const g = this.x, L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])), all = L.reduce((a, b) => a + b, 0) * ease(k); let r = all; g.save(); g.strokeStyle = 'rgba(235,246,248,.9)'; g.lineWidth = 2; if (dash) g.setLineDash([7, 6]); g.beginPath(); g.moveTo(...P[0]); for (let i = 0; i < L.length && r > 0; i++) { const f = Math.min(1, r / L[i]); g.lineTo(P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f); r -= L[i]; } g.stroke(); g.restore(); }
  // название: крупно имя, мелко суть; цветная плашка уезжает вправо, как в хронике
  title(s, sub, x, y, size, k, bar, max = 1e3) {
    if (k <= 0) return; const g = this.x; let w = this.width(s, size, 500, 1); if (w > max) { size *= max / w; w = max; } const e = ease(k), lw = Math.max(w + 26, Math.min(max, this.width(sub, size * .53, 500, .5) + 10)); g.save(); g.globalAlpha = clamp(k * 2); g.fillStyle = bar; g.fillRect(x + 34 * e, y - size * .92, (w + 10) * e, size * 1.16);
    g.beginPath(); g.rect(x - 8, y - size * 1.3, (lw + 40) * e, size * 3); g.clip(); this.text(s, x + 4, y - size * .06, size, { c: '#fff', sp: 1 }); this.text(sub, x + 2, y + size * .92, size * .53, { c: '#e3edf0', sp: .5 }); g.restore();
    g.save(); g.strokeStyle = g.fillStyle = SIDE.draft.core; const b = this.bold; g.lineWidth = 1.5 * b; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x, y + size * .3); g.lineTo(x + lw * e, y + size * .3); g.stroke(); for (const q of [x, x + lw * e]) { g.beginPath(); g.arc(q, y + size * .3, 2.8 * Math.sqrt(b), 0, TAU); g.fill(); } g.restore();
  }
  // кадр с места: раскрывается щелью, внутри медленный наезд и строки развёртки
  photo(im, x, y, w, h, k, t) {
    if (k <= 0) return; const g = this.x, e = swing(k * 1.2), hh = Math.max(3, h * e), y0 = y + (h - hh) / 2; g.save(); g.beginPath(); g.rect(x, y0, w, hh); g.clip(); const z = 1.04 + t * .008, iw = im.width, ih = im.height, ar = w / h, sw = Math.min(iw, ih * ar) / z, sh = sw / ar; g.globalAlpha = clamp(k * 3); g.drawImage(im, (iw - sw) / 2 + Math.sin(t * .4) * 5, (ih - sh) / 2, sw, sh, x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,.10)'; for (let q = y; q < y + h; q += 5) g.fillRect(x, q, w, 2); if (k < 1) { g.fillStyle = `rgba(255,255,255,${(1 - k) * .8})`; g.fillRect(x, y, w, h); } g.restore();
    g.save(); g.globalAlpha = clamp(k * 2); const q = this.bold; g.strokeStyle = 'rgba(214,232,236,.65)'; g.lineWidth = 1.4 * q; g.strokeRect(x, y0, w, hh); g.strokeStyle = SIDE.draft.core; g.lineWidth = 2.4 * q; const c = 16 * q; g.beginPath(); for (const [a, b, i, j] of [[x, y0, 1, 1], [x + w, y0, -1, 1], [x, y0 + hh, 1, -1], [x + w, y0 + hh, -1, -1]]) { g.moveTo(a - 5 * i + c * i, b - 5 * j); g.lineTo(a - 5 * i, b - 5 * j); g.lineTo(a - 5 * i, b - 5 * j + Math.min(c, hh / 2) * j); } g.stroke(); g.restore();
  }
  // точка интереса: крошечный значок без плашки, цвет говорит, кто её держит
  spot([x, y], ic, side, r, { on = false, dead = false, a = 1 } = {}) {
    const g = this.x, S = SIDE[side]; g.save(); g.translate(x, y); g.globalAlpha = a;
    if (r < 7) { g.rotate(Math.PI / 4); g.fillStyle = 'rgba(3,8,12,.7)'; g.fillRect(-r - 1.5, -r - 1.5, 2 * r + 3, 2 * r + 3); g.fillStyle = dead ? TXT.dead : S.core; g.fillRect(-r * .72, -r * .72, r * 1.44, r * 1.44); g.restore(); return; }
    g.scale(r / 12, r / 12); g.translate(-12, -12); g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[7, 'rgba(3,8,12,.72)'], [1.35 * SIZE.line.width, on ? '#fff' : dead ? TXT.dead : S.sign]]) { g.lineWidth = w; g.strokeStyle = c; g.stroke(glyph(ic)); } g.restore();
  }
  halo(s, x, y, size, c, { a = 1, sp = 1, w = 500 } = {}) { const g = this.x; g.lineJoin = 'round'; g.globalAlpha = a; g.font = `${w} ${size}px ${FONT}`; g.letterSpacing = sp + 'px'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.strokeStyle = 'rgba(2,6,10,.72)'; g.lineWidth = size * .28; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); g.globalAlpha = 1; }
  wrap(s, w, size) { const g = this.x, out = []; g.font = `500 ${size}px ${FONT}`; g.letterSpacing = '.2px'; let l = ''; for (const q of s.split(' ')) { const n = l ? l + ' ' + q : q; if (l && g.measureText(n).width > w) { out.push(l); l = q; } else l = n; } return l ? [...out, l] : out; }
}

// рамка пульта на своём холсте: рисуется один раз на размер окна. big: крупная, для больших экранов; cross: высота меток на стекле
function frame(W, H, S, { VW, VH, big, cross }) {
  const f = document.createElement('canvas'), b = big ? 15 : 7, n = big ? 34 : 18, F = FRAME, a = (c, v) => `rgba(${rgb(c)},${v})`; f.width = W; f.height = H; const g = f.getContext('2d'); g.scale(S, S);
  const metal = g.createLinearGradient(0, 0, 0, VH); metal.addColorStop(0, F.top); metal.addColorStop(.5, F.middle); metal.addColorStop(1, F.bottom);
  const rim = () => { g.moveTo(b, b + n); g.lineTo(b, VH - b - n); g.lineTo(b + n, VH - b); g.lineTo(VW - b - n, VH - b); g.lineTo(VW - b, VH - b - n); g.lineTo(VW - b, b + n); g.lineTo(VW - b - n, b); g.lineTo(b + n, b); g.closePath(); };
  g.fillStyle = metal; g.beginPath(); g.rect(0, 0, VW, VH); rim(); g.fill('evenodd'); g.strokeStyle = a(F.edge, .35); g.lineWidth = 1.4; g.beginPath(); rim(); g.stroke(); if (!big) return f;
  for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.save(); g.translate(x > 0 ? 0 : VW, y > 0 ? 0 : VH); g.scale(x, y); g.fillStyle = F.corner; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.lineTo(138, 24); g.lineTo(50, 24); g.lineTo(28, 46); g.lineTo(28, 170); g.lineTo(0, 194); g.fill(); g.strokeStyle = a(F.edge, .48); g.stroke(); g.fillStyle = F.plate; g.fillRect(5, 58, 13, 44); g.fillRect(5, 110, 13, 44); g.fillRect(64, 5, 34, 11); g.fillRect(104, 5, 20, 11); g.fillStyle = a(F.lamp, .5); g.fillRect(8, 64, 3, 32); g.restore(); }
  g.fillStyle = F.cross; g.globalAlpha = .5; for (const x of [.335, .665]) for (const y of cross) { g.fillRect(x * VW - 6, y * VH - .8, 12, 1.6); g.fillRect(x * VW - .8, y * VH - 6, 1.6, 12); } return f;
}

return { Marks, EMBLEM, SIDE, TXT, FRAME, LINE, SIZE, FONT, glyph, rgb, tone, frame, clamp, ease, swing, use };
})();
