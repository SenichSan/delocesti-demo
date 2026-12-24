// Данные игры. Лежат в site/data, по файлу на полку:
//   materials.json  материалы: значки, цвета и рисунки земли
//   style.json      стиль: цвета сторон, линии, знаки, день и ночь, стекло, надписи и рамка
//   kinds.json      виды отрядов и мест
//   world.json      мир, город: какие отряды и места где стоят
//   planet.json     мир, планета: места, армии, эскадры, плацдармы
//   rules.json      правила: дальность, обзор, приказы
// Игра и редактор читают одни и те же файлы. Отдельный отряд или место берёт всё от своего вида,
// а поле, записанное у него самого, это исключение.
const SHELVES = ['materials', 'style', 'kinds', 'world', 'planet', 'rules'];
const IC = {}, UNITS = [], FOE = {}, POI = {}, LAND = [], KIND = {}, LANDINGS = [], SIGHT = [];
const DATA = {
  // то, что лежит в файлах
  files: null,
  // рисунки земли, которые уже выбрали в редакторе, но ещё не сохранили: имя файла и его содержимое
  blobs: {},
  picture(i) { const f = this.files.materials.pictures[MATERIALS[i]].file; return this.blobs[f] || 'map/materials/' + f; },
  // цвета и числа земли одним списком: 'forest.tint' и так далее
  land() { const o = {}; for (const g of SETUP) for (const [k] of g.rows) o[g.id + '.' + k] = this.files.materials.land[g.id][k]; return o; },
  // районы города: имена и центры приходят вместе с картой города
  districts: [],
  async load(get) { this.files = Object.fromEntries(await Promise.all(SHELVES.map(async n => [n, await get('data/' + n + '.json')]))); this.use(); },

  // раскладывает файлы по спискам, которыми пользуется игра. Можно звать сколько угодно раз
  use() {
    const { materials, kinds, world, rules } = this.files, fill = (o, v) => { for (const k in o) delete o[k]; Object.assign(o, v); }, list = (a, v) => { a.length = 0; a.push(...v); };
    const map = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v, k)]));
    fill(IC, map(materials.icons, i => i.path));
    list(UNITS, Object.entries(world.units).map(([id, w]) => {
      const t = { ...kinds.units[w.kind], ...rules.units[w.kind], ...w };
      return { ...t, id, k: w.kind, n: w.name, s: w.short, g: w.gender, ic: t.icon, what: this.text(t.what, t), p: w.path, f: w.force, m: w.morale };
    }));
    fill(FOE, map(world.enemies, w => { const t = { ...kinds.units[w.kind], ...w }; return { ...t, k: w.kind, n: w.name, g: w.gender, ic: t.icon, t: w.at, r: w.reach }; }));
    list(SIGHT, Object.entries(world.enemies).flatMap(([id, w]) => w.seen.map(s => ({ id, ...s }))));
    fill(POI, map(world.places, w => { const t = { ...kinds.places[w.kind], ...w }; return { ...t, k: w.kind, n: t.name, ic: t.icon, own: w.side === 'own' ? 1 : 0, town: w.city ? 1 : 0, r: t.radius, rub: t.ruin }; }));
    list(LANDINGS, world.story.landings);
    fill(KIND, map(rules.orders, o => ({ b: o.name, v: [o.one, o.many], opt: o.options && [o.ask, o.options, o.first] })));
    this.names(); MARKS.use(this.files.style);
  },
  names() {
    const w = Object.values(this.files.world.labels).map(l => [l.text, l.x, l.z, l.type + (l.small ? ' sm' : '') + (l.foe ? ' foe' : ''), l.min, l.max, l.to, l.at]);
    LAND.length = 0; LAND.push(...w, ...this.districts);
  },
  // {range} в тексте заменяется числом из правил, чтобы оно не жило в двух местах
  text(t, v) { return (t || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m); },

  // файл полки в том виде, в каком он лежит на диске: одна запись на строке, чтобы было видно, что поменялось
  print(o) {
    const out = (o, d) => {
      if (o === null || typeof o !== 'object') return JSON.stringify(o); const A = Array.isArray(o), k = Object.keys(o); if (!k.length) return A ? '[]' : '{}';
      const deep = k.some(q => o[q] && typeof o[q] === 'object' && !Array.isArray(o[q])) || (A && k.some(q => typeof o[q] === 'string' && o[q].length > 30)); if (!deep || d > 3) return JSON.stringify(o);
      return (A ? '[' : '{') + '\n' + k.map(q => ' '.repeat(d) + (A ? '' : JSON.stringify(q) + ': ') + out(o[q], d + 1)).join(',\n') + '\n' + ' '.repeat(d - 1) + (A ? ']' : '}');
    };
    return out(o, 1) + '\n';
  },

  get line() { return this.files.style.lines; },
  get story() { return this.files.world.story; },
  get rules() { return this.files.rules; }
};
