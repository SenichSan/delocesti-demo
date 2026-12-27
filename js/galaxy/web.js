// Второй слой галактики: системы и пути. Свой прозрачный холст поверх космоса, сам космос не трогает.
// Места, имена, пути, стороны с их знаками и вид лежат в data/systems.json.
const Web = (() => {
  let cv, c, D, L, S = [], P = [], groups = [], W = 0, H = 0, R = 1, K0 = 1, K = 1, KT = 1, glow = [], signs = {}, hover = -1, picked = -1, was = '', asked = 0, tick = 0;
  const mix = (a, b, t) => a + (b - a) * t, sat = x => x < 0 ? 0 : x > 1 ? 1 : x, FONT = '"Fira Sans Condensed","Arial Narrow",sans-serif';
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };

  function init(canvas, data) {
    cv = canvas; c = cv.getContext('2d'); D = data; L = D.look; const id = {};
    S = D.systems.map((s, i) => { id[s.name] = i; return { ...s, g: D.groups.indexOf(s.group), links: [], lit: 0, side: -1, turn: null, p: null }; });
    P = D.paths.map(([a, b]) => { const p = { a: id[a], b: id[b], lit: 0 }; if (p.a == null || p.b == null) throw Error(`Путь ведёт в неизвестную систему: ${a}, ${b}`); p.bridge = S[p.a].g !== S[p.b].g; p.owner = S[p.a].owner && S[p.a].owner === S[p.b].owner ? S[p.a].owner : null; S[p.a].links.push(p.b); S[p.b].links.push(p.a); return p; });
    groups = D.groups.map((name, g) => { const m = S.filter(s => s.g === g); return { name, g, m, at: null, to: null, show: 0, x: m.reduce((a, s) => a + s.at[0], 0) / m.length, z: m.reduce((a, s) => a + s.at[1], 0) / m.length }; });
    // сияние каждого оттенка рисуется один раз
    glow = L.stars.map(h => { const g = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = g.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, a] of [[0, .95], [.10, .62], [.28, .20], [.6, .05], [1, 0]]) r.addColorStop(o, rgba(h, a)); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return g; });
    for (const k in D.sides) { const s = D.sides[k]; signs[k] = { ...s, body: new Path2D(s.sign), tips: new Path2D(s.spikes || ''), all: new Path2D(s.sign + (s.spikes || '')), art: null, px: 0 }; }
    size(); new ResizeObserver(() => { size(); draw(true); }).observe(cv); document.fonts.load(`500 20px ${FONT}`, 'Ая').then(() => draw(true)); draw(true);
  }
  function size() { R = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * R); cv.height = Math.round(H * R); K0 = Math.min(1.3, Math.max(.62, H / 1440)); scale(); }
  // на узком экране галактика видна издалека целиком: знаки мельчают вместе с ней, буквы меньше
  const scale = () => { const f = Math.min(1, Math.max(.45, Math.pow(Galaxy.data.camera.dist / Galaxy.cam.dist, .7))); K = K0 * f; KT = K0 * Math.max(.7, Math.sqrt(f)); };

  const zoomed = () => { const d = Galaxy.cam.dist, a = Galaxy.data.camera.dist; return sat(Math.log(a / d) / Math.log(a / L.near)); };
  const ring = s => (s.home ? L.homeRing : L.ringSize) * K * mix(1, L.nearScale, zoomed());
  const focus = () => hover >= 0 ? hover : picked;

  // --- знаки хозяев: эмблема стоит у кольца системы там, где меньше путей. Рисунок хранится готовым и пересчитывается, когда сменился размер
  const signSize = () => Math.max(L.signMin, L.signSize * K * mix(1, L.nearScale, zoomed()));
  function art(k, px) {
    const s = signs[k], n = Math.round(px * R); if (s.px === n) return s.art; const q = s.art || (s.art = document.createElement('canvas')), g = (q.width = q.height = Math.ceil(n * 1.4), q.getContext('2d')); s.px = n;
    g.translate(q.width / 2, q.height / 2); g.scale(n / 104, n / 104); g.lineJoin = 'round'; for (const [w, a] of [[30, .16], [18, .28], [8, .72]]) { g.strokeStyle = rgba(s.deep, a); g.lineWidth = w; g.stroke(s.all); } g.fillStyle = s.core; g.fill(s.body); g.fillStyle = s.accent; g.fill(s.tips); return q;
  }
  const bend = a => Math.atan2(Math.sin(a), Math.cos(a));
  // угол от системы к знаку: лучше сверху и подальше от путей, соседних систем и чужих знаков
  function lean(s, z) {
    const r = ring(s) + L.signGap * K + z * .5; let best = null; const at = a => [s.p[0] + Math.cos(a) * r, s.p[1] + Math.sin(a) * r];
    const cost = a => { const [x, y] = at(a); let v = .55 * (1 - Math.cos(bend(a + Math.PI / 2))); for (const i of s.links) { const t = S[i]; if (!t.p) continue; const d = Math.abs(bend(a - Math.atan2(t.p[1] - s.p[1], t.p[0] - s.p[0]))), free = Math.asin(Math.min(1, z * .5 / r)) + .12; if (d < free) v += 1.6 * (1 - d / free) + .5; } for (const t of S) if (t !== s && t.p) { const l = Math.hypot(t.p[0] - x, t.p[1] - y) - ring(t) - z * .5; if (l < 4) v += 2; if (t.sign) { const l = Math.hypot(t.sign[0] - x, t.sign[1] - y) / (z * 1.12); if (l < 1) v += 2 + 4 * (1 - l); } } return v; };
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, v = cost(a); if (!best || v < best[0]) best = [v, a]; }
    if (s.aim == null || cost(s.aim) > best[0] + .55) s.aim = best[1]; if (s.turn == null) s.turn = s.aim; return at;
  }

  // --- подписи: каждая помнит свою сторону и меняет её, только если стало заметно хуже
  const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  function box(s, side, w, h, r) { const [a, b] = SIDES[side], x = s.p[0] + a * (r + 7 * K + w / 2 + 4), y = s.p[1] + b * (r + h * .62 + 3 * K); return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; }
  const over = (a, b, m = 3) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
  const cuts = (q, a, b) => { let t0 = 0, t1 = 1; for (const i of [0, 1]) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-6) { if (a[i] < q[i] || a[i] > q[i + 2]) return false; continue; } let u = (q[i] - a[i]) / d, v = (q[i + 2] - a[i]) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true; };
  const lines = () => P.filter(p => S[p.a].p && S[p.b].p).map(p => [S[p.a].p, S[p.b].p]);

  // место для имени созвездия ищется в осях диска и пересматривается, когда вид заметно сменился
  function settle(g, seg, near) {
    const o = Galaxy.project(g.x, g.z); if (!o) { g.to = null; return; } const x0 = o[0] * W, y0 = o[1] * H, h = Math.max(11, L.groupSize * KT * 1.39 * mix(1, 1.18, near)), w = g.w = wide(g.name, h, .16), reach = 130 * KT * mix(1, 1.9, near), k0 = Galaxy.project(0, 0), k1 = Galaxy.project(.2, 0), core = k0 && k1 && [k0[0] * W, k0[1] * H, Math.hypot((k1[0] - k0[0]) * W, (k1[1] - k0[1]) * H)]; let best = null;
    const cost = (x, y) => { const q = [x - w / 2 - 6, y - h * .55, x + w / 2 + 6, y + h * .55]; let v = (x0 > 0 && x0 < W && y0 > 0 && y0 < H && (q[0] < 6 || q[2] > W - 6 || q[1] < 6 || q[3] > H - 6) ? 6 : 0) + Math.hypot(x - x0, (y - y0) * 1.4) / (230 * KT * mix(1, 1.8, near)); for (const [a, b] of seg) if (cuts(q, a, b)) v += 1.6; for (const s of S) if (s.p) { const r = ring(s) + 6; if (s.p[0] > q[0] - r && s.p[0] < q[2] + r && s.p[1] > q[1] - r && s.p[1] < q[3] + r) v += 3; } if (near > .3) for (const s of S) if (s.box && over(q, s.box, 8)) v += 2.2; for (const s of S) if (s.mark && over(q, s.mark, 4)) v += 4; for (const s of S) if (s.home && s.box && over(q, s.box, 10)) v += 4; for (const e of groups) if (e !== g && e.q && over(q, e.q, 14)) v += 4; if (Math.min(...g.m.map(s => s.p ? Math.hypot(s.p[0] - x, s.p[1] - y) : 1e9)) > reach + w * .4) v += 1.5; let own = 1e9, alien = 1e9; for (const s of S) if (s.p) { const l = Math.hypot(Math.max(q[0] - s.p[0], 0, s.p[0] - q[2]), Math.max(q[1] - s.p[1], 0, s.p[1] - q[3])); if (s.g === g.g) own = Math.min(own, l); else alien = Math.min(alien, l); } if (alien < own) v += 1.6; if (core && Math.hypot((x - core[0]) / 1.5, y - core[1]) < core[2]) v += 1.5; return v; };
    for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const x = x0 + i * 30 * KT * mix(1, 1.6, near), y = y0 + j * 24 * KT * mix(1, 1.6, near), v = cost(x, y); if (!best || v < best[0]) best = [v, x, y]; }
    if (g.at) { const p = Galaxy.project(...g.at); if (p && cost(p[0] * W, p[1] * H) < best[0] + .4) { g.to = null; keepBox(g, h); return; } }
    const d = Galaxy.where(best[1] / W, best[2] / H); if (!d) return; if (g.at) g.to = d; else { g.at = d; g.show = 1; } g.q = [best[1] - w / 2, best[2] - h / 2, best[1] + w / 2, best[2] + h / 2];
  }
  const keepBox = (g, h) => { const p = Galaxy.project(...g.at), x = p[0] * W, y = p[1] * H; g.q = [x - g.w / 2, y - h / 2, x + g.w / 2, y + h / 2]; };
  const font = (px, gap = 0) => { c.font = `500 ${px}px ${FONT}`; if ('letterSpacing' in c) c.letterSpacing = `${px * gap}px`; };
  const wide = (t, px, gap = 0) => { font(px, gap); return c.measureText(t).width; };
  function word(t, x, y, px, color, a, gap = 0) { font(px, gap); c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = a; c.lineJoin = 'round'; c.strokeStyle = rgba(L.shade, .5); c.lineWidth = 5.5 * K; const o = 'letterSpacing' in c ? px * gap / 2 : 0; c.strokeText(t, x + o, y); c.fillStyle = color; c.fillText(t, x + o, y); c.globalAlpha = 1; }

  let seen = null;
  function draw(force) {
    if (!cv || !W) return false; const m = Galaxy.cam, now = performance.now(), dt = Math.min(60, now - tick); tick = now;
    // плавная подсветка
    let moving = false; const f = focus(), on = f >= 0 ? 1 : 0, ease = 1 - Math.exp(-dt / 130), go = (o, k, v) => { if (Math.abs(o[k] - v) > .004) { o[k] += (v - o[k]) * ease; moving = true; } else o[k] = v; };
    S.forEach((s, i) => go(s, 'lit', !on ? 0 : i === f ? 1 : S[f].links.includes(i) ? .6 : 0)); for (const p of P) go(p, 'lit', on && (p.a === f || p.b === f) ? 1 : 0); go(draw, 'dim', on);
    for (const g of groups) { if (g.to) { go(g, 'show', 0); if (g.show < .02) { g.at = g.to; g.to = null; } moving = true; } else if (g.at) go(g, 'show', 1); }
    const key = [m.x, m.z, m.dist, m.turn, m.lean, Galaxy.life ? Galaxy.life.angle : 0, W, H].join(); if (key === was && !moving && !force) return false; was = key; scale();

    for (const s of S) { const p = Galaxy.project(...s.at); s.p = p && p[0] > -.6 && p[0] < 1.6 && p[1] > -.6 && p[1] < 1.6 ? [p[0] * W, p[1] * H] : null; }
    const near = zoomed(), names = sat(Math.log(L.nameFrom / m.dist) / Math.log(L.nameFrom / L.nameFull)), seg = lines();
    c.setTransform(R, 0, 0, R, 0, 0); c.clearRect(0, 0, W, H); c.lineCap = 'round'; const rest = mix(1, L.rest, draw.dim), big = mix(1, 1.18, near);
    // куда встали знаки хозяев
    const z = signSize(); for (const s of S) { s.mark = s.sign = null; } for (const s of S) if (s.owner && s.p) { const at = lean(s, z), d = bend(s.aim - s.turn); if (Math.abs(d) > .01) { s.turn = bend(s.turn + d * ease); moving = true; } else s.turn = s.aim; s.sign = at(s.turn); s.mark = [s.sign[0] - z / 2, s.sign[1] - z / 2, s.sign[0] + z / 2, s.sign[1] + z / 2]; }
    // пути
    for (const p of P) { const a = S[p.a], b = S[p.b]; if (!a.p || !b.p) continue; const dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], l = Math.hypot(dx, dy), ra = ring(a) + 7 * K, rb = ring(b) + 7 * K; if (l < ra + rb + 2) continue; const x0 = a.p[0] + dx / l * ra, y0 = a.p[1] + dy / l * ra, x1 = b.p[0] - dx / l * rb, y1 = b.p[1] - dy / l * rb, w = Math.max(p.bridge ? 1.5 : .9, (p.bridge ? L.bridgeWidth : L.lineWidth) * K) * (1 + .5 * p.lit), al = mix((p.owner ? .9 : p.bridge ? L.bridgeAlpha : L.lineAlpha) * rest, 1, p.lit);
      c.setLineDash(p.bridge ? [.01, Math.max(5, L.bridgeGap * K * 1.06)] : []); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = rgba(L.shade, .34); c.lineWidth = w + 3 * K; c.stroke(); c.strokeStyle = rgba(p.lit > .5 ? L.lit : p.owner ? signs[p.owner].line : p.bridge ? L.bridge : L.line, al); c.lineWidth = w; c.stroke(); } c.setLineDash([]);
    // системы
    for (const s of S) { if (!s.p) continue; const [x, y] = s.p, r = ring(s), b = s.size * mix(1, 1.35, near) * (1 + .18 * s.lit), al = mix(rest, 1, Math.min(1, s.lit * 1.6)), g = c.createRadialGradient(x, y, 0, x, y, r * 1.05); g.addColorStop(0, rgba(L.shade, .55)); g.addColorStop(.7, rgba(L.shade, .32)); g.addColorStop(1, rgba(L.shade, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.05, 0, 7); c.fill();
      const q = 34 * K * b; c.globalAlpha = al; c.globalCompositeOperation = 'lighter'; c.drawImage(glow[s.star], x - q, y - q, q * 2, q * 2); c.globalCompositeOperation = 'source-over'; c.fillStyle = L.lit; c.beginPath(); c.arc(x, y, Math.max(1.6, 3.1 * K * b), 0, 7); c.fill(); c.globalAlpha = 1;
      const circle = (rr, w, a) => { c.beginPath(); c.arc(x, y, rr, 0, 7); c.strokeStyle = rgba(s.lit > .5 ? L.lit : s.owner ? signs[s.owner].line : L.ring, a); c.lineWidth = Math.max(.8, w * K); c.stroke(); }; circle(r, L.ringWidth * ((s.owner ? 1.5 : 1) + .7 * s.lit), mix((s.owner ? 1 : L.ringAlpha) * rest, 1, s.lit)); if (s.home) circle(r + 6 * K, L.ringWidth * 1.2, mix(.75 * rest, 1, s.lit)); }
    // знаки хозяев
    for (const s of S) { if (!s.mark) continue; const q = art(s.owner, z), n = q.width / R; c.globalAlpha = mix(mix(1, L.signRest, draw.dim), 1, Math.min(1, s.lit * 1.6)); c.drawImage(q, Math.round((s.sign[0] - n / 2) * R) / R, Math.round((s.sign[1] - n / 2) * R) / R, n, n); c.globalAlpha = 1; }
    // имена систем: сначала Ульрихель и то, что под курсором
    const put = [], order = S.map((s, i) => i).filter(i => S[i].p).sort((a, b) => (S[b].home ? 3 : S[b].lit) - (S[a].home ? 3 : S[a].lit)); for (const s of S) s.box = null;
    for (const i of order) { const s = S[i], a = s.home ? 1 : Math.max(names, Math.min(1, s.lit * 1.7)); if (a < .02) continue; const [x, y] = s.p; if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue; const px = (s.home ? L.homeSize : L.nameSize) * KT * 1.39 * (s.home ? big : mix(.95, 1, near)), h = Math.max(12, px), w = wide(s.name, h), r = ring(s) + (s.home ? 6 * K : 0); let best = null;
      for (let k = 0; k < 4; k++) { const q = box(s, k, w, h, r); let v = [0, .05, .22, .26][k] + (k === s.side ? -.45 : 0); for (const [a2, b2] of seg) if (cuts(q, a2, b2)) v += 1; for (const t of S) if (t !== s && t.p && Math.hypot(Math.max(q[0] - t.p[0], 0, t.p[0] - q[2]), Math.max(q[1] - t.p[1], 0, t.p[1] - q[3])) < ring(t) + 3) v += 1.5; for (const t of put) if (over(q, t, 6)) v += 6; for (const t of S) if (t.mark && over(q, t.mark, 2)) v += t === s ? 6 : 4; if (!best || v < best[0]) best = [v, k, q]; }
      if (best[0] > 5.5) continue; s.side = best[1]; s.box = best[2]; put.push(s.box); word(s.name, (s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2, h, s.home ? L.homeName : L.name, a * mix(s.home ? 1 : rest, 1, Math.min(1, s.lit * 1.6))); }
    // имена созвездий
    const v = [m.dist, m.turn + (Galaxy.life ? Galaxy.life.angle : 0), m.lean, W, H]; if (!seen || Math.abs(Math.log(v[0] / seen[0])) > .12 || Math.abs(v[1] - seen[1]) > .2 || Math.abs(v[2] - seen[2]) > 5 || v[3] !== seen[3] || v[4] !== seen[4]) { seen = v; for (const g of groups) g.q = null; for (const g of groups) settle(g, seg, near); if (groups.some(g => g.to)) moving = true; }
    for (const g of groups) { if (!g.at) continue; const p = Galaxy.project(...g.at); if (!p) continue; word(g.name, p[0] * W, p[1] * H, Math.max(11, L.groupSize * KT * 1.39 * big), L.groupName, .92 * g.show * mix(1, .75, draw.dim), .16); }
    return moving;
  }
  draw.dim = 0;
  // своё перерисовывание, пока подсветка разгорается: космос при этом не считается
  const run = () => { if (asked) return; asked = requestAnimationFrame(() => { asked = 0; if (draw()) run(); }); };

  const find = (x, y, slack = 8) => { let b = -1, d = 1e9; S.forEach((s, i) => { if (!s.p) return; const l = Math.min(Math.hypot(s.p[0] - x, s.p[1] - y) - ring(s), s.sign ? Math.hypot(s.sign[0] - x, s.sign[1] - y) - signSize() * .45 : 1e9); if (l < slack && l < d) { d = l; b = i; } }); return b; };
  const over_ = i => { if (i !== hover) { hover = i; run(); } }, pick = i => { if (i !== picked) { picked = i; run(); } };
  // поверх карты: наведение и нажатие. Сдвиг и приближение остаются за controls.js
  function touch(view, said) {
    let down = null;
    view.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) { const i = find(e.offsetX, e.offsetY); over_(i); view.style.cursor = i < 0 ? '' : 'pointer'; } else if (down && Math.hypot(e.offsetX - down[0], e.offsetY - down[1]) > 7) down = null; });
    view.addEventListener('pointerleave', () => over_(-1));
    view.addEventListener('pointerdown', e => { down = down || e.button || e.shiftKey || !e.isPrimary ? null : [e.offsetX, e.offsetY]; });
    view.addEventListener('pointerup', e => { if (!down) return; down = null; const i = find(e.offsetX, e.offsetY, e.pointerType === 'mouse' ? 8 : 20); pick(i); if (i >= 0) said(tell(i)); });
    addEventListener('keydown', e => { if (e.key === 'Escape') { pick(-1); over_(-1); } });
  }
  const tell = i => `${S[i].name}, созвездие ${S[i].group}${S[i].owner ? ', занята: ' + signs[S[i].owner].name : ''}. Пути: ${S[i].links.map(k => S[k].name).join(', ')}.`;
  // то же самое настоящими кнопками, для клавиатуры и чтения с экрана
  function list(nav, go) { for (const [i, s] of S.entries()) { const b = document.createElement('button'); b.textContent = tell(i); b.onfocus = () => { pick(i); if (!s.p || s.p[0] < 40 || s.p[1] < 40 || s.p[0] > W - 40 || s.p[1] > H - 40) go(s.at); }; b.onblur = () => pick(-1); b.onclick = () => { pick(i); go(s.at, L.near); }; nav.append(b); } }
  return { init, draw, run, touch, list, find, get systems() { return S; }, get paths() { return P; }, get groups() { return groups; }, get hover() { return hover; }, get picked() { return picked; } };
})();
