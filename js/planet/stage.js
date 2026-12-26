// Запуск планеты: загрузка, общий цикл, мышь и клавиши. Город открывается своей страницей.
const wait = s => new Promise(r => setTimeout(r, s * 1000));
let going = 0;
// В город: камера падает на Ульрихель. В галактику: шар уходит вдаль и гаснет точкой.
const FAR = .012;
async function leave(level) {
  if (going || Planet.editing) return; if (still) return LEVELS.go(level); going = 1; const L = Planet, d = 1.45; L.tool = null; L.pick(null); L.deep = true; L.spin = null;
  if (level === 'city') { L.to(PLACES.ulr.p, L.maxR() * 1.7, d, LEVELS.out, true); setTimeout(() => { L.pulse = 1; }, d * 700); } else L.to([L.cam.lon - 50, L.cam.lat * .3], L.VH * FAR, d, LEVELS.out);
  L.dusk(0, 1, .4, d - .42); await wait(d); for (let i = 0; i < 20 && L.dark < 1; i++) await wait(.05); LEVELS.go(level);
}
const descend = () => leave('city');
// прилетели с другой карты: продолжаем её движение
function arrive() {
  const L = Planet, c = L.cam, end = { ...c }, d = LEVELS.from === 'city' ? 2.1 : 2.6; L.deep = true;
  if (LEVELS.from === 'city') { Object.assign(c, { lon: PLACES.ulr.p[0], lat: PLACES.ulr.p[1], R: L.maxR() * 1.7 }); L.pulse = 1; } else Object.assign(c, { lon: end.lon - 70, lat: 0, R: L.VH * FAR });
  L.bound(); L.to([end.lon, end.lat], end.R, d, LEVELS.slow, LEVELS.from === 'city'); L.dusk(1, 0, .7);
}
// вернулись кнопкой «назад»: экран снова светлый, шар на месте
addEventListener('pageshow', e => { if (!e.persisted) return; if (!Planet.editing) Tone.open(); going = 0; const L = Planet; L.fly = L.dim = null; L.deep = false; L.dark = 0; L.cam.R = L.home(); L.bound(); L.moved = true; });

// Полный экран. Браузер разрешает его только в ответ на нажатие, а на iPhone не разрешает совсем, там значка нет
const Full = {
  can: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  async flip() { const d = document, e = d.documentElement; try { if (this.on()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else await (e.requestFullscreen || e.webkitRequestFullscreen).call(e); } catch (err) { Planet.tell('Браузер не разрешил полный экран. Открой карту отдельной страницей.'); } }
};
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { Planet.tip = ''; Planet.tipOn = false; Planet.moved = true; });

const Loop = { last: 0, since: 0, slow: .016,
  tick(ts) {
    const dt = Math.min(.1, (ts - this.last) / 1000 || 0), L = Planet; this.last = ts; this.since += dt; L.step(dt);
    const busy = L.busy(); if (!document.hidden && (busy || this.since > .032)) { const d = this.since; this.since = 0; L.moved = false; L.now += d; L.render(d); if (busy && !going) { this.slow = this.slow * .95 + dt * .05; if (this.slow > .034 && L.now > 4 && L.q > .65) { L.q *= .85; this.slow = .016; L.resize(); L.render(0); } } }
    if (!window.__hold) requestAnimationFrame(t => this.tick(t));
  } };
function wire() {
  const on = (n, f, o) => view.addEventListener(n, f, o); on('pointerdown', e => going || Planet.down(e)); on('pointermove', e => going || Planet.move(e)); on('pointerup', e => Planet.up(e)); on('pointercancel', e => Planet.up(e, true)); on('pointerleave', () => { if (!Planet.act) { Planet.over = Planet.mouse = null; Planet.tip = ''; Planet.tipOn = false; } }); on('touchend', e => e.cancelable && e.preventDefault(), { passive: false }); on('contextmenu', e => e.preventDefault());
  on('wheel', e => { e.preventDefault(); if (!going) Planet.wheel(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? .010 : .0016), -.6, .6)), Planet.lens(e.clientX, e.clientY)); }, { passive: false });
  const n = $('name'); n.addEventListener('input', () => { const id = Planet.sel?.id, B = World; if (B.unit(id)) B.edit(() => { B.unit(id).n = n.value; }, 'n' + id); }); n.addEventListener('blur', () => Planet.rename(false)); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); n.blur(); } });
  addEventListener('resize', () => { Planet.rename(false); const r = Planet.cam.R / Planet.home(); Planet.resize(); Planet.cam.R = r * Planet.home(); Planet.bound(); Planet.render(0); });
  addEventListener('keydown', e => {
    if (e.target === n || going) return; const L = Planet; if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); return e.shiftKey ? World.redo() : World.undo(); } if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { if (L.tool) L.tool = null; else L.pick(null); return; } if (e.key === 'Delete' || e.key === 'Backspace') return L.drop(); if (e.key === '+' || e.key === '=') return L.zoom(.7); if (e.key === '-') return L.zoom(1.43);
    if (e.code === 'KeyG' && !e.repeat ) { flatGrid = !flatGrid; L.moved = true; return L.tell(flatGrid ? 'Только плоская сетка.' : 'Сетка со сменой.'); }
    if (e.code === 'KeyF' && Full.can && !e.repeat) { e.preventDefault(); return Full.flip(); }
    if (e.target !== view && e.target !== document.body) return; if (e.code === 'Space') { e.preventDefault(); return L.endTurn(); } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); L.nudge(...d); }
  });
}
(async () => {
  await Files.load(); Planet.glass = new Glass(view); const lite = innerWidth <= 760 || Planet.glass.g.getParameter(Planet.glass.g.MAX_TEXTURE_SIZE) < 8192, raw = await bring(lite ? LIST.lite : LIST.planet, v => { $('bar').value = v; });
  await Promise.all(['500', '600'].map(w => document.fonts.load(w + ' 20px "Fira Sans Condensed"', 'ЫАa7')));
  Planet.cv = document.createElement('canvas'); Planet.x = Planet.cv.getContext('2d'); Planet.m = new Marks(Planet.x); Planet.pts = new Map(); Planet.resize(); await Planet.open(raw, lite); Planet.walk(); wire(); if (window.PlanetEdit) PlanetEdit.start(); else Tone.open(); $('load').classList.add('off'); Planet.pulse = still ? 0 : 1; if (LEVELS.from && !Planet.editing) arrive(); if (!Planet.editing) Planet.greet(); requestAnimationFrame(t => Loop.tick(t));
})().catch(e => { console.error(e); $('load').classList.remove('off'); $('loadText').textContent = String(e.message) === 'webgl2' ? 'Браузеру не хватает WebGL 2. Откройте страницу в свежем Chrome, Firefox или Safari' : 'Снимки не загрузились. Обновите страницу'; $('bar').remove(); });
