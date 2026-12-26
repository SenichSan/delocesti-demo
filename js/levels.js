// Три уровня карты и переход между ними. Город и планета рисуют эти слова сами, на своём холсте; галактика и клавиатура берут их ссылками отсюда.
// Полёт: уходя, карта разгоняется и гаснет в движении, а следующая узнаёт из LEVELS.from, откуда пришли, и продолжает то же движение.
const LEVELS = {
  list: [['galaxy', 'Галактика', 'galaxy.html'], ['planet', 'Планета', 'planet.html'], ['city', 'Город', 'city.html']],
  KEY: 'delocesti-way', from: null,
  here: (/(\w+)\.html$/.exec(location.pathname) || [])[1],
  // в редакторе уровни не показываем: там город и планету переключают кнопки сверху
  off: () => window.top !== window || !!document.getElementById('globe'),
  calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  go(k) { try { sessionStorage.setItem(this.KEY, JSON.stringify({ from: this.here, to: k, at: Date.now() })); } catch (e) { /* без записи просто не будет прилёта */ } location.href = this.list.find(q => q[0] === k)[2]; },
  came() {
    let w = null; try { w = JSON.parse(sessionStorage.getItem(this.KEY)); sessionStorage.removeItem(this.KEY); } catch (e) { /* нет так нет */ }
    if (w && w.to === this.here && Date.now() - w.at < 20e3 && !this.calm()) { this.from = w.from; document.documentElement.classList.add('way'); }
  },
  // t от 0 до 1. Уход с разгоном, приход с торможением
  out: t => t * t * (.3 + .7 * t),
  slow: t => 1 - (1 - t) ** 3,
  // за время полёта f(доля) вызывается каждый кадр
  run(ms, f) { return new Promise(ok => { const s = performance.now(), go = n => { const t = Math.min(1, Math.max(0, (n - s) / ms)); f(t); t < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); }); },
  links() {
    const n = document.getElementById('levels'); if (!n || this.off()) return;
    n.append(...this.list.map(([k, t, u]) => { const on = k === n.dataset.here, a = Object.assign(document.createElement(on ? 'span' : 'a'), { textContent: t }); if (on) a.setAttribute('aria-current', 'page'); else { a.href = u; a.dataset.level = k; } return a; }));
  },
  // тяжёлые файлы соседней карты берём заранее, чтобы темнота между картами была короткой
  heavy: {
    galaxy: ['data/galaxy.json', 'js/galaxy/shaders.js', 'js/galaxy/stars.js', 'js/galaxy/galaxy.js'],
    planet: ['map/planet/surf.webp', 'map/planet/net.webp', 'map/planet/info.jpg', 'map/planet/prov.png'],
    city: ['map/city-day.webp', 'map/new-city.json', 'map/new-ground.webp', 'map/new-parks.webp', 'map/city-layers.png', 'map/city.json', 'map/world.json', 'map/terrain-height.png', 'map/terrain-color.webp', 'map/ground-cover.webp', 'map/ground-light.webp', 'map/city-ground.webp', 'js/kit.js', 'js/city.js', 'js/engine.js']
  },
  warm() { if (this.off() || innerWidth <= 760 || navigator.connection?.saveData) return; for (const k of this.here === 'planet' ? ['galaxy', 'city'] : ['planet']) for (const u of this.heavy[k]) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: u })); }
};
LEVELS.came(); addEventListener('DOMContentLoaded', () => LEVELS.links()); addEventListener('load', () => setTimeout(() => LEVELS.warm(), 5000));
