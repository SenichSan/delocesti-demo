// Планета: владения, войска и правила вторжения. Места, армии, эскадры и числа правил лежат в data/planet.json и data/rules.json. Координаты в градусах: [долгота, широта].
const AREA = [71,43,121,44,95,48,24,42,64,10,39,14,103,95,88,144,11,20,39,55,48,46,35,49,45,44,43,55,115,102,120,46,97,29,44,84,49,50,62,17,75,8,95,12,82,93,62,66,36,91,65,167,20,5,12,48,70,68,54,45,22,41,65,23,64,40,56,46,73,109,50,27,31,115,40,59,72,66,57,18,41,34,25,79,83,69,95,2,29,37,99,84,43,14,138,58,60,46,90,60,62,101,24,43,104,51,53,77,82,101,59,79,42,92,197,175,212,48,134,109,55,183,13,94,88,98,58,16,15,104,173,114,97,112,94,82,45,89,169,88,41,104,65,99,69,44,29,1,113,21]; // доля каждой области в площади суши
const RAD = Math.PI / 180, KMD = 111;
const vec = ([a, b]) => { a *= RAD; b *= RAD; const c = Math.cos(b); return [c * Math.sin(a), Math.sin(b), c * Math.cos(a)]; }, geo = v => { const l = Math.hypot(...v) || 1; return [tidy(Math.atan2(v[0], v[2]) / RAD), tidy(Math.asin(clamp(v[1] / l, -1, 1)) / RAD)]; };
const arc = (a, b) => { const p = vec(a), q = vec(b); return Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)) / RAD; };
// точка на дуге от a к b, доля f может быть больше единицы
const along = (a, b, f) => { const p = vec(a), q = vec(b), w = arc(a, b) * RAD; if (w < 1e-5) return [...a]; const s = Math.sin(w), x = Math.sin((1 - f) * w) / s, y = Math.sin(f * w) / s; return geo(p.map((v, i) => v * x + q[i] * y)); };
// точка на расстоянии d градусов от p по направлению h
const away = (p, d, h) => { const v = vec(p), a = p[0] * RAD, b = p[1] * RAD, e = [Math.cos(a), 0, -Math.sin(a)], n = [-Math.sin(b) * Math.sin(a), Math.cos(b), -Math.sin(b) * Math.cos(a)], s = Math.sin(d * RAD), c = Math.cos(d * RAD); return geo(v.map((x, i) => x * c + (e[i] * Math.cos(h) + n[i] * Math.sin(h)) * s)); };
const wayKm = d => (Math.round(d * KMD / 50) * 50).toLocaleString('ru-RU') + ' км';

const army = (side, p, n, f, o = {}) => ({ id: nid(), side, p, o: p, n, f, wait: 0, from: null, ...o }), fleet = (p, n, load) => ({ id: nid(), p, o: p, n, load, used: 0 });

