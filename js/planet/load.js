// Данные планеты: всё лежит в site/data и правится в редакторе. Те же файлы читает экран города.
const { Marks, EMBLEM, SIDE, TXT, FRAME, LINE, SIZE, FONT, glyph, rgb, tone, clamp, ease, swing } = MARKS, TAU = Math.PI * 2;
const ICON = {}, PLACES = {}, RULE = {}, TONE = {};
const Files = {
  all: null, shelves: ['materials', 'style', 'planet', 'rules'],
  async load() { this.use(Object.fromEntries(await Promise.all(this.shelves.map(async n => { const r = await fetch(`data/${n}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(n + ' ' + r.status); return [n, await r.json()]; })))); },
  use(f) {
    this.all = f; MARKS.use(f.style); const vec = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), { sky: { planet: s }, glass: { planet: g } } = f.style;
    for (const k in ICON) delete ICON[k]; for (const k in f.materials.icons) ICON[k] = f.materials.icons[k].path; Object.assign(RULE, f.rules.planet);
    for (const k in PLACES) delete PLACES[k]; for (const k in f.planet.places) { const q = f.planet.places[k]; PLACES[k] = { n: q.name, say: q.say, ic: q.icon, im: q.photo, ring: q.big ? 1 : 0, p: q.at }; }
    Object.assign(TONE, { lo: vec(s.low), mid: vec(s.mid), hi: vec(s.high), lamp: vec(s.lamp), air: vec(s.air), lamps: s.lamps, tint: s.tint, grid: vec(g.grid), glass: g });
  }
};
