// Экран города в языке штабной карты. Цвета, толщины и размеры лежат в data/style.json. Правила, приказы и ходы целиком берутся из app.js: здесь только то, как это выглядит.
// Знаки, приборы, карточки и слова рисуются на одном листе и вместе с картой проходят через стекло (glass.js).
//   на карте:  приказы, места, названия, отряды
//   приборы:   срок и приказы слева вверху, значки справа, линейка слева внизу, ход справа внизу
//   в центре:  строка новостей и отряды, приказ фразой, прошлый ход
//   сбоку:     сводка, поиск, условные знаки одной колонкой текста
// Каждое место, куда можно нажать, кладётся в this.ui; то же самое лежит настоящими кнопками в acts() для клавиатуры.
const Screen = (() => {
const { Marks, EMBLEM, SIDE, TXT, FRAME, LINE, SIZE, FONT, glyph, ease, tone, rgb } = MARKS, K1 = MARKS.clamp, TAU = Math.PI * 2;
const ICON = { light: 'M4 7h7M15 7h5M13 5v4M4 12h2M10 12h10M8 10v4M4 17h9M17 17h3M15 15v4', find: 'M10.500 4.500a6 6 0 1 0 .01 0M15 15l5.500 5.500', signs: 'M4 5h5v5H4zM6.500 13.500l3 3-3 3-3-3zM13 7.500h8M13 16.500h8', moon: 'M19.800 14.600A8.300 8.300 0 0 1 9.400 4.200a8.300 8.300 0 1 0 10.400 10.400z', sun: 'M12 7.800a4.200 4.200 0 1 0 .01 0M12 2.200v2.200M12 19.600v2.200M2.200 12h2.200M19.600 12h2.200M5.100 5.100l1.500 1.500M17.400 17.400l1.500 1.500M5.100 18.900l1.500-1.500M17.400 6.600l1.500-1.500', full: 'M9 5H5v4M15 5h4v4M9 19H5v-4M15 19h4v-4', small: 'M5 9h4V5M19 9h-4V5M5 15h4v4M19 15h-4v4', check: 'M5 13l5 5L20 7', news: 'M5 4.500h14v15H5zM8.500 9h7M8.500 12.500h7M8.500 16h4' };
// Полный экран. Браузер разрешает его только в ответ на нажатие, а на iPhone не разрешает совсем, там значка нет
const Full = {
  can: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  async flip(app) { const d = document, e = d.documentElement; try { if (this.on()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else await (e.requestFullscreen || e.webkitRequestFullscreen).call(e); } catch (err) { app.tell('Браузер не разрешил полный экран. Откройте карту отдельной страницей.'); } }
};
const lower = s => s[0].toLowerCase() + s.slice(1);

return class Screen extends Component {
  // буквы нужны до первого кадра: на холсте их не подменить на ходу
  static fonts() { return Promise.all(['500', '600'].map(w => document.fonts.load(w + ' 20px "Fira Sans Condensed"', 'ЫАa7'))); }
  constructor(p) { super(p); addEventListener('pageshow', e => { if (!e.persisted || !this.e) return; this.flown = false; this.e.fade = 0; this.e.flight = null; this.e.cam = { ...this.e.cam, ...this.start(), p: 47, y: 0 }; this.e.need = true; });   // вернулись кнопкой «назад»
    this.ui = []; this.spots = []; this.pics = {}; this.born = {}; this.scroll = 0; this.dirty = true; this.till = 0; this.popAt = 0; for (const k of ['pen', 'seek']) this.r[k] = e => { this[k] = e; if (e) { this.dirty = true; if (!matchMedia('(pointer:coarse)').matches) e.focus({ preventScroll: true }); } }; }
  get Map() { return Glass; }
  componentDidMount() {
    super.componentDidMount(); const seen = () => this.setState({}), key = e => { if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !Full.can) return; e.preventDefault(); Full.flip(this); };
    const on = [[document, 'fullscreenchange', seen], [document, 'webkitfullscreenchange', seen], [window, 'keydown', key]]; on.forEach(q => q[0].addEventListener(q[1], q[2])); this.unhook = () => on.forEach(q => q[0].removeEventListener(q[1], q[2]));
  }
  componentWillUnmount() { this.unhook(); super.componentWillUnmount(); }
  fresh() { return { ...super.fresh(), writing: false }; }

  // ——— связь с правилами
  viewed() { if (this.e && !this.e.screen) { this.e.screen = this; this.m = new Marks(this.e.ctx); } this.dirty = true; super.viewed(); }
  hovered(h) { super.hovered(h); this.dirty = true; }
  tap(x, z) { const p = this.e.tapP, m = p && this.near(p); this.e.tapP = null; if (m) m.go(); else super.tap(x, z); }
  begin(k, ...a) { this.setState({ writing: k === 'own' }); super.begin(k, ...a); }
  frame(l) { const f = this.e.look; this.e.look = (x, z, d) => { const w = Math.max(...l.map(p => Math.max(Math.abs(p[0] - x) * 2, Math.abs(p[1] - z) * 3.4))); f.call(this.e, x, z, clamp(w * 2.1, 4.2, d)); }; try { super.frame(l); } finally { delete this.e.look; } }
  pick(id) { this.setState({ writing: false }); super.pick(id); }
  publish() { if (!this.state.pub) this.e.jolt(1); super.publish(); }
  sky() { this.e && this.e.jolt(.8); return super.sky(); }
  componentDidUpdate(pp, ps) {
    super.componentDidUpdate(pp, ps); const s = this.state, now = performance.now(); this.dirty = true;
    if (s.pop !== ps.pop) this.popAt = now; if (s.sheet !== ps.sheet || s.find !== ps.find || s.leg !== ps.leg) { this.scroll = 0; this.colAt = now; } if (s.sel !== ps.sel || s.view !== ps.view || s.pub !== ps.pub) { this.dockAt = now; } if (s.say !== ps.say) this.sayAt = now;
    if (s.pop && s.pop !== ps.pop && this.e && this.e.w <= 760) this.below(s.pop);
    if (s.t !== ps.t && !s.pub) { this.e.jolt(1); if (s.t > ps.t) for (const k in this.W.dead) if (this.W.dead[k] === s.t) this.e.jolt(1.4); } if (this.e) this.e.need = true;
  }

  // на телефоне место отъезжает вниз, чтобы карточка встала над ним
  below(id) { const E = this.e, w = this.at(id); if (!w) return; if (E.flight) { E.cam = { ...E.cam, ...E.flight.b }; E.flight = null; } E.mats(); const p = E.gp(...w), b = p && E.plane(clamp(p[0], 70, E.w - 70), E.vh * .63, E.ty || 0), a = p && E.plane(p[0], p[1], E.ty || 0); if (a && b) E.fly({ x: E.cam.x + a[0] - b[0], z: E.cam.z + a[1] - b[1] }, 500); }

  // ——— всё, что можно нажать, словами
  renderVals() {
    const v = super.renderVals(), s = this.state, B = (k, t, go, on) => ({ k, t, go, on, see: () => { this.keyAt = k; this.dirty = true; this.e && (this.e.need = true); }, off: () => { this.keyAt = null; this.dirty = true; this.e && (this.e.need = true); } });
    if (v.comp && !(s.writing || s.ord[s.t][s.sel].k === 'own')) v.noteOff = true; v.writing = v.comp && !v.noteOff; v.told = s.say || (v.pub ? 'Ведущий разбирает приказы и публикует ход' : ''); this.v = v;
    v.order = v.cmd ? [...v.verbs.map((q, i) => B('verb' + i, q.b, q.go)), ...v.parts.map((q, i) => q.chip ? B('part' + i, q.t, q.act) : null), ...v.opts.map((q, i) => B('opt' + i, q.t, q.go, q.on)), ...this.dockWords().map(q => B(q.k, q.t, q.go))].filter(Boolean) : [];
    v.main = [B('turn', this.turnWord(), () => this.turnGo()), B('news', 'Сводка', v.openSheet), B('find', 'Найти на карте', v.openFind), B('signs', 'Условные знаки', v.openLeg), B('sky', v.skyL, v.sky), ...(window.LIGHT ? [B('light', 'Свет города', () => LIGHT.flip())] : []), ...(Full.can ? [B('full', Full.on() ? 'Выйти из полного экрана' : 'На весь экран', () => Full.flip(this))] : []), ...(LEVELS.off() ? [] : LEVELS.list.filter(q => q[0] !== 'city').map(([k, t]) => B('level-' + k, t, () => this.leave(k)))), ...v.scales.map((q, i) => B('scale' + i, 'Показать: ' + q.t, q.go, q.on)), B('zout', 'Дальше', v.zout), B('zin', 'Ближе', v.zin), B('flip', v.planT, v.flip)];
    v.turnList = v.turns.map(q => B('t' + q.n, q.lab, q.go)); v.colList = this.colActs(v).map(q => B(q.k, q.t, q.go)); v.cardList = this.cardActs(v).map(q => B(q.k, q.t, q.go));
    v.markList = [...v.units, ...v.foes, ...v.pois].map(q => B(q.id, q.lab, q.go)); return v;
  }
  turnWord() { const v = this.v; return v.past ? `вернуться к ходу ${v.now}` : v.comp ? lower(v.sendT) : 'опубликовать ход'; }
  turnGo() { const v = this.v; if (v.pub) return; if (v.past) v.back(); else if (v.comp) { if (v.cant) this.tell(v.hint || 'В приказе ещё чего-то не хватает.'); else { this.setState({ writing: false }); v.send(); this.e.jolt(.35); } } else v.publish(); }
  dockWords() {
    const v = this.v, w = []; if (v.comp) { if (v.noteOff) w.push({ k: 'note', t: v.note ? 'изменить замысел' : 'добавить замысел', go: () => this.setState({ writing: true }) }); if (v.undo) w.push({ k: 'undo', t: 'убрать точку', go: v.onUndo }); w.push({ k: 'other', t: 'другой приказ', go: () => { this.setState({ writing: false }); v.other(); } }); }
    if (v.done) w.push({ k: 'edit', t: 'изменить', go: v.edit }, { k: 'withdraw', t: 'отозвать', go: v.withdraw }); if (this.small) w.push({ k: 'next', t: 'другой отряд', go: v.next }); else w.push({ k: 'prev', t: '‹', tip: 'Предыдущий отряд', go: v.prev }, { k: 'next', t: 'другой отряд ›', go: v.next }); w.push({ k: 'close', t: 'закрыть', go: v.unsel }); return w;
  }
  cardActs(v) { const c = v.popC, b = v.popB, o = []; if (c && c.live) o.push({ k: 'rec', t: 'разведать', go: c.rec }, { k: 'hit', t: 'атаковать', go: c.hit }); if (b && b.can) o.push({ k: 'raze', t: 'приказать снести', go: b.raze }); return o; }
  colActs(v) { if (v.sheet) return [{ k: 'cx', t: 'Закрыть сводку', go: v.closeSheet }, ...v.rRes.map((q, i) => ({ k: 'res' + i, t: 'Показать на карте: ' + q.n, go: q.act })), ...v.rOwn.filter(q => q.has).map((q, i) => ({ k: 'own' + i, t: q.l, go: q.act })), { k: 'again', t: 'Начать заново с хода 7', go: v.reset }]; if (v.find) return [{ k: 'cx', t: 'Закрыть поиск', go: v.openFind }, ...v.found.map((q, i) => ({ k: 'f' + i, t: q.n + ', ' + q.d, go: q.go }))]; if (v.leg) return [{ k: 'cx', t: 'Закрыть условные знаки', go: v.openLeg }]; return []; }

  // ——— указатель
  hit(p) { const x = p[0] / this.k, y = p[1] / this.k; for (let i = this.ui.length - 1; i >= 0; i--) { const r = this.ui[i].r; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return this.ui[i]; } return null; }
  near(p) { for (const q of this.spots) if (q.half && Math.abs(p[0] / this.k - q.p[0]) < q.half && Math.abs(p[1] / this.k - q.p[1]) < q.r * .7) return q; const x = p[0] / this.k, y = p[1] / this.k, t = matchMedia('(pointer:coarse)').matches ? 24 : 17; let b = null, d = 1e9; for (const q of this.spots) { const l = Math.hypot(q.p[0] - x, q.p[1] - y) / (q.big ? 1.25 : 1); if (l < Math.max(q.r, t) && l < d) { d = l; b = q; } } return b; }
  point(p) { const it = p && this.hit(p), m = p && !it && this.near(p), k = it ? it.k || '' : m ? m.k : null, tip = it ? it.tip || '' : m ? m.tip : ''; this.mouse = p; if (k !== this.hot || tip !== this.tip) { this.hot = k; this.tip = tip; this.dirty = true; this.e.need = true; } return it ? it.go || it.roll : m && !this.e.aim; }
  is(k) { return this.hot === k || this.keyAt === k; }
  // место для нажатия. Клавиатура показывает себя уголками вокруг него
  btn(k, x0, y0, x1, y1, go, tip, more) { this.ui.push({ k, r: [x0, y0, x1, y1], go, tip, ...more }); if (this.keyAt === k) this.corners(x0, y0, x1, y1); return this.is(k); }
  corners(x0, y0, x1, y1, c = '#fff', w = 2) { const g = this.g, n = Math.min(9, (y1 - y0) / 3); g.save(); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [x, y, i, j] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(x + i * n, y); g.lineTo(x, y); g.lineTo(x, y + j * n); } g.stroke(); g.restore(); }

  // ——— письмо
  say(s, x, y, size, { c = TXT.ink, a = 1, sp = .2, w = 500, al = 'left', halo = 1 } = {}) { const g = this.g; if (a <= 0) return; g.save(); g.globalAlpha *= a; g.font = `${w} ${size}px ${FONT}`; g.letterSpacing = sp + 'px'; g.textAlign = al; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (halo) { g.strokeStyle = TXT.halo; g.lineWidth = Math.max(3.4, size * .24); g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); g.restore(); }
  wide(s, size, w = 500, sp = .2) { return this.m.width(s, size, w, sp); }
  wrap(s, w, size) { return this.m.wrap(s, w, size); }
  // слово-действие: подчёркнуто, без кнопки
  word(k, s, x, y, size, go, { c = SIDE.own.text, a = 1, on, tip, line = 1 } = {}) { const w = this.wide(s, size, 500, .3), hot = this.btn(k, x - 7, y - size * 1.25, x + w + 7, y + size * .75, go, tip), g = this.g; this.say(s, x, y, size, { c: hot || on ? '#fff' : c, a, sp: .3 }); if (line) { g.save(); g.globalAlpha *= a * (hot || on ? .95 : .45); g.fillStyle = hot || on ? '#fff' : c; g.fillRect(x, y + size * .3, w, on ? 2 : 1); g.restore(); } return w; }
  sign(d, x, y, size, c, a = 1, lw = 1.7) { const g = this.g; g.save(); g.globalAlpha *= a; g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24); g.lineCap = g.lineJoin = 'round'; for (const [w, q] of [[lw * 3.1, TXT.halo], [lw, c]]) { g.lineWidth = w * 24 / size * (size / 24 > 1 ? size / 24 : 1); g.strokeStyle = q; g.stroke(glyph(d)); } g.restore(); }
  soft(x0, y0, x1, y1, a, r) { const g = this.g, G = r ? g.createRadialGradient(x0, y0, r * .12, x0, y0, r) : g.createLinearGradient(x0, y0, x1, y1); G.addColorStop(0, `rgba(4,7,12,${a})`); G.addColorStop(r ? .45 : .5, `rgba(4,7,12,${a * (r ? .72 : .42)})`); G.addColorStop(1, 'rgba(4,7,12,0)'); g.fillStyle = G; g.fillRect(0, 0, this.VW, this.VH); }

  // ——— кадр
  stale(now) { const E = this.e, c = E.cam, sig = [c.x, c.z, c.d, c.p, c.y, E.ty, E.w, E.vh, E.od].join(), go = sig !== this.sig || this.dirty || now < this.till || this.spin && !calm() || Object.keys(E.moves).length > 0; this.sig = sig; return go; }
  // сколько прошло с события, от 0 до 1; пока не дошло до конца, экран перерисовывается
  since(at, d, wait = 0) { if (calm() || !at) return 1; const k = (this.now - at - wait) / d; if (k < 1) this.till = Math.max(this.till, at + wait + d + 40); return K1(k); }
  P(x, z, up = 0) { const p = this.e.gp(x, z, up); return p && [p[0] / this.k, p[1] / this.k]; }
  onView(p, m = 60) { return !!p && p[0] > -m && p[1] > -m && p[0] < this.VW + m && p[1] < this.VH + m; }
  paint(now) {
    const E = this.e, g = this.g = E.ctx, v = this.v, s = this.state; this.dirty = false; this.spin = false; this.now = now; this.t = calm() ? 0 : now / 1000; this.small = E.w <= 760; const small = this.small, k = this.k = small ? 1 : K1(Math.min(E.w / 1760, E.vh / 1000), .87, 1.5), S = E.od * k; E.unit = k;
    this.VW = E.w / k; this.VH = E.vh / k; g.setTransform(S, 0, 0, S, 0, 0); g.clearRect(0, 0, this.VW, this.VH); if (!v || !s.ready) return; const was = this.ui; this.ui = []; this.spots = []; this.z = (small ? .88 : 1) * K1((20 / E.cam.d) ** .30, .86, 1.3); this.m.u = 1; this.m.th = .56 * this.z;   // знаки мелкие, вблизи чуть крупнее
    this.cover = (was.find(q => q.card) || {}).r; this.taken = was.filter(q => q.r[2] - q.r[0] < this.VW * .8).map(q => q.r); this.inset = small ? 20 : 72; this.mid = !small && (v.sheet || v.find || v.leg) ? (this.VW - 270) / 2 : this.VW / 2; this.covers = [this.cover, small ? [0, 0, this.VW, 122] : [40, 40, 222, 176], !small && [this.VW - 440, 40, this.VW, 104], v.cmd && this.dockTop && [small ? 0 : 300, this.dockTop, small ? this.VW : this.VW - 260, this.VH], (v.sheet || v.find || v.leg) && (small ? [0, 70, this.VW, this.VH] : [this.VW - 500, 0, this.VW, this.VH]), ...(small ? [[0, this.VH - 180, this.VW, this.VH]] : [[this.VW - 270, this.VH - 200, this.VW, this.VH], [40, this.VH - 260, 200, this.VH], !v.cmd && !v.past && [this.mid - 260, this.VH - 150, this.mid + 260, this.VH]])].filter(Boolean); if (this.bare) { this.covers = []; this.taken = []; } this.taken.push(...this.covers);
    g.save(); g.setTransform(E.od, 0, 0, E.od, 0, 0); g.lineJoin = g.lineCap = 'round'; E.drawThread(DATA.line.thread, now); g.restore();
    this.orders(); this.lands(); this.places(); this.troops(); if (this.bare) return; this.rimmed();
    const cm = v.cmd || v.past || v.pub, d = small ? 1 : ease(this.since(this.dockAt, 420)); this.soft(0, this.VH, 0, this.VH - (cm ? 310 : small ? 210 : 190), cm ? .84 : .58); this.soft(0, 0, 0, 170, .5); if (!small) { this.soft(0, 0, 230, 0, .34); }
    this.colShade(); const col = v.sheet || v.find || v.leg, full = small && col; if (v.pop && !full) this.card(); this.corner(); if (!full && !(small && v.pop)) this.levels(); this.tools(); if (!small || !v.cmd && !full && !v.pop) this.ruler(); this.tile(); if (full); else if (v.cmd) this.order(d); else if (v.past) this.history(d); else if (v.pub) this.waiting(); else this.idle(d); this.column(); this.pens();
    if (this.mouse) this.point(this.mouse); if (now < this.till) E.need = true;   // под неподвижным курсором могло смениться всё
  }
  // рамка пульта, общая с планетой
  rimmed() { const { VW, VH } = this, E = this.e, key = [VW, VH, E.od, JSON.stringify(FRAME)].join(); if (this.rimK !== key) { this.rimK = key; this.rim = MARKS.frame(E.ink.width, E.ink.height, E.od * this.k, { VW, VH, big: !this.small, cross: [.14, .80] }); } this.g.drawImage(this.rim, 0, 0, VW, VH); }

  // ——— на карте
  free(x0, y0, x1, y1, keep = true) { if (this.taken.some(q => x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1])) return false; if (keep) this.taken.push([x0, y0, x1, y1]); return true; }
  under(p, r) { return this.covers.some(c => p[0] > c[0] - r && p[0] < c[2] + r && p[1] > c[1] - r && p[1] < c[3] + r); }
  // знак появляется один раз; key помнит, когда
  grow(key, d = 650) { const b = this.born; if (!b[key]) { b[key] = this.now; if (Object.keys(b).length > 260) for (const k of Object.keys(b).slice(0, 120)) delete b[k]; } return this.since(b[key], d); }
  way(pts) { return this.e.line(pts).map(q => [q[0] / this.k, q[1] / this.k]); }
  // l: вид линии из data/style.json
  trace(p, side, { l = LINE.route, dash, w = l.width, a = 1, run = 0 } = {}) { if (p.length < 2) return; const g = this.g, S = tone(side); g.save(); g.globalAlpha = a; g.lineCap = g.lineJoin = 'round'; for (const [q, c, d] of [[w + l.glow, `rgba(${S.deep},${l.glowAlpha})`], [w + l.halo, TXT.halo], [w, S.core, dash]]) { this.m.path(p); g.lineWidth = q; g.strokeStyle = c; g.setLineDash(d || []); g.lineDashOffset = -this.t * run; g.stroke(); } g.restore(); if (run && dash) this.spin = true; }
  // приказ ещё не отправлен: по нему бежит белый пунктир
  dashed(p) { const l = LINE.draft; if (p.length > 1) this.trace(p, l.color, { dash: l.dash, w: l.width, run: l.run }); }
  head(p, side) { if (p.length < 3) return; const g = this.g, S = tone(side), b = p[p.length - 1]; let i = p.length - 2; while (i > 0 && Math.hypot(b[0] - p[i][0], b[1] - p[i][1]) < 12) i--; const a = Math.atan2(b[1] - p[i][1], b[0] - p[i][0]), s = LINE.route.tip * Math.min(1.2, this.z); g.save(); g.translate(...b); g.rotate(a); g.beginPath(); g.moveTo(s * .55, 0); g.lineTo(-s * .8, s * .62); g.lineTo(-s * .45, 0); g.lineTo(-s * .8, -s * .62); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = TXT.halo; g.lineWidth = 4; g.stroke(); g.fillStyle = S.core; g.fill(); g.restore(); }
  orders() {
    const E = this.e, m = this.m, g = this.g, z = this.z; for (const s of E.shapes) {
      const l = LINE[s.k], side = l.color, key = s.k + (s.pts ? s.pts.length + ':' + s.pts[0] : [s.x, s.z, s.a, s.b].join()) + side;
      if (s.k === 'route') {
        const p = this.way(s.pts); if (p.length > 1) this.trace(p, side, s.draft ? { dash: l.dash, run: l.run } : {}); (s.dots || []).forEach(q => { const c = this.P(...q, .012); if (c) { g.fillStyle = tone(side).core; g.strokeStyle = TXT.halo; g.lineWidth = 3; g.beginPath(); g.arc(...c, l.dot, 0, TAU); g.stroke(); g.fill(); } }); if (p.length > 2) this.head(p, side);
        if (s.live && E.aim && E.gc && E.cur) { const a = s.pts[s.pts.length - 1], q = this.way([a, E.gc]); this.trace(q, 'draft', { dash: l.nextDash, w: l.nextWidth, a: .8 }); const e = q[q.length - 1]; if (e) this.say(km(plen([...s.pts, E.gc])), e[0] + 16, e[1] - 10, 15, { c: '#fff' }); }
      }
      if (s.k === 'area') { const p = E.ring(s.x, s.z, s.r).map(q => [q[0] / this.k, q[1] / this.k]); g.save(); m.path(p); g.fillStyle = `rgba(${tone(side).deep},${l.fill})`; g.fill(); g.restore(); this.trace(p, side, { l, dash: s.draft ? l.dash : null, run: l.run }); const c = this.P(s.x, s.z, .012); if (c) this.sign(IC.eye || IC.agent || ICON.find, c[0], c[1], l.icon * z, tone(side).core, 1, SIZE.line.width); }
      if (s.k === 'fort') { const R = s.r || l.radius, p = []; for (let i = 0; i <= 18; i++) { const a = -.35 + i / 18 * (TAU - .5), q = this.P(clamp(s.x + Math.cos(a) * R, 0, 28), clamp(s.z + Math.sin(a) * R, 0, 20), .012); if (q) p.push(q); } if (p.length > 3) m.front('own', p, s.built ? 1 : this.grow(key), { dir: -1, a: s.built ? l.builtAlpha : 1, l }); if (s.draft) this.dashed(p); }
      if (s.k === 'trench') { const pts = s.live && E.aim && E.gc && E.cur && s.pts.length ? [...s.pts, E.gc] : s.pts, p = pts.map(q => this.P(...q, .012)).filter(Boolean); if (p.length > 1) { m.front('own', p, 1, { dir: this.facing(pts, p), a: s.built ? l.builtAlpha : 1, l }); if (s.draft) this.dashed(m.curve(p, 8)); } else if (p[0]) m.dot(p[0], 1, this.t); }
      if (s.k === 'bar') { const c = this.P(s.x, s.z, .01); if (c) for (const [w, q] of [[l.width + l.halo, TXT.halo], [l.width, tone(side).core]]) { const { half: i, height: j } = l; g.save(); g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = q; g.beginPath(); for (const x of [-l.gap, 0, l.gap]) { g.moveTo(c[0] + x - i, c[1] - j); g.lineTo(c[0] + x + i, c[1] + j); g.moveTo(c[0] + x + i, c[1] - j); g.lineTo(c[0] + x - i, c[1] + j); } g.stroke(); g.restore(); } }
      if (s.k === 'strike') this.strike(s, side, key);
      if (s.k === 'aim') { const c = this.P(s.x, s.z, .03), r = l.radius * z; if (c) this.corners(c[0] - r, c[1] - r, c[0] + r, c[1] + r, tone(l.color).core, l.width); }
    }
  }
  // зубцы смотрят на ближайшего противника
  facing(pts, p) { const mid = pts[pts.length >> 1], c = this.contacts(this.state.view).map(q => [q.x, q.z]).sort((a, b) => dist(a, mid) - dist(b, mid))[0], q = c && this.P(...c); if (!q) return 1; const a = p[0], b = p[p.length - 1], x = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); return x >= 0 ? 1 : -1; }
  strike(s, side, key) {
    const E = this.e, k = LINE.strike, a = this.P(...s.a, .03), b = this.P(...s.b, .03); if (!a || !b) return; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), z = this.z; if (L < 54 * z) return; let p;
    if (s.arc && !E.flat) { const l = Math.hypot(s.a[0] - s.b[0], s.a[1] - s.b[1]), h0 = E.h(...s.a), h1 = E.h(...s.b); p = []; for (let i = 0; i <= 10; i++) { const t = i / 10, q = E.prj(mix(s.a[0], s.b[0], t), mix(h0, h1, t) + l * k.arc * t * (1 - t), mix(s.a[1], s.b[1], t)); if (q) p.push([q[0] / this.k, q[1] / this.k]); } this.trace(this.way([s.a, s.b]), side, { dash: k.groundDash, w: k.groundWidth, a: k.groundAlpha }); }
    else { const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], q = (b[0] > a[0] ? -1 : 1) * Math.min(46, L * .14); p = [a, [(a[0] + b[0]) / 2 + n[0] * q, (a[1] + b[1]) / 2 + n[1] * q], b]; }
    let c = this.m.curve(p, 5); const cut = (r, o) => { const e = r[0]; let i = 0; while (i < r.length - 4 && Math.hypot(r[i][0] - e[0], r[i][1] - e[1]) < o) i++; return r.slice(i); }; c = cut(cut(c, k.gapFrom * z).reverse(), k.gapTo * z).reverse(); if (c.length < 8) return; const n = Math.max(2, Math.round(c.length / 9)); this.m.arrow('own', c.filter((_, i) => i % n === 0 || i === c.length - 1), this.grow(key, 800), { w: (s.arc ? k.arcWidth : k.width) * z, a: s.draft ? k.draftAlpha : 1 }); if (s.draft) this.dashed(c.slice(4, -6));
  }
  lands() {
    const d = this.e.cam.d, up = this.taken; // отрядам место занимаем раньше названий
    const v = this.v, r = 17 * this.z; for (const u of v.units) { const p = this.spot(u.id); if (p) up.push([p[0] - r, p[1] - r, p[0] + r, p[1] + r + 14]); } for (const f of v.foes) { const p = this.spot(f.id); if (p) up.push([p[0] - r, p[1] - r, p[0] + r, p[1] + r + 14]); }
    if (d < 10.8) for (const q of v.pois) { const b = POI[q.id], p = this.P(b.x, b.z, b.lift ? b.lift * .5 : .02); if (p) up.push([p[0] - 15, p[1] - 15, p[0] + 15, p[1] + 15]); }
    for (const l of LAND) { const kind = l[3].slice(0, 2).trim(); if (d < l[4] || d > l[5] || kind !== 'c1' && d > (kind === 'c3' ? 9.5 : 18)) continue; const p = this.P(l[1], l[2]); if (!this.onView(p, 0)) continue; const q = kind, T = SIZE.label, size = q === 'c1' ? T.city : T.small, sp = q === 'c1' ? 4 : q === 'c2' ? .6 : q === 'c3' ? .4 : 1.6, name = q === 'c1' ? l[0].toUpperCase() : l[0], w = this.wide(name, size, 500, sp) + 8; if (!this.free(p[0] - w / 2, p[1] - size, p[0] + w / 2, p[1] + 5)) continue; if (this.bare) { const id = 'l' + LAND.indexOf(l); this.spots.push({ p: [p[0], p[1] - size * .35], r: size, half: w / 2, k: id, go: () => this.thing(id), tip: '' }); } this.m.halo(name, p[0] + sp / 2, p[1], size, this.focus === 'l' + LAND.indexOf(l) ? '#fff' : q === 'c1' ? T.cityColor : q === 'w' ? T.waterColor : q === 'r' ? T.reliefColor : T.color, { sp, a: q === 'c1' ? .9 : .7 }); }
  }
  spot(id) { if (this.carry && this.carry.id === id) return this.P(...this.carry.at, .02); const E = this.e, u = this.W.pos[id], c = !u && this.contacts(this.state.view).find(k => k.id === id), w = u ? u[this.state.view] : c && [c.x, c.z]; return w ? this.P(...E.posOf({ id, x: w[0], z: w[1] }, this.now), .02) : null; }
  places() {
    const s = this.state, mk = DATA.files.style.marks.place, d = this.e.cam.d, aim = this.e.aim, near = K1((mk.signFrom - d) / 4), max = aim ? mk.from + 10 : mk.from; if (d > max) return; const o = this.o();
    for (const q of this.v.pois) { const b = POI[q.id], p = this.P(b.x, b.z, b.lift ? b.lift * .5 : .02); if (!this.onView(p, 0)) continue; const h = this.side(q.id, s.view), on = s.pop === q.id || this.focus === q.id || o && o.to === q.id, hot = this.is(q.id), r = near > .3 || on || hot ? mix(mk.sizeFar, mk.size, near) : mk.dot, side = h === 2 ? 'foe' : 'own';
      if (!on && this.under(p, 4)) continue; if (!on && !hot && !this.free(p[0] - r, p[1] - r, p[0] + r, p[1] + r)) { if (near <= .3) continue; }
      this.m.spot(p, IC[b.ic], side, r, { on: on || hot, dead: q.dead, a: on || hot ? 1 : .9 }); this.spots.push({ p, r: r + 6, k: q.id, go: q.go, tip: hot || near < .3 ? q.lab : '' });
      if (s.pop !== q.id && (hot || on || d < mk.nameFrom)) { const w = this.wide(b.n, mk.label, 500, .3); if (hot || this.free(p[0] - w / 2, p[1] + r + 4, p[0] + w / 2, p[1] + r + 20)) this.m.halo(b.n, p[0], p[1] + r + mk.label + 1, mk.label, hot ? '#fff' : q.dead ? TXT.dead : h === 2 ? SIDE.foe.text : SIZE.label.color, { sp: .3, a: hot ? 1 : .8 }); }
      if (this.keyAt === q.id) this.corners(p[0] - 20, p[1] - 20, p[0] + 20, p[1] + 20); }
  }
  troops() {
    const v = this.v, s = this.state, g = this.g, z = this.z, size = SIZE.unit.size * z, R = size / 2, used = [], L = []; const o = this.o();
    for (const f of v.foes) { const c = this.contacts(s.view).find(k => k.id === f.id); if (!c) continue; L.push({ id: f.id, side: 'foe', name: c.now ? f.n : `${f.n}, ход ${c.t}`, ghost: !c.now, ic: FOE[f.id].ic, go: f.go, tip: f.lab, on: s.pop === f.id || this.focus === f.id || o && o.to === f.id }); }
    for (const u of v.units) { const q = UNITS.find(a => a.id === u.id); L.push({ id: u.id, side: 'own', name: u.s, ic: q.ic, go: u.go, tip: u.lab, on: v.cmd && s.sel === u.id || s.pop === u.id || this.focus === u.id, sent: u.sent, draft: u.draft }); }
    for (const q of L) q.p = this.spot(q.id); L.sort((a, b) => (a.on ? 1 : 0) - (b.on ? 1 : 0) || (a.p ? a.p[1] : 0) - (b.p ? b.p[1] : 0));
    for (const q of [...L].reverse()) { if (!q.p) continue; let at = q.p; for (const [x, y] of [[0, 0], [1.25, 0], [-1.25, 0], [.9, -1.2], [-.9, -1.2], [2.5, 0], [-2.5, 0]]) { const c = [q.p[0] + x * size, q.p[1] + y * size]; if (!used.some(u => Math.abs(u[0] - c[0]) < size * .98 && Math.abs(u[1] - c[1]) < size * 1.05)) { at = c; break; } } used.push(at); q.at = at; }
    for (const q of L) { if (!q.p || !this.onView(q.at)) continue; const hot = this.is(q.id), S = SIDE[q.side], p = q.at, hid = !q.on && this.under(p, R), fade = hid ? .18 : 1; g.save(); g.globalAlpha = fade;
      if (p !== q.p) { this.trace([q.p, p], q.side, { w: 1, a: .7 }); g.fillStyle = S.core; g.beginPath(); g.arc(...q.p, 2.2, 0, TAU); g.fill(); }
      if (q.on) { this.spin = true; g.save(); const l = LINE.ring; g.strokeStyle = tone(l.color).core; g.globalAlpha = l.alpha; g.lineWidth = l.width; g.setLineDash(l.dash); g.lineDashOffset = -this.t * l.run; g.beginPath(); g.ellipse(p[0], p[1] + R * .15, R * l.radius, R * l.radius, 0, 0, TAU); g.stroke(); g.restore(); }
      this.m.unit(q.side, p, size, 1, { a: fade, white: q.on || hot, ghost: q.ghost ? this.t + 1 : 0 }); const n = q.name, fs = SIZE.unit.label, w = this.wide(n, fs, 500, .3), near = this.e.cam.d < SIZE.unit.labelFrom, named = near || hot || q.on || q.sent || q.draft, y = p[1] + R + fs, c = q.on || hot ? '#fff' : S.text, extra = q.sent || q.draft ? 16 : 0; let x = p[0] - (w + extra) / 2; if (!hid && named) this.say(n, x, y, fs, { c, sp: .3 });
      if (q.sent && !hid) this.sign(ICON.check, x + w + 9, y - fs * .32, 12, '#fff', 1, 2.2); if (q.draft && !hid) { g.save(); g.translate(x + w + 9, y - fs * .32); g.rotate(Math.PI / 4); g.strokeStyle = TXT.halo; g.lineWidth = 4; g.strokeRect(-2.8, -2.8, 5.6, 5.6); g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.strokeRect(-2.8, -2.8, 5.6, 5.6); g.restore(); }
      this.spots.push({ p, r: R, big: true, k: q.id, go: q.go, tip: q.tip }); if (this.keyAt === q.id) this.corners(p[0] - R - 6, p[1] - R - 6, p[0] + R + 6, p[1] + R + 24); g.restore(); }
  }

  // ——— выноска: точка, линия, снимок, название, одна мысль и тихие действия
  photo(id, dead) { const n = id + (dead ? '-x' : ''); if (this.pics[n] !== undefined) return this.pics[n]; this.pics[n] = null; fetch(`photos/${n}.jpg`).then(r => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.blob(); }).then(b => createImageBitmap(b)).then(b => { this.pics[n] = b; this.popAt = Math.max(this.popAt, performance.now() - 250); this.dirty = true; this.e.need = true; }).catch(e => { console.warn('Снимка нет', e.message); this.pics[n] = false; this.dirty = true; this.e.need = true; }); return null; }
  card() {
    const v = this.v, s = this.state, g = this.g, m = this.m, { VW, VH, small } = this, id = s.pop, c = v.popC, b = v.popB, u = v.popU, w0 = this.at(id); if (!w0 || !(c || b || u)) return; const T = this.since(this.popAt, 1300) * 1.3, kk = (a, d) => K1((T - a) / d), p = (c || u) ? this.spot(id) || this.P(...w0) : this.P(...w0, .02); if (!p) return;
    const h = b ? this.side(id, s.view) : 0, dead = b && this.gone(id, s.view), side = c || h === 2 ? 'foe' : 'own', im = b ? this.photo(id, dead && !['hosp', 'nit', 'relay'].includes(id)) : false, shot = im !== false, W = small ? Math.min(290, VW - 60) : 276,  ts = small ? 24 : 27, bs = 17, acts = this.cardActs(v);
    const text = c ? [c.what + '. ' + c.when + '.', c.old ? 'Где отряд сейчас, неизвестно.' : '', 'Источник: ' + c.src + '.'] : b ? [b.what, b.give ? 'Даёт: ' + lower(b.give) : ''] : [u.what[0].toUpperCase() + u.what.slice(1) + '.', `На ходу ${u.t}: сила ${u.f}, дух ${u.m}.`]; const lines = text.filter(Boolean).flatMap((q, i) => this.wrap(q, W, bs).map(l => [l, i])); const n = c ? c.n : b ? b.n : u.n, state = b ? b.st : '';
    const rest = ts + 20 + (state ? 24 : 0) + lines.length * 22 + (c ? 26 : 0) + (acts.length ? 34 : 0), room = small ? p[1] - 46 - 104 - rest - 14 : 999, ph = shot ? Math.min(Math.round(W * .56), small && room > 70 ? room : 999) : 0, H = (ph ? ph + 14 : 0) + ts + 20 + (state ? 24 : 0) + lines.length * 22 + (c ? 26 : 0) + (acts.length ? 34 : 0); let x, y; const low = v.cmd || v.past ? 230 : 180;
    if (small) { x = K1((p[0] - W / 2), 26, VW - W - 26); y = p[1] - 46 - H > 96 ? p[1] - 46 - H : p[1] + 46 + H < VH - 130 ? p[1] + 46 : 104; } else { const X1 = VW - W - (v.sheet || v.find || v.leg ? 500 : 84), fit = ([dx, dy]) => [K1(dx > 0 ? p[0] + dx : p[0] + dx - W, 84, X1), K1(p[1] + dy * H, 100, Math.max(100, VH - H - low))]; if (this.nook?.id !== id || this.nook.h !== H || this.e.flight) { const M = [...v.units, ...v.foes].filter(q => q.id !== id).map(q => this.spot(q.id)).filter(Boolean); let best = null; for (const dx of [84, -84, 200, -200]) for (const dy of [-.45, -.8, -.12]) { const [a, b] = fit([dx, dy]), hit = M.filter(q => q[0] > a - 34 && q[0] < a + W + 34 && q[1] > b - 40 && q[1] < b + H + 24).length, self = p[0] > a - 40 && p[0] < a + W + 40 ? 5 : 0, score = hit * 3 + self * 3 + (dx < 0 ? 1 : 0) + Math.abs(dx) / 200 + Math.abs(dy + .45); if (!best || score < best.score) best = { id, h: H, at: [dx, dy], score }; } this.nook = best; } [x, y] = fit(this.nook.at); }
    const left = p[0] < x, ty = y + (ph ? ph * .5 : ts * .6), end = small ? [K1(p[0], x + 10, x + W - 10), y > p[1] ? y - 8 : y + H + 6] : [left ? x - 9 : x + W + 9, ty]; { const G = g.createRadialGradient(x + W / 2, y + H * .62, 40, x + W / 2, y + H * .62, Math.max(W, H) * .82); G.addColorStop(0, 'rgba(4,8,13,.80)'); G.addColorStop(.55, 'rgba(4,8,13,.58)'); G.addColorStop(1, 'rgba(4,8,13,0)'); g.save(); g.globalAlpha = kk(.1, .4); g.fillStyle = G; g.fillRect(x - W, y - H, W * 3, H * 3); g.restore(); }
    const r0 = c || u ? 21 * this.z : 9, a0 = Math.atan2(end[1] - p[1], end[0] - p[0]), from = [p[0] + Math.cos(a0) * r0, p[1] + Math.sin(a0) * r0], e = ease(kk(.05, .4)); g.save(); g.strokeStyle = SIDE.draft.core; if (b) { g.lineWidth = 1.2; g.globalAlpha = kk(0, .3); g.beginPath(); g.arc(...p, 9, 0, TAU); g.stroke(); } g.globalAlpha = .5; g.lineWidth = 1; g.beginPath(); g.moveTo(...from); g.lineTo(mix(from[0], end[0], e), mix(from[1], end[1], e)); g.stroke(); g.restore();
    this.btn('', x - 12, y - 12, x + W + 12, y + H + 8, null, '', { card: true }); let cy = y; if (ph) { if (im) m.photo(im, x, cy, W, ph, kk(.2, .5), 0); else { g.save(); g.strokeStyle = 'rgba(214,232,236,.35)'; g.lineWidth = 1.5; g.strokeRect(x, cy, W, ph); g.restore(); } cy += ph + 14; }
    m.title(n.toUpperCase(), '', x, cy + ts * .92, ts, kk(.35, .45), h === 3 ? TXT.bar.fight : TXT.bar[side], W + 20); cy += ts + 22; const a = kk(.6, .4); if (state) { this.say(state, x + 2, cy + 9, 15, { c: dead ? TXT.dead : h === 1 ? SIDE.own.text : SIDE.foe.text, a, w: 600, sp: .4 }); cy += 24; }
    for (const [l, i] of lines) { this.say(l, x + 2, cy + 13, bs, { c: i ? '#aebfc2' : '#e0eaea', a }); cy += 22; }
    if (c) { const f = c.conf.filter(q => q.c === 'pip f').length; for (let i = 0; i < 10; i++) { g.save(); g.globalAlpha = a * (i < f ? 1 : .35); g.fillStyle = i < f ? SIDE.foe.core : '#c9d6d8'; g.fillRect(x + 2 + i * 7, cy + 7, 3, 10); g.restore(); } this.say(`уверенность ${f} из 10`, x + 82, cy + 17, 15, { c: '#aebfc2', a }); cy += 26; }
    cy += 8; let ax = x + 2; for (const q of acts) ax += this.word(q.k, q.t, ax, cy + 14, small ? 18 : 16.5, q.go, { a, c: q.k === 'hit' || q.k === 'raze' ? SIDE.foe.text : SIDE.own.text }) + 26;
  }

  // ——— приборы
  corner() {
    const v = this.v, x = this.inset, small = this.small, [, day, mon, hour] = /вс (\d+) ([^,]+), ([\d:]+)/.exec(v.dl) || [], sent = /\d+/.exec(v.sentN)[0], y = small ? 34 : 76, L = (n, q, yy) => { this.say(n, x, yy, small ? 12.5 : 14.5, { c: TXT.dim, sp: .6 }); this.say(q, x, yy + (small ? 20 : 24), small ? 19 : 23, { sp: .3 }); };
    L('ПРИКАЗЫ ДО', `${day} ${mon}, ${hour}`.toUpperCase(), y); if (small) { this.say(`отправлено ${sent} из ${UNITS.length}`, x, y + 38, 14.5, { c: TXT.dim }); return; } L('ОТПРАВЛЕНО', `${sent} ИЗ ${UNITS.length}`, y + 54);
    if (this.e.hover && this.read) { const q = this.read.textContent.split(': '); this.say('ПОД КУРСОРОМ', x, y + 108, 14.5, { c: TXT.dim, sp: .6 }); this.say(q[0], x, y + 129, 17); if (q[1]) this.say(q[1], x, y + 149, 16, { c: q[1] === 'наш' ? SIDE.own.text : SIDE.foe.text }); }
    const g = this.g; g.save(); g.translate(this.VW / 2, 62); g.scale(.56, .56); g.globalAlpha = .5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(4,20,16,.6)'; g.lineWidth = 13; g.stroke(EMBLEM.own); g.fillStyle = SIDE.tech.core; g.fill(EMBLEM.own); g.restore();
  }
  // галактика, планета, город: на всех трёх картах в одном месте
  levels() {
    if (LEVELS.off()) return; const small = this.small, size = small ? 14.5 : 16, gap = small ? 18 : 30, L = LEVELS.list.map(([k, t]) => [k, t.toUpperCase(), this.wide(t.toUpperCase(), size, 500, .9)]), y = small ? 108 : 122; let x = small ? this.inset : this.VW / 2 - (L.reduce((a, q) => a + q[2], 0) + gap * 2) / 2;
    for (const [k, t, w] of L) { const on = k === 'city', hot = !on && this.btn('level-' + k, x - gap / 2, y - size - 10, x + w + gap / 2, y + 16, () => this.leave(k), ''); this.say(t, x, y, size, { c: on || hot ? '#fff' : TXT.ink, a: on || hot ? 1 : .8, sp: .9 }); if (on) { this.g.fillStyle = '#fff'; this.g.fillRect(x, y + 7, w - 1, 2); } x += w + gap; }
  }
  // прилёт сверху и отлёт вверх: темнота и рябь ложатся на само движение
  arrive() {
    if (!LEVELS.from || !this.e.gl) return super.arrive(); const E = this.e, s = this.start(); E.fade = 1; E.cam = { x: s.x, z: s.z, d: 70, p: 86, y: 0 }; E.fly({ ...s, p: 47 }, 2700, LEVELS.slow); E.jolt(1); this.dim(1, 0, 700);
    document.documentElement.classList.remove('way');
  }
  dim(a, b, ms) { const E = this.e; return LEVELS.run(ms, t => { E.fade = a + (b - a) * t; E.need = true; }); }
  async leave(k) {
    const E = this.e; if (this.flown) return; if (LEVELS.calm() || !E.gl) return LEVELS.go(k); this.flown = true; this.setState({ pop: null, sheet: false, find: false, leg: false }); if (window.LIGHT && LIGHT.box && !LIGHT.box.hidden) LIGHT.flip();
    E.fly({ p: 86 }, 1450, LEVELS.out); E.flight.b.d = 70; setTimeout(() => E.jolt(1), 1000); await new Promise(ok => setTimeout(ok, 880)); await this.dim(0, 1, 560); LEVELS.go(k);
  }
  tools() {
    const v = this.v, small = this.small, st = small ? 42 : 46, right = this.VW - this.inset - (small ? 12 : 0); let y = small ? 42 : 78, x = right, n = 0; const col = v.sheet || v.find || v.leg;
    const wide = Full.on(), items = [...(Full.can ? [['full', wide ? ICON.small : ICON.full, wide ? 'Выйти из полного экрана' : 'На весь экран', () => Full.flip(this)]] : []), ['news', small ? ICON.news : '', 'Сводка', v.openSheet, v.sheet], ['find', ICON.find, 'Найти на карте', v.openFind, v.find], ['signs', ICON.signs, 'Условные знаки', v.openLeg, v.leg], ...(window.LIGHT ? [['light', ICON.light, 'Свет города', () => LIGHT.flip()]] : []), ['sky', v.isNight === 'true' ? ICON.sun : ICON.moon, v.skyL, v.sky]];
    for (const [k, d, tip, go, on] of items) {
      if (small && n++ === 5) { x = right; y += 46; }   // на телефоне больше пяти значков в ряд задевают срок хода
      if (!d) { const w = this.wide('СВОДКА', 18, 500, 1), hot = this.btn(k, x - w - 16, y - 24, x + 8, y + 22, go, ''); this.say('СВОДКА', x - w, y + 7, 18, { c: hot || on ? '#fff' : TXT.ink, sp: 1 }); if (on) { this.g.fillStyle = '#fff'; this.g.fillRect(x - w, y + 13, w - 1, 2); } if (v.unread) this.bead(x - w - 12, y + 1); x -= w + 54; continue; }
      const hot = this.btn(k, x - st / 2, y - 24, x + st / 2, y + 22, go, small ? '' : tip); this.sign(d, x, y, small ? 23 : 22, hot || on ? '#fff' : TXT.ink, hot || on ? 1 : .82); if (k === 'news' && v.unread) this.bead(x + 12, y - 11); if (on) { this.g.fillStyle = '#fff'; this.g.fillRect(x - 10, y + 18, 20, 2); } x -= st;
    }
  }
  bead(x, y) { const g = this.g; g.save(); g.fillStyle = TXT.halo; g.beginPath(); g.arc(x, y, 5.4, 0, TAU); g.fill(); g.fillStyle = SIDE.own.core; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); g.restore(); }
  // линейка приближений: от всего фронта до улиц
  ruler() {
    const v = this.v, g = this.g, x = this.inset, small = this.small, st = 34, y0 = small ? this.VH - 340 : this.VH - 252, bar = this.bar ? parseFloat(this.bar.style.width) / this.k : 0;
    v.scales.forEach((q, i) => { const on = q.on === 'true', y = y0 + i * st, hot = this.btn('scale' + i, x - 14, y - st / 2, x + (small ? 34 : 120), y + st / 2, q.go, ''), l = on ? 20 : hot ? 16 : 10; for (const [w, c, a] of [[4, TXT.halo, 1], [on ? 1.8 : 1.2, on || hot ? '#fff' : TXT.dim, 1]]) { g.save(); g.globalAlpha = a; g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); if (i < 3 && w < 4) for (let k = 1; k < 4; k++) { g.moveTo(x, y + k * st / 4); g.lineTo(x + 4, y + k * st / 4); } g.stroke(); g.restore(); } if (!small || on) this.say(q.t.toUpperCase(), x + l + 9, y + 5, 14.5, { c: on || hot ? '#fff' : TXT.dim, sp: .7, w: on ? 600 : 500 }); });
    if (small) return; const y = y0 + 4 * st + 8; if (bar) { g.save(); for (const [w, c] of [[4, TXT.halo], [1.2, TXT.ink]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y); g.lineTo(x + bar, y); g.lineTo(x + bar, y - 5); g.stroke(); } g.restore(); this.say(this.barT.textContent, x + bar + 10, y + 3, 15, { c: TXT.ink }); }
    let ax = x; ax += this.word('flip', lower(v.planT), ax, y + 36, 16, v.flip, { tip: v.planT === 'План' ? 'Показать карту строго сверху' : 'Вернуть объёмный вид' }) + 22; for (const [k, t, go, tip] of [['zout', '−', v.zout, 'Дальше'], ['zin', '+', v.zin, 'Ближе']]) { const hot = this.btn(k, ax - 12, y + 12, ax + 22, y + 48, go, tip); this.say(t, ax, y + 37, 22, { c: hot ? '#fff' : SIDE.own.text }); ax += 34; }
  }
  // единственная кнопка: ход или отправка приказа
  tile() {
    const v = this.v, g = this.g, small = this.small, tw = small ? 88 : 104, th = small ? 58 : 70, tx = this.VW - this.inset + (small ? 4 : 0) - tw, ty = this.VH - (small ? 24 : 66) - th, comp = v.comp, off = v.pub || comp && v.cant, live = comp && !v.cant || v.past, hot = this.btn('turn', tx - (small ? 0 : 64), ty - 26, tx + tw, ty + th, () => this.turnGo(), '') && !v.pub;
    g.save(); g.beginPath(); g.rect(tx, ty, tw, th); g.clip(); g.fillStyle = `rgba(${rgb(FRAME.button)},.86)`; g.fillRect(tx, ty, tw, th); g.strokeStyle = `rgba(${rgb(FRAME.stripe)},${off ? .22 : hot ? 1 : live ? .92 : .5})`; g.lineWidth = 9; const run = (live || v.pub) && !calm() ? (this.spin = true, this.t * 14 % 23) : 0; for (let q = -th - 46; q < tw + th; q += 23) { g.beginPath(); g.moveTo(tx + q + run, ty + th); g.lineTo(tx + q + th * .4 + run, ty); g.stroke(); }
    g.translate(tx + tw / 2, ty + th / 2); g.scale(th / 90, th / 90); if (v.past) g.scale(1, 1); g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[17, 'rgba(4,10,12,.85)'], [7, off ? '#7f9690' : '#eef8f5']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (const o of [-22, 0]) { g.moveTo(o + 4, -20); g.lineTo(o + 24, 0); g.lineTo(o + 4, 20); } g.stroke(); } g.restore();
    const T = 'Х' + v.view; this.say(T, small ? tx - 12 : tx - 16, ty + th - (small ? 4 : 5), small ? 28 : 34, { al: 'right', c: v.past ? TXT.warn : TXT.ink, a: .95 }); this.say(v.pub ? 'ход закрывается' : this.turnWord(), tx + tw, ty - 11, small ? 15 : 16.5, { al: 'right', c: off ? TXT.dim : hot || live ? '#fff' : TXT.ink });
    if (small && (v.cmd || v.sheet || v.find || v.leg)) return; const n = v.turns.length, st = small ? 18 : 20, x0 = tx + tw - (n - 1) * st - 2, y = ty - (small ? 42 : 44); v.turns.forEach((q, i) => { const x = x0 + i * st, on = q.n === v.view, h = this.btn('t' + q.n, x - st / 2, y - 26, x + st / 2, y + 12, q.go, on ? '' : 'Ход ' + q.n + (q.n === v.now ? ', идёт сейчас' : ': ' + lower(this.W.line[q.n] || ''))), l = on ? 14 : h ? 11 : 7; for (const [w, c] of [[4, TXT.halo], [on ? 2 : 1.5, on || h ? '#fff' : '#b9c8ca']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - l); g.stroke(); } if (on || h) this.say(String(q.n), x, y - l - 6, 14, { al: 'center', c: '#fff' }); });
  }

  // ——— центр внизу
  brief() { const R = this.W.rep[this.state.t], q = R && R.pub[0] || ''; return R && R.brief || q.split(/(?<=\.)\s/)[0]; }
  // одна строка: ответ игры, подсказка под курсором или новость
  line(y, w) { const s = this.state, small = this.small, t = s.say || this.tip || (this.v.cmd ? '' : this.brief()), size = small ? 16.5 : 18.5; if (!t) return 0; const L = this.wrap(t, w, size), a = s.say ? this.since(this.sayAt, 260) : 1; L.forEach((l, i) => this.say(l, small ? this.inset : this.mid, y - (L.length - 1 - i) * size * 1.3, size, { al: small ? 'left' : 'center', c: s.say ? '#fff' : '#e6f1f0', a })); return L.length * size * 1.3; }
  idle(d) {
    const v = this.v, small = this.small, st = small ? 36 : 54, y = this.VH - (small ? 50 : 92), x0 = small ? this.inset + 12 : this.mid - 2.5 * st; this.line(small ? this.VH - 152 : y - 44, small ? this.VW - 2 * this.inset : this.mid < this.VW / 2 ? 520 : 620);
    v.units.forEach((u, i) => { const x = small ? x0 + (i % 6) * st : x0 + i * st, hot = this.btn('u:' + u.id, x - st / 2, y - 28, x + st / 2, y + 34, u.go, `${u.n}: ${lower(u.st)}`) || this.is(u.id), c = hot ? '#fff' : SIDE.own.core; this.sign(u.ic, x, y, small ? 24 : 25, c, hot || !u.sent ? 1 : .6, 1.4); if (u.sent) this.sign(ICON.check, x, y + 23, 11, '#fff', 1, 2.4); else if (u.draft) { const g = this.g; g.save(); g.translate(x, y + 23); g.rotate(Math.PI / 4); g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.strokeRect(-2.6, -2.6, 5.2, 5.2); g.restore(); } });
  }
  // приказ: крупная фраза, подчёркнутое можно менять
  order(d) {
    const v = this.v, g = this.g, { VW, VH, small } = this, x0 = small ? this.inset : 316, w = small ? VW - 2 * this.inset : VW - x0 - 290, fs = small ? 21 : 27, lh = fs * 1.38; let y = VH - (small ? 112 : 76) + (1 - d) * 14; g.save(); g.globalAlpha = d;
    { let x = x0, rows = [[]]; for (const q of this.dockWords()) { const ww = this.wide(q.t, small ? 17 : 17, 500, .3); if (x + ww > x0 + w) { rows.push([]); x = x0; } rows[rows.length - 1].push([q, x]); x += ww + (small ? 20 : 26); } y -= (rows.length - 1) * 32; rows.forEach((r, i) => r.forEach(([q, X]) => this.word(q.k, q.t, X, y + i * 32, 17, q.go, { tip: q.tip }))); y -= small ? 36 : 40; }
    const put = (t, c = '#c3d1d3', size = 17) => { const L = this.wrap(t, w, size); L.reverse().forEach(l => { this.say(l, x0, y, size, { c }); y -= size * 1.32; }); y -= 8; };
    const words = (L, size) => { let x = x0, rows = [[]]; for (const q of L) { const ww = this.wide(q.t, size, 500, .3); if (x + ww > x0 + w) { rows.push([]); x = x0; } rows[rows.length - 1].push([q, x]); x += ww + (small ? 20 : 28); } y -= (rows.length - 1) * size * 1.75; rows.forEach((r, i) => r.forEach(([q, X]) => this.word(q.k, q.t, X, y + i * size * 1.75, size, q.go, { c: q.c || TXT.ink, on: q.on }))); y -= size * 1.85; };
    const big = (P) => { const T = []; P.forEach((p, i) => p.t.split(/(?<=\s)|(?=\s)/).forEach(t => t && T.push({ t, i, p }))); const rows = [[]]; let x = 0; for (const q of T) { q.w = this.wide(q.t, fs, 500, .2); if (x + q.w > w && q.t.trim()) { rows.push([]); x = 0; } if (!x && !q.t.trim()) continue; q.x = x0 + x; x += q.w; rows[rows.length - 1].push(q); } let yy = y - (rows.length - 1) * lh; y = yy - lh; for (const r of rows) { const run = {}; for (const q of r) if (q.p.chip) { const e = run[q.i] || (run[q.i] = { x: q.x, e: q.x, p: q.p }); if (q.t.trim()) e.e = q.x + q.w; } for (const i in run) { const e = run[i], k = 'part' + i, go = e.p.act, hot = this.btn(k, e.x - 5, yy - fs, e.e + 5, yy + fs * .5, go, ''), empty = /void/.test(e.p.cls); e.hot = hot; g.save(); if (empty) { g.setLineDash([6, 5]); } for (const [lw, c, dy] of [[4, TXT.halo, 0], [1.4, hot ? '#fff' : empty ? TXT.warn : SIDE.own.core, 0]]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(e.x, yy + 10 + dy); g.lineTo(e.e, yy + 10); g.stroke(); } g.restore(); } for (const q of r) { const e = run[q.i]; this.say(q.t, q.x, yy, fs, { c: e ? /void/.test(q.p.cls) ? TXT.warn : '#fff' : TXT.ink }); } yy += lh; } };
    if (v.comp) {
      if (v.writing) { this.penAt = { x: x0, y, w: Math.min(w, 760) }; g.save(); g.fillStyle = SIDE.own.core; g.globalAlpha *= .8; g.fillRect(x0, y + 9, Math.min(w, 760), 1.5); g.restore(); y -= small ? 38 : 42; } else if (v.note) put('Замысел: ' + v.note, '#e0eaea');
      if (v.showOpt) words(v.opts.map((q, i) => ({ k: 'opt' + i, t: q.t, go: q.go, on: q.on === 'true' })), small ? 18 : 19); else if (v.hint) put(v.hint); y -= 4; big(v.parts);
    }
    if (v.ask) { put(v.uw); words(v.verbs.map((q, i) => ({ k: 'verb' + i, t: q.b.toLowerCase(), go: q.go, c: '#fff' })), small ? 19 : 21); y -= 2; big([{ t: v.un + '. Что приказать?' }]); }
    if (v.done) { put(v.rev, SIDE.own.text); if (v.saidN) put(v.saidN); y -= 2; big([{ t: v.said }]); }
    g.restore(); this.dockTop = y; if (this.state.say || this.tip) this.line(Math.max(small ? 150 : 150, y - 4), small ? w : 720);
  }
  history(d) { const v = this.v, { VW, VH, small } = this, x = small ? this.inset : 316, w = small ? VW - 2 * this.inset : VW - x - 290; const A = this.wrap(`Так это видел Союз на ходу ${v.view}. Того, что узнали позже, здесь нет.`, w, 17), B = this.wrap(v.pastT || '', w, small ? 20 : 25); let y = VH - (small ? 112 : 76); A.reverse().forEach(l => { this.say(l, x, y, 17, { c: TXT.dim, a: d }); y -= 23; }); y -= 10; B.reverse().forEach(l => { this.say(l, x, y, small ? 20 : 25, { a: d, c: '#fff' }); y -= small ? 27 : 34; }); y -= 4; this.say(`ХОД ${v.view}`, x, y, 15, { c: TXT.warn, a: d, sp: 1, w: 600 }); if (this.tip) this.line(y - 30, 720); }
  waiting() { const { VW, VH } = this, g = this.g, t = 'Ведущий разбирает приказы', y = VH - (this.small ? 150 : 100); this.say(t, VW / 2, y, this.small ? 20 : 25, { al: 'center', c: '#fff' }); this.spin = true; g.save(); g.strokeStyle = SIDE.own.core; g.lineWidth = 1.4; g.setLineDash([14, 10]); g.lineDashOffset = -this.t * 60; g.beginPath(); g.moveTo(VW / 2 - 130, y + 20); g.lineTo(VW / 2 + 130, y + 20); g.stroke(); g.restore(); if (!calm()) this.e.need = true; }

  colShade() {
    const v = this.v, g = this.g, { VW, VH, small } = this; if (!v.sheet && !v.find && !v.leg) return; const x = VW - this.inset - 372; g.save(); g.globalAlpha = ease(this.since(this.colAt, 380));
    if (small) { g.fillStyle = 'rgba(4,7,12,.92)'; g.fillRect(6, 74, VW - 12, VH - 74 - 116); } else { const G = g.createLinearGradient(x - 150, 0, x + 10, 0); G.addColorStop(0, 'rgba(4,7,12,0)'); G.addColorStop(1, 'rgba(4,7,12,.84)'); g.fillStyle = G; g.fillRect(x - 150, 11, 160, VH - 22); g.fillStyle = 'rgba(4,7,12,.84)'; g.fillRect(x + 10, 11, VW - x - 21, VH - 22); }
    g.restore();
  }
  // ——— колонка справа: сводка, поиск, условные знаки
  column() {
    const v = this.v, g = this.g, { VW, VH, small } = this; this.colFlow = null; if (!v.sheet && !v.find && !v.leg) return; const w = small ? VW - 2 * this.inset - 8 : 372, x = VW - this.inset - w, top = small ? 92 : 134, bot = VH - (small ? 122 : 214), a = ease(this.since(this.colAt, 380)), ph = small ? 17 : 17;
    const edge = y => K1((bot + 4 - y) / 26) * K1((y - top + 8) / 22);
    const F = [], text = (t, o = {}) => { const s = o.size || ph, L = this.wrap(t, w - 6, s); F.push([L.length * s * 1.38 + (o.after ?? 10), y => L.forEach((l, i) => { const Y = y + s + i * s * 1.38; this.say(l, x, Y, s, { a: edge(Y), c: o.c || TXT.ink, w: o.w || 500, sp: o.sp ?? .2, halo: 0 }); }), true]); }, gap = n => F.push([n, () => {}]), act = (k, t, go, c) => F.push([34, y => this.word(k, t, x, y + 16, 16, go, { c })]), rule = () => F.push([22, y => { g.save(); g.globalAlpha *= .4; g.strokeStyle = SIDE.draft.core; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x + w - 6, y + 6); g.stroke(); g.restore(); }]);
    if (v.sheet) {
      text(v.rT.toUpperCase(), { size: 24, c: '#fff', sp: 1, after: 14 }); v.rPub.forEach(q => text(q.x));
      if (v.hasRes) { rule(); text('Ваши приказы', { size: 19, c: '#fff' }); v.rRes.forEach((q, i) => { const c = /ok/.test(q.cls) ? SIDE.tech.text : /half/.test(q.cls) ? TXT.warn : SIDE.foe.text; F.push([26, y => { this.say(q.n, x, y + 17, 18, { w: 600, halo: 0 }); this.say(lower(q.out), x + this.wide(q.n, 18, 600) + 12, y + 17, 16, { c, halo: 0 }); }]); text(q.x, { after: 4 }); act('res' + i, 'показать на карте', q.act); gap(6); }); }
      if (v.hasOwn) { rule(); text('Только для Союза Вереси', { size: 19, c: '#fff' }); let n = 0; v.rOwn.forEach(q => { text(q.x, { after: 4 }); if (q.has) act('own' + n++, lower(q.l), q.act); gap(6); }); } rule(); act('again', 'прототип: начать заново с хода 7', v.reset, TXT.dim);
    }
    if (v.find) { gap(52); v.found.forEach((q, i) => F.push([small ? 50 : 46, y => { const hot = this.btn('f' + i, x - 8, y, x + w, y + 44, q.go, ''); this.say(q.n, x, y + 18, 18, { c: hot ? '#fff' : TXT.ink, halo: 0 }); this.say(q.d, x, y + 37, 14.5, { c: TXT.dim, halo: 0 }); }])); if (v.nothing) text('Среди того, что знает Союз, такого нет.', { c: TXT.dim }); }
    if (v.leg) { text('Условные знаки'.toUpperCase(), { size: 22, c: '#fff', sp: 1, after: 14 }); this.signs().forEach(([d, t]) => { const L = this.wrap(t, w - 78, 16.5), h = Math.max(46, L.length * 22 + 14); F.push([h, y => { g.save(); d(x + 26, y + h / 2 - 2); g.restore(); L.forEach((l, i) => this.say(l, x + 70, y + h / 2 + 4 - (L.length - 1) * 11 + i * 22, 16.5, { halo: 0 })); }]); }); }
    const H = F.reduce((q, f) => q + f[0], 0), room = bot - top, max = Math.max(0, H - room); this.scroll = K1(this.scroll, 0, max); this.btn('', small ? 6 : x - 60, 74, VW - 8, bot + 6, null, '', { roll: max ? dy => { this.scroll = K1(this.scroll + dy / this.k, 0, max); this.dirty = true; this.e.need = true; } : null });
    g.save(); g.globalAlpha = a; g.beginPath(); g.rect(x - 30, top - 4, w + 40, room + 8); g.clip(); let y = top - this.scroll; const n0 = this.ui.length; for (const [h, f, own] of F) { if (y + h > top - 10 && y < bot + 10) { g.save(); if (!own) g.globalAlpha *= edge(y + Math.min(h, 40) * .6); f(y); g.restore(); } y += h; } for (let i = n0; i < this.ui.length; i++) { const r = this.ui[i].r; r[1] = Math.max(r[1], top - 8); r[3] = Math.min(r[3], bot + 6); } g.restore();
    if (max) { const l = room * room / H, q = top + (room - l) * this.scroll / max; g.fillStyle = 'rgba(219,232,232,.18)'; g.fillRect(x + w + 4, top, 2, room); g.fillStyle = 'rgba(219,232,232,.75)'; g.fillRect(x + w + 4, q, 2, l); }
    this.word('cx', 'закрыть', x, bot + (small ? 0 : 34), 16, v.sheet ? v.closeSheet : v.find ? v.openFind : v.openLeg); if (v.find) { this.seekAt = { x, y: top + 26, w }; g.fillStyle = SIDE.own.core; g.fillRect(x, top + 36, w, 1.5); }
  }
  signs() {
    const g = this.g, m = this.m, night = this.v.isNight === 'true', hex = (x, y, c) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; g.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); } g.closePath(); g.fillStyle = c; g.globalAlpha = .4; g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(238,248,250,.7)'; g.lineWidth = 1.2; g.stroke(); };
    return [[(x, y) => m.unit('own', [x, y], 26, 1), 'Наш отряд. Галочка у имени: приказ отправлен, пустой ромб: приказ ещё черновик'], [(x, y) => m.unit('foe', [x, y], 26, 1), 'Противник, виден сейчас'], [(x, y) => m.unit('foe', [x, y], 26, 1, { ghost: 1 }), 'Противника видели здесь раньше. Рядом номер хода'], [(x, y) => { m.spot([x - 14, y], '', 'own', 3.8); m.spot([x + 10, y], IC.stn || ICON.news, 'own', 9.5); }, 'Важное место: издалека ромб, вблизи значок. Красное у противника'],
      [(x, y) => this.trace([[x - 24, y + 7], [x, y - 7], [x + 24, y + 2]], 'own', { dash: LINE.route.dash }), 'Черновик: линия пунктиром, по стрелке бежит белый пунктир'], [(x, y) => this.trace([[x - 24, y + 7], [x, y - 7], [x + 24, y + 2]], 'own'), 'Приказ у ведущего: линия сплошная'], [(x, y) => m.arrow('own', [[x - 24, y + 9], [x, y - 2], [x + 24, y - 7]], 1, { w: 10 }), 'Атака'], [(x, y) => { const th = m.th; m.th = .56; m.front('own', [[x - 24, y + 6], [x, y - 5], [x + 24, y + 6]], 1, { dir: -1 }); m.th = th; }, 'Оборона или окоп. Зубцы смотрят на противника'],
      [(x, y) => { for (const [d, c] of [[-1.5, SIDE.foe.core], [1.5, SIDE.own.core]]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 24, y + d); g.lineTo(x + 24, y + d); g.stroke(); } }, 'Линия фронта, наша сторона голубая'], [(x, y) => hex(x, y, SIDE.foe.core), night ? 'Гекс в городе. Чей свет на улицах, тот его и держит' : 'Гекс в городе. Красный держит противник, полосы значат бой'], [(x, y) => { for (const [o, r, c] of [[-12, 9, .5], [0, 13, .7], [13, 10, .5]]) { g.fillStyle = `rgba(150,152,170,${c})`; g.beginPath(); g.arc(x + o, y + 3, r, 0, TAU); g.fill(); } }, night ? 'Темнота: здесь мы ничего не видим. Приглушённый свет: видели раньше' : 'Облака: здесь мы ничего не видим. Дымка: видели раньше']];
  }
  // настоящие поля ставятся туда, где для них оставлено место
  pens() { for (const [el, at, size] of [[this.pen, this.v.writing && this.penAt, this.small ? 18 : 20], [this.seek, this.v.find && this.seekAt, 20]]) { if (!el || !at) continue; const k = this.k, h = size * 1.5, p = this.e.unbend([at.x * k, at.y * k]), t = `translate(${p[0].toFixed(1)}px,${(p[1] - h * .78 * k).toFixed(1)}px)`; if (el.style.transform !== t) el.style.transform = t; el.style.width = at.w * k + 'px'; el.style.height = h * k + 'px'; el.style.fontSize = size * k + 'px'; } }
};
})();