const World = Object.assign(Object.create(Board), {
  s: null, past: [], next: [], hooks: [], key: '', prov: null, wet: null, W: 1024, H: 512,
  start: () => World.sift(World.fresh()),
  cell([a, b]) { return clamp(Math.floor((.5 - b / 180) * this.H), 0, this.H - 1) * this.W + ((Math.floor((a / 360 + .5) * this.W) % this.W) + this.W) % this.W; },
  land(p) { return !this.wet[this.cell(p)]; }, area(p) { return this.prov[this.cell(p)]; },
  // ближайшая суша, чтобы начальная расстановка не стояла в воде
  shore(p) { for (let d = 0; d < 12; d += .6) for (let h = 0; h < TAU; h += .5) { const q = away(p, d, h); if (this.land(q)) return q; } return p; },
  // начало партии: всё из data/planet.json. Область держит тот, чья армия на ней стоит, вокруг плацдармов держит Карст
  fresh() {
    const { armies, fleets, landings, story } = Files.all.planet, S = p => this.shore(p), own = new Array(AREA.length).fill('0'), units = Object.entries(armies).map(([id, a]) => army(a.side, S(a.at), a.name, a.force, { id }));
    for (const { at, radius } of Object.values(landings)) for (let d = 0; d <= radius; d += 2) for (let h = 0; h < TAU; h += .4) { const q = away(at, d, h); if (this.land(q)) own[this.area(q)] = '1'; } for (const k in PLACES) if (k === 'ulr' || k === 'grim') own[this.area(PLACES[k].p)] = '0';
    for (const u of units) own[this.area(u.p)] = u.side === 'foe' ? '1' : '0'; return { v: 1, at: 0, t: story.turn, own: own.join(''), marks: [], units, fleets: Object.entries(fleets).map(([id, f]) => ({ ...fleet(f.at, f.name, f.load), id })) };
  },
  sift(s) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.units) || !Array.isArray(s.fleets) || !Array.isArray(s.marks)) return null; const ids = new Set(), id = v => { let k = /^[\w-]{1,24}$/.test(v) ? v : nid(); while (ids.has(k)) k = nid(); ids.add(k); return k; }, pt = p => [tidy(num(p?.[0], -720, 720, 0)), tidy(num(p?.[1], -89, 89, 0))];
    return { v: 1, at: num(s.at, 0, 9e15, 0), t: Math.round(num(s.t, 1, 999, 1)), own: typeof s.own === 'string' && s.own.length === AREA.length && /^[01]+$/.test(s.own) ? s.own : '0'.repeat(AREA.length),
      units: s.units.slice(0, 200).map(u => ({ id: id(u.id), side: sid(u.side), p: pt(u.p), o: Array.isArray(u.o) ? pt(u.o) : null, n: str(u.n, 24), f: Math.round(num(u.f, 0, 100, 100)), wait: u.wait ? 1 : 0, from: Array.isArray(u.from) ? pt(u.from) : null })),
      fleets: s.fleets.slice(0, 20).map(u => ({ id: id(u.id), p: pt(u.p), o: pt(u.o || u.p), n: str(u.n, 24), load: Math.round(num(u.load, 0, 9, 0)), used: u.used ? 1 : 0 })),
      marks: s.marks.slice(0, 200).map(q => ({ id: id(q.id), t: q.t === 'front' ? 'front' : 'arrow', side: sid(q.side), flip: q.flip ? 1 : 0, pts: (Array.isArray(q.pts) ? q.pts : []).slice(0, 24).map(pt) })).filter(q => q.pts.length > 1) };
  },
  unit(id) { return this.s.units.find(u => u.id === id); }, mark(id) { return this.s.marks.find(q => q.id === id); }, fleet(id) { return this.s.fleets.find(q => q.id === id); },
  holder(p) { return this.s.own[this.area(p)] === '1' ? 'foe' : 'own'; }, give(s, p, side) { const a = [...s.own]; a[this.area(p)] = side === 'foe' ? '1' : '0'; s.own = a.join(''); },
  share() { let f = 0, n = 0; AREA.forEach((a, i) => { n += a; if (this.s.own[i] === '1') f += a; }); return f / n; },
  near(u) { let d = 999, e = null; for (const q of this.s.units) if (q.side !== u.side) { const v = arc(q.p, u.p); if (v < d) { d = v; e = q; } } return e && { e, d }; },
  // противники ближе 600 километров сцепились
  clash() { const o = [], u = this.s.units; for (const a of u) if (a.side === 'own') for (const b of u) if (b.side === 'foe' && arc(a.p, b.p) < RULE.clash) o.push([a, b]); return o; },
  // исход решает ведущий. Проигравший отходит и теряет силы, победителю бой тоже стоит крови
  fight(a, b, side) { this.edit(s => { const w = side === 'own' ? a : b, l = side === 'own' ? b : a, W = s.units.find(u => u.id === w), L = s.units.find(u => u.id === l); if (!W || !L) return false; W.f = Math.max(5, W.f - RULE.win); L.f -= RULE.lose; if (L.f <= 0) { s.units = s.units.filter(u => u !== L); } else { const A = vec(L.p), B = vec(W.p), e = [Math.cos(L.p[0] * RAD), 0, -Math.sin(L.p[0] * RAD)], dx = A.reduce((n, v, i) => n + (v - B[i]) * e[i], 0), dy = L.p[1] - W.p[1], h = Math.atan2(dy * RAD, dx); let to = null; for (const d of [8, 10, 7, 13]) for (const t of [0, .4, -.4, .8, -.8, 1.3, -1.3]) if (!to) { const q = away(L.p, d, h + t); if (this.land(q) && !s.units.some(u => u !== L && arc(u.p, q) < (u.side === L.side ? 3 : 5.6))) to = q; } if (to) { L.p = to; L.o = to; L.from = null; } else s.units = s.units.filter(u => u !== L); } this.give(s, W.p, side); }); },
  land1(fid, p) { let u; this.edit(s => { const f = s.fleets.find(q => q.id === fid); if (!f || !f.load || f.used) return false; f.load--; f.used = 1; const has = new Set(s.units.map(u => u.n)); let i = 1; while (has.has(i + '-й корпус')) i++; u = army('foe', p.map(tidy), i + '-й корпус', RULE.landing, { wait: 1, from: [...f.p] }); s.units.push(u); }); return u; },
  // Конец хода: армии забирают области, через которые прошли, если рядом нет противника ближе
  turn() {
    let news = ''; this.edit(s => {
      const was = {}; for (const [k, q] of Object.entries(PLACES)) was[k] = this.holder(q.p); const a0 = this.share(), own = [...s.own], step = (a, b) => Array.from({ length: 13 }, (_, i) => along(a, b, i / 12));
      for (const u of s.units) { if (u.o && arc(u.o, u.p) < .05 && !u.wait) continue; const c = u.side === 'foe' ? '1' : '0', got = u.o ? step(u.o, u.p) : [u.p]; for (let h = 0; h < TAU; h += .7) got.push(away(u.p, 3.2, h)); for (const q of got) if (this.land(q) && !s.units.some(e => e.side !== u.side && arc(e.p, q) < arc(u.p, q) && arc(e.p, q) < 7)) own[this.area(q)] = c; }
      s.own = own.join(''); const cut = (a, b, c, d) => { const v = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return v(a, b, c) * v(a, b, d) < 0 && v(c, d, a) * v(c, d, b) < 0; };
      s.marks = s.marks.filter(q => q.t === 'front' && !s.units.some(u => u.side !== q.side && u.o && q.pts.slice(1).some((p, i) => cut(u.o, u.p, q.pts[i], p)))); for (const u of s.units) { u.o = [...u.p]; u.wait = 0; u.from = null; } for (const f of s.fleets) { f.o = [...f.p]; f.used = 0; } s.t++;
      const took = { own: [], foe: [] }; for (const [k, q] of Object.entries(PLACES)) { const h = this.holder(q.p); if (h !== was[k]) took[h].push(q.n); } const say = [`Ход ${s.t}.`]; for (const [h, n] of [['foe', 'Карст'], ['own', 'Союз']]) if (took[h].length) say.push(`${n} взял: ${took[h].slice(0, 3).join(', ')}.`);
      const c = this.clash(); if (c.length) say.push(c.length > 1 ? `Сражений: ${c.length}. Щёлкни крест, чтобы решить исход.` : `${c[0][0].n} и ${c[0][1].n} сошлись. Щёлкни крест, чтобы решить исход.`); if (say.length < 2) { const d = Math.round((this.share() - a0) * 100); say.push(d ? `Карст ${d > 0 ? 'забрал' : 'потерял'} ${Math.abs(d)} % планеты.` : 'Фронт стоит.'); } news = say.join(' ');
    }); return news;
  }
});
const Vault = Save(World, 'delocesti-planet-2', s => World.sift(s));
