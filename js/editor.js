// Редактор: слева полки, в центре живая карта города или планета, справа свойства выбранного.
// Город рисует тот же экран, что и в игре (screen.js), планету показывает настоящая страница planet.html внутри рамки.
// Какие поля показать, решает edit-schema.js. Правки, отмену и сохранение ведёт edit-store.js.
const Editor = (() => {
  const NS = 'http://www.w3.org/2000/svg', $ = id => document.getElementById(id);
  const h = (tag, p = {}, ...kids) => { const e = document.createElement(tag); for (const k in p) if (p[k] != null) k in e && k !== 'list' && k !== 'form' ? (e[k] = p[k]) : e.setAttribute(k, p[k]); e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
  const pic = (d, cls = 'pic') => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d || ''); s.append(p); return s; };
  const B = (t, go, o = {}) => h('button', { type: 'button', className: 'b', textContent: t, onclick: go, ...o });
  const show = (v, st = .01) => (+v).toLocaleString('ru-RU', { maximumFractionDigits: st < .01 ? 3 : st < .1 ? 2 : 1 }), NUM = v => Array.isArray(v) && v.length === 2 && v.every(q => typeof q === 'number');
  const F = () => DATA.files, uid = (o, p) => { let i = 1; while (p + i in o) i++; return p + i; };

  // дерево: полка, раздел, предметы
  const SHELF = [
    ['Материалы', [['Земля', 'materials/land', () => F().materials.land, v => v.name], ['Значки', 'materials/icons', () => F().materials.icons, v => v.name, v => v.path]]],
    ['Стиль', [['Цвета сторон', 'style/sides', () => F().style.sides, v => v.name], ['Линии', 'style/lines', () => F().style.lines, v => v.name], ['Знаки', 'style/marks', () => F().style.marks, v => v.name], ['Небо и свет', 'style/sky', () => F().style.sky, v => v.name], ['Стекло', 'style/glass', () => F().style.glass, v => v.name], ['Надписи и рамка', 'style/screen', () => F().style.screen, v => v.name]]],
    ['Виды', [['Отряды', 'kinds/units', () => F().kinds.units, v => v.name, v => IC[v.icon]], ['Места', 'kinds/places', () => F().kinds.places, v => v.name, v => IC[v.icon]]]],
    ['Мир: Ульрихель', [['Отряды Союза', 'world/units', () => F().world.units, v => v.short, (v, id) => IC[(UNITS.find(u => u.id === id) || {}).ic], 'own'], ['Противник', 'world/enemies', () => F().world.enemies, v => v.name, (v, id) => IC[(FOE[id] || {}).ic], 'foe'], ['Важные места', 'world/places', () => F().world.places, (v, id) => (POI[id] || {}).n, (v, id) => IC[(POI[id] || {}).ic]], ['Надписи', 'world/labels', () => F().world.labels, v => v.text]]],
    ['Мир: планета', [['Места', 'planet/places', () => F().planet.places, v => v.name, v => IC[v.icon]], ['Армии', 'planet/armies', () => F().planet.armies, v => v.name], ['Эскадры', 'planet/fleets', () => F().planet.fleets, v => v.name], ['Плацдармы', 'planet/landings', () => F().planet.landings, v => v.name]]],
    ['Правила', [['Отряды', 'rules/units', () => F().rules.units, (v, id) => (F().kinds.units[id] || {}).name, (v, id) => IC[(F().kinds.units[id] || {}).icon]], ['Приказы', 'rules/orders', () => F().rules.orders, v => v.name], ['Общее', 'rules/common', () => ({ all: { name: 'Обзор, разведка, захват' } }), v => v.name], ['Планета', 'rules/planet', () => ({ all: { name: 'Марш, высадка, бой' } }), v => v.name]]]
  ];
  const GROUP = Object.fromEntries(SHELF.flatMap(([s, g]) => g.map(q => [q[1], { shelf: s, title: q[0], all: q[2], name: q[3], pic: q[4], side: q[5] }])));
  const split = id => { const p = id.split('/'); return [p.slice(0, 2).join('/'), p[2]]; };
  const title = id => { const [g, k] = split(id), G = GROUP[g], v = G && G.all()[k]; return v ? G.name(v, k) || k : k; };

  // где видно предмет: на планете, в городе или везде
  const home = id => /^(planet|rules\/planet)\/|^style\/(sky|glass|marks)\/planet$/.test(id) ? 'planet' : /^style\/(sides|screen)\/|^style\/lines\/(fort|strike)$|^style\/marks\/line$|^materials\/icons\//.test(id) ? null : 'city';

  const Ed = {
    app: null, P: null, view: 'city', sel: null, play: false, open: new Set(['world/units']), paints: [], shown: {},

    async start() {
      $('undo').onclick = () => this.step('undo'); $('redo').onclick = () => this.step('redo'); $('play').onclick = () => this.toPlay(!this.play); $('sky').onclick = () => this.app && this.app.sky(); $('find').oninput = () => this.tree(); $('diff').onclick = () => this.diffs(); $('save').onclick = () => this.save();
      for (const v of ['city', 'planet']) $('to-' + v).onclick = () => this.setView(v);
      addEventListener('keydown', e => { const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'range', ctrl = e.ctrlKey || e.metaKey; if (ctrl && e.code === 'KeyS') { e.preventDefault(); this.save(); } if (ctrl && e.code === 'KeyZ' && !typing) { e.preventDefault(); this.step(e.shiftKey ? 'redo' : 'undo'); } if (ctrl && e.code === 'KeyY' && !typing) { e.preventDefault(); this.step('redo'); } if (e.key === 'Escape' && !typing && !$('dlg').open) this.pick(null); });
      Store.onStatus = t => { $('state').textContent = t; }; Store.onChange = (full, paths) => this.refresh(full, paths);
      const load = Component.prototype.load, me = this; Component.prototype.load = async function () { me.app = this; this.bare = true; await load.call(this); if (this.state.ready) me.ready(); };
      this.tree(true); await View.start(Screen, $('root'), () => Promise.all([Screen.fonts(), Store.open()])); $('save').hidden = Store.mode !== 'site'; this.shown = Object.fromEntries(MATERIALS.map(n => [n, F().materials.pictures[n].file])); this.tree(); this.props(); this.count();
      const at = decodeURIComponent(location.hash.slice(1)); if (at.split('/').length === 3 && Store.get(at)) this.pick(at);   // ссылка сразу на предмет: editor.html#style/sky/planet
    },
    ready() { this.app.hook = id => this.click(id); this.drag(); this.focus(); if (this.sel) this.visit(); document.body.classList.add('ready'); },

    // ---- город или планета
    setView(v) {
      if (v === this.view) return; this.view = v; document.body.dataset.view = v; for (const k of ['city', 'planet']) $('to-' + k).setAttribute('aria-pressed', k === v); if (this.app && this.app.e) { this.app.e.paused = v !== 'city'; this.app.e.need = true; }
      if (this.play) this.toPlay(false); if (v === 'planet' && !this.P) { if (!$('globe').src) { $('globe').src = 'planet.html'; } return; } if (this.P) { this.P.pause(v !== 'planet'); if (v === 'planet') this.toPlanet(); }
    },
    planetReady(P) { this.P = P; this.toPlanet(); P.pause(this.view !== 'planet'); if (this.sel) this.visit(); document.body.classList.add('globe'); },
    toPlanet() { this.P.apply(F(), this.sel); },
    planetMoved(id, at) { if (this.sel !== id) this.pick(id, true); this.set(id + '/at', at); },

    // ---- карта
    click(id) { if (this.play) return false; if (this.moved) { this.moved = false; return true; } this.pick(id ? this.address(id) : null); return true; },
    address(id) { if (!id) return null; const w = F().world; if (w.units[id]) return 'world/units/' + id; if (w.enemies[id]) return 'world/enemies/' + id; if (w.places[id]) return 'world/places/' + id; const l = /^l(\d+)$/.exec(id), k = l && Object.keys(w.labels)[l[1]]; return k ? 'world/labels/' + k : null; },
    mark(id) { const [g, k] = split(id || '/'); return g === 'world/labels' ? 'l' + Object.keys(F().world.labels).indexOf(k) : g.startsWith('world/') ? k : null; },
    spot(id) { const [g, k] = split(id), w = Store.get(id); if (!w) return null; if (g === 'world/units') return w.path[w.path.length - 1]; if (g === 'world/enemies') { const s = w.seen[w.seen.length - 1]; return s ? [s.x, s.z] : w.at; } return [w.x, w.z]; },
    // отряд двигаем там, где он стоит сейчас; противника там, где его видят, и вместе с ним настоящее место, если сведения свежие
    place(id, x, z) {
      const [g] = split(id), w = Store.get(id); x = +clamp(x, .1, KM.W - .1).toFixed(2); z = +clamp(z, .1, KM.H - .1).toFixed(2);
      if (g === 'world/units') return [[`${id}/path/${w.path.length - 1}`, [x, z]]];
      if (g === 'world/enemies') { const i = w.seen.length - 1, s = w.seen[i]; if (!s) return [[id + '/at', [x, z]]]; const l = [[`${id}/seen/${i}/x`, x], [`${id}/seen/${i}/z`, z]]; if (dist([s.x, s.z], w.at) < .02) l.push([id + '/at', [x, z]]); return l; }
      return [[id + '/x', x], [id + '/z', z]];
    },
    drag() {
      const A = this.app, E = A.e, h0 = E.host; let d = null;
      h0.addEventListener('pointerdown', e => { if (this.play || e.button || e.target !== E.over) return; const p = E.xy(e), m = A.near(p), id = m && this.address(m.k); if (!id) return; e.stopPropagation(); const at = this.spot(id), g = at && E.gp(at[0], at[1]); if (!g) { this.pick(id, true); return; } d = { id, k: m.k, p, off: [g[0] - p[0], g[1] - p[1]], on: false, pid: e.pointerId }; }, true);
      const show = (d, x, z) => { if (POI[d.k]) { POI[d.k].x = x; POI[d.k].z = z; } else if (/^l\d+$/.test(d.k)) { LAND[d.k.slice(1)][1] = x; LAND[d.k.slice(1)][2] = z; } else A.carry = { id: d.k, at: [x, z] }; A.dirty = true; E.need = true; };
      addEventListener('pointermove', e => { if (!d || e.pointerId !== d.pid) return; const p = E.xy(e); if (!d.on && Math.hypot(p[0] - d.p[0], p[1] - d.p[1]) < 5) return; if (!d.on) { d.on = true; document.body.classList.add('drag'); } const g = E.pick(p[0] + d.off[0], p[1] + d.off[1]); if (!g) return; d.to = g; show(d, ...g); });
      const up = e => { if (!d || e.pointerId !== d.pid) return; const q = d; d = null; A.carry = null; document.body.classList.remove('drag'); if (!q.on) { this.pick(q.id, true); return; } if (q.to && e.type === 'pointerup') { if (this.sel !== q.id) this.pick(q.id, true); Store.set(this.place(q.id, ...q.to)); } else this.refresh(true); };
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
    },
    focus() {
      const A = this.app; if (!A || !A.e) return; const id = this.play ? null : this.mark(this.sel), s = !this.play && this.sample(); A.bare = !this.play && !/^style\/screen\//.test(this.sel || '');
      A.sample = s && s.shapes || null; A.focus = id || (s && s.focus ? UNITS[0] && UNITS[0].id : null); A.sync(); A.dirty = true; if (this.P) this.P.mark(this.sel);
    },
    sample() { if (!this.sel) return null; const [g, k] = split(this.sel), S = SCHEMA.samples; if (g === 'materials/land') { const [x, z, d, p, y] = S.land[k]; return { cam: { x, z, d, p, y } }; } return g === 'style/lines' ? S[k] : { 'style/marks': S.marks, 'style/sides': S.marks, 'style/sky': S[k] || S.sky, 'style/glass': S.glass }[g]; },
    visit() {
      if (!this.sel) return; const v = home(this.sel); if (v) this.setView(v); if (this.view === 'planet') { if (this.P) { this.P.mark(this.sel); /^style\//.test(this.sel) ? this.P.whole() : this.P.look(); } return; } const A = this.app, E = A && A.e; if (!E) return;
      const th = { day: 'day', night: 'night', light: 'night', war: 'night' }[split(this.sel)[1]]; if (split(this.sel)[0] === 'style/sky' && th && A.state.theme !== th) A.sky(); if (split(this.sel)[0] === 'materials/land' && A.state.theme !== 'day') A.sky(); const s = this.sample(); if (s) { E.fly({ ...s.cam, p: E.flat ? 90 : s.cam.p }, 900); return; }
      if (!this.mark(this.sel)) return; const p = this.spot(this.sel), g = E.gp(...p), c = E.cam; const [grp, k] = split(this.sel), far = grp === 'world/places' ? F().style.marks.place.from : grp === 'world/labels' ? Store.get(this.sel).max : 99, near = grp === 'world/labels' ? Store.get(this.sel).min : 0;
      if (c.d > far || c.d < near || !g || g[0] < 60 || g[1] < 80 || g[0] > E.w - 60 || g[1] > E.vh - 60) E.look(p[0], p[1], clamp(Math.min(c.d, 11), near + .5, Math.max(far - 1, near + .6)));
    },

    // ---- выбор и правка
    pick(id, stay) { if (id === this.sel) { if (id && !stay) this.visit(); return; } this.sel = id; if (id) { const g = split(id)[0]; this.open.add(g); } this.tree(); this.props(); this.focus(); if (!stay) this.visit(); document.body.classList.toggle('has', !!id); },
    set(p, v) { Store.set([[p, v]]); },
    step(k) { const s = Store[k](); if (!s) return; const id = s.list[0].p.split('/').slice(0, 3).join('/'); if (Store.get(id)) { if (GROUP[split(id)[0]] && id !== this.sel) this.pick(id); } else if (this.sel === id) this.pick(null); this.props(); },
    // paths: какие адреса поменялись. Цвета, линии и земля перерисовываются на месте, а если изменился мир или правила, партия собирается заново
    refresh(full, paths) {
      DATA.use(); if (this.sel && !this.exists(this.sel)) { this.sel = null; full = true; } if (full) this.props(); this.paints.forEach(f => f()); this.tree(); this.count();
      if (this.P && this.view === 'planet') this.toPlanet(); const A = this.app; if (!A || !A.e) return; const G = A.e.ground, V = DATA.land();
      for (const k in V) if (G.val[k] !== V[k]) G.set(k, V[k]); MATERIALS.forEach((n, i) => { const f = F().materials.pictures[n].file; if (this.shown[n] === f) return; this.shown[n] = f; A.pic(i).then(b => G.setPic(i, b)).catch(e => { console.error(e); Store.say('Рисунок не открылся'); }); });
      A.e.look0(); if (paths && paths.some(p => /^style\/sky\/(war\/depth|war\/outage|night\/frontDark)$/.test(p))) A.vk = A.e.ownK = null; A.dirty = true; A.e.need = true; if (paths && paths.every(p => /^(style|materials|planet)\//.test(p) || p.startsWith('rules/planet/'))) { if (!A.vk) A.sync(); A.forceUpdate(); return; }
      clearTimeout(this.lt); A.fresh(); A.wc && A.wc.clear(); A.forceUpdate(() => this.focus()); this.lt = setTimeout(() => { A.redata(); this.focus(); }, 320);
    },
    exists(id) { const [g, k] = split(id); return !!(GROUP[g] && GROUP[g].all()[k]); },
    count() { const n = Store.diff().length; $('save').disabled = !n || Store.busy; $('diff').textContent = n ? 'Правок: ' + n : 'Правок нет'; $('diff').disabled = !n; $('undo').disabled = !Store.past.length; $('redo').disabled = !Store.next.length; },
    toPlay(on) { this.play = on; $('play').textContent = on ? 'Вернуться к правке' : 'Проверить в игре'; $('play').setAttribute('aria-pressed', on); document.body.classList.toggle('play', on); if (this.view === 'planet' && this.P) { this.P.play(on); if (!on) this.toPlanet(); return; } const A = this.app; if (A && A.e) { if (!on) A.redata(); this.focus(); setTimeout(() => A.e.size(), 60); } },

    // ---- сохранить на сайт
    async save() {
      if (Store.mode !== 'site' || !Store.diff().length || Store.busy) return; if (!GitHub.key) { this.ask(); return; } $('save').disabled = true;
      const l = [...new Set(Store.diff().map(d => d.p.split('/').slice(0, 3).join('/')))].map(id => id.startsWith('materials/pictures/') ? 'рисунок земли' : GROUP[split(id)[0]] ? title(id) : 'правила'), text = 'Из редактора: ' + l.slice(0, 4).join(', ') + (l.length > 4 ? ` и ещё ${l.length - 4}` : '');
      try { await Store.publish(text); } catch (e) { if (e.key) { GitHub.forget(); this.ask(e.nice); } } this.count();
    },
    // ключ вводит сам автор. Ни в адрес, ни в файлы, ни в консоль он не попадает
    ask(why) {
      const d = $('dlg'), key = h('input', { type: 'password', id: 'key', className: 'in', autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_…' }), keep = h('input', { type: 'checkbox', id: 'keep' });
      const go = () => { const v = key.value.trim(); if (!v) { key.focus(); return; } GitHub.keep(v, keep.checked); key.value = ''; d.close(); this.save(); }; key.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
      d.replaceChildren(h('header', {}, h('h2', { textContent: 'Ключ для сохранения' }), B('Закрыть', () => d.close())), h('div', { className: 'ask' }, why && h('p', { className: 'why', role: 'alert', textContent: why }), h('p', { textContent: 'Сайт должен знать, что сохраняете вы. Для этого GitHub выдаёт ключ. Он действует 90 дней, потом его надо создать заново.' }),
        h('ol', {}, h('li', {}, h('a', { href: GitHub.link, target: '_blank', rel: 'noopener', textContent: 'Откройте страницу ключа на GitHub' }), ', имя и срок уже вписаны.'), h('li', { textContent: 'В Repository access выберите Only select repositories, затем delocesti и delocesti-demo.' }), h('li', { textContent: 'В Permissions у Contents должно стоять Read and write.' }), h('li', { textContent: 'Нажмите Generate token, скопируйте ключ и вставьте сюда.' })),
        h('label', { htmlFor: 'key', textContent: 'Ключ' }), key, h('label', { className: 'keep' }, keep, 'Запомнить в этом браузере'), h('p', { className: 'help', textContent: 'Ключ хранится только у вас в браузере и отправляется только на GitHub. Без галочки он забудется, когда закроете вкладку.' })), h('footer', {}, h('span'), B('Сохранить правки', go, { className: 'b main' }))); if (!d.open) d.showModal(); key.focus();
    },

    // ---- дерево
    tree(wait) {
      const box = $('tree'); if (wait || !F()) { box.textContent = 'Открываю файлы…'; return; } const q = $('find').value.trim().toLowerCase(), top = box.scrollTop, act = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null, ch = new Set(Store.base ? Store.diff().map(d => d.p.split('/').slice(0, 3).join('/')) : []);
      box.replaceChildren(...SHELF.map(([name, groups]) => { const inner = groups.map(([t, g, all, nm, ic, side]) => { const items = Object.entries(all()).map(([k, v]) => [g + '/' + k, String(nm(v, k) || k), ic && ic(v, k)]).filter(([, n]) => !q || n.toLowerCase().includes(q)); if (q && !items.length) return null; const on = q || this.open.has(g);
        return h('div', { className: 'grp' }, h('button', { type: 'button', className: 'gh', 'aria-expanded': on ? 'true' : 'false', onclick: () => { this.open.has(g) ? this.open.delete(g) : this.open.add(g); this.tree(); } }, pic('M9 6l6 6-6 6', 'pic arr'), h('span', { textContent: t }), h('span', { className: 'n', textContent: items.length })),
          on && h('div', { className: 'its' }, ...items.map(([id, n, p]) => h('button', { type: 'button', className: 'it' + (id === this.sel ? ' on' : ''), 'aria-current': id === this.sel ? 'true' : null, 'data-id': id, onclick: () => this.pick(id) }, p != null && pic(p, 'pic' + (side ? ' ' + side : '')), h('span', { textContent: n }), ch.has(id) && h('i', { className: 'dot', title: 'Изменено' }))), !q && this.adder(g))); }); return inner.some(Boolean) && h('section', {}, h('h2', { textContent: name }), ...inner); }).filter(Boolean));
      if (!box.children.length) box.textContent = 'Ничего не нашлось'; box.scrollTop = top; if (act) { const e = box.querySelector(`[data-id="${CSS.escape(act)}"]`); e && e.focus({ preventScroll: true }); }
    },
    adder(g) { const T = { 'materials/icons': ['Добавить значок', () => this.icon()], 'world/units': ['Добавить отряд', () => this.add(g)], 'world/enemies': ['Добавить противника', () => this.add(g)], 'world/places': ['Добавить место', () => this.add(g)], 'world/labels': ['Добавить надпись', () => this.add(g)], 'planet/places': ['Добавить место', () => this.add(g)], 'planet/armies': ['Добавить армию', () => this.add(g)], 'planet/fleets': ['Добавить эскадру', () => this.add(g)], 'planet/landings': ['Добавить плацдарм', () => this.add(g)] }[g]; return T && h('button', { type: 'button', className: 'it add', onclick: T[1] }, pic('M12 5v14M5 12h14'), h('span', { textContent: T[0] })); },
    add(g, from) {
      const c = this.app && this.app.e ? this.app.e.cam : { x: 8, z: 11.5 }, x = +c.x.toFixed(2), z = +c.z.toFixed(2), n = F().world.story.turn, W = F().world, all = Store.get(g), o = from && Store.copy(all[from]); let id, v;
      if (g.startsWith('planet/')) { const at = o ? [o.at[0] + 3, o.at[1] - 2] : this.P ? this.P.center() : [41, 6], n = { places: 'Новое место', armies: 'Новая армия', fleets: 'Новая эскадра', landings: 'Новый плацдарм' }[g.slice(7)]; id = uid(all, 'n'); v = o ? { ...o, name: o.name + ', копия', at } : { name: n, ...{ places: { say: 'Опишите место.', icon: 'dom', photo: 'city' }, armies: { side: 'own', force: 90 }, fleets: { load: 2 }, landings: { radius: 6 } }[g.slice(7)], at }; }
      if (g === 'world/units') { id = uid(all, 'u'); v = o ? { ...o, name: o.name + ', копия', path: o.path.map(p => [p[0] + .3, p[1] + .3]) } : { kind: Object.keys(F().kinds.units)[0], name: 'Новый отряд', short: 'Новый', gender: 0, path: Array(n).fill(0).map(() => [x, z]), force: Array(n).fill(100), morale: Array(n).fill(80) }; }
      if (g === 'world/enemies') { id = uid(all, 'k6'); const nm = 'К-' + id.slice(1); v = o ? { ...o, name: nm, acc: 'отряд ' + nm, found: undefined, at: [o.at[0] + .3, o.at[1] + .3], seen: o.seen.map(s => ({ ...s, x: s.x + .3, z: s.z + .3 })) } : { kind: Object.keys(F().kinds.units)[0], name: nm, what: 'пехота', acc: 'отряд ' + nm, gender: 0, at: [x, z], seen: [{ t: n, x, z, src: 'разведка', c: 8 }] }; }
      if (g === 'world/places') { id = uid(all, 'p'); if (o) v = { ...o, x: o.x + .3, z: o.z + .3, hold: undefined }; else { const k = uid(F().kinds.places, 'place'); v = { kind: k, x, z, side: 'own', city: inTown(x, z) }; Store.set([['kinds/places/' + k, { name: 'Новое место', icon: 'dom', what: 'Опишите место.', give: 'Что получает тот, кто держит.', dead: 'Здесь теперь руины.', at: 'у нового места', to: 'к новому месту', acc: 'новое место', lift: .03, radius: 0 }], [g + '/' + id, Store.copy(v)]]); this.pick(g + '/' + id); return; } }
      if (g === 'world/labels') { id = uid(all, 'n'); v = o ? { ...o, x: o.x + .3, z: o.z + .3 } : { text: 'Новая надпись', x, z, type: 'c2', min: 0, max: 24 }; }
      if (g.startsWith('kinds/')) { id = uid(all, g === 'kinds/units' ? 'kind' : 'place'); v = { ...o, name: o.name + ', копия' }; const l = [[g + '/' + id, Store.copy(v)]]; if (g === 'kinds/units') l.push(['rules/units/' + id, Store.copy(F().rules.units[from])]); Store.set(l); this.pick(g + '/' + id); return; }
      Store.set([[g + '/' + id, Store.copy(v)]]); this.pick(g + '/' + id);
    },
    users(id) { const [g, k] = split(id), W = F().world, K = F().kinds, o = []; if (g === 'kinds/units') for (const q of ['units', 'enemies']) for (const i in W[q]) if (W[q][i].kind === k) o.push(`world/${q}/${i}`); if (g === 'kinds/places') for (const i in W.places) if (W.places[i].kind === k) o.push('world/places/' + i); if (g === 'materials/icons') { for (const q of ['units', 'places']) for (const i in K[q]) if (K[q][i].icon === k) o.push(`kinds/${q}/${i}`); for (const q of ['units', 'enemies', 'places']) for (const i in W[q]) if (W[q][i].icon === k) o.push(`world/${q}/${i}`); for (const i in F().planet.places) if (F().planet.places[i].icon === k) o.push('planet/places/' + i); } return o; },
    remove(id) { const [g, k] = split(id), l = [[id, undefined]]; if (g === 'kinds/units') l.push(['rules/units/' + k, undefined]); Store.set(l); this.pick(null); },

    // ---- поля
    // тон, сочность и свет ползунками под образцом цвета
    tones(name, get, set) {
      let v = HSL.from(get()); const l = HSL.rows.map(([n, max, c], i) => { const r = h('input', { type: 'range', className: 'tone', min: 0, max, step: max / 720, 'aria-label': name + ', ' + n.toLowerCase() }); r.oninput = () => { v[i] = +r.value; set(HSL.hex(...v)); }; return { n, r, c }; });
      return [h('div', { className: 'tones' }, ...l.flatMap(({ n, r }) => [h('span', { className: 'un', textContent: n }), r])), () => { if (HSL.hex(...v) !== get().toLowerCase()) v = HSL.from(get(), v[0]); l.forEach(({ r, c }, i) => { r.value = v[i]; r.style.setProperty('--g', `linear-gradient(90deg,${Array.from({ length: 13 }, (_, q) => c(v, q / 12)).join()})`); }); }];
    },
    // p: где лежит значение. up: откуда оно берётся, пока у самого предмета его нет
    field([key, name, type, o = {}], p, up) {
      const id = 'f-' + p.replace(/\W/g, '-'), own = () => Store.get(p), val = () => { const v = own(); return v === undefined ? (up ? Store.get(up) : o.none) : v; }, set = v => this.set(p, v);
      const back = B('Вернуть', () => { this.set(p, up ? undefined : Store.copy(Store.get(p, Store.base))); }, { className: 'back' }), top = h('div', { className: 'ft' }, h('label', { htmlFor: id, textContent: name }), back), row = h('div', { className: 'f f-' + type }, top); let paint;
      const live = e => document.activeElement !== e;
      if (type === 'text' || type === 'area') { const e = h(type === 'area' ? 'textarea' : 'input', { id, className: 'in', rows: type === 'area' ? 3 : null }); e.oninput = () => set(e.value); paint = () => { if (live(e)) e.value = val() ?? ''; }; row.append(e); }
      if (type === 'num') { const r = h('input', { type: 'range', min: o.lo, max: o.hi, step: o.st, id }), n = h('input', { type: 'number', step: 'any', className: 'in nn', 'aria-label': name }); r.oninput = () => set(+r.value); n.oninput = () => { if (n.value !== '' && isFinite(+n.value)) set(Math.max(o.lo, +n.value)); }; n.onblur = () => paint(); paint = () => { const v = val() ?? 0; r.value = v; r.style.setProperty('--p', clamp((v - o.lo) / (o.hi - o.lo), 0, 1) * 100 + '%'); if (live(n)) n.value = +(+v).toFixed(3); }; row.append(h('div', { className: 'fn' }, r, n, h('span', { className: 'un', textContent: o.unit || '' }))); }
      if (type === 'bool') { const c = h('input', { type: 'checkbox', id }); c.onchange = () => set(c.checked); paint = () => { c.checked = !!val(); }; top.prepend(c); }
      if (type === 'sel') { const s = h('select', { id, className: 'in' }, ...o.list.map(([v, t], i) => h('option', { value: i, textContent: t }))); s.onchange = () => { const v = o.list[s.value][0]; set(v === '' ? undefined : v); }; paint = () => { const v = val() ?? ''; s.value = Math.max(0, o.list.findIndex(q => q[0] === v)); }; row.append(s); }
      if (type === 'color') { const c = h('input', { type: 'color', 'aria-label': name + ', свой цвет', id: id + '-c' }), hex = v => v && v[0] === '#' ? v : (F().style.sides[v] || {}).core || '#000000'; c.oninput = () => set(c.value); if (o.own) { const t = h('span', { className: 'un' }); c.id = id; paint = () => { c.value = hex(val()); t.textContent = c.value.toUpperCase(); }; row.append(h('div', { className: 'fc' }, c, t)); if (o.tone) { const [box, draw] = this.tones(name, () => hex(val()), set), old = paint; paint = () => { old(); draw(); }; row.append(box); } } else { const s = h('select', { id, className: 'in' }, ...Object.entries(SCHEMA.colors).map(([v, t]) => h('option', { value: v, textContent: t })), h('option', { value: '#', textContent: 'Свой цвет' })); s.onchange = () => set(s.value === '#' ? hex(val()) : s.value); paint = () => { const v = val(); s.value = v[0] === '#' ? '#' : v; c.value = hex(v); }; row.append(h('div', { className: 'fc' }, s, c)); } }
      if (type === 'dash') { const a = h('input', { type: 'number', min: 0, step: 1, className: 'in nn', id, 'aria-label': name + ', штрих' }), b = h('input', { type: 'number', min: 0, step: 1, className: 'in nn', 'aria-label': name + ', пробел' }), w = () => set([Math.max(0, +a.value || 0), Math.max(0, +b.value || 0)]); a.oninput = b.oninput = w; paint = () => { const v = val(); if (live(a)) a.value = v[0]; if (live(b)) b.value = v[1]; }; row.append(h('div', { className: 'fd' }, h('span', { className: 'un', textContent: 'штрих' }), a, h('span', { className: 'un', textContent: 'пробел' }), b)); }
      if (type === 'nums') { const c = h('input', { type: 'checkbox', id }), l = o.parts.map(([t, lo, hi, st], i) => { const e = h('input', { type: 'number', min: lo, max: hi, step: st, className: 'in nn', 'aria-label': name + ', ' + t }); e.oninput = () => { const v = Store.copy(val()); v[i] = Math.max(lo, +e.value || 0); set(v); }; return e; }), box = h('div', { className: 'fd' }, ...o.parts.flatMap(([t], i) => [h('span', { className: 'un', textContent: t }), l[i]])); c.onchange = () => set(c.checked ? o.empty : undefined); paint = () => { const v = val(); c.checked = !!v; box.hidden = !v; if (v) l.forEach((e, i) => { if (live(e)) e.value = v[i]; }); }; top.prepend(c); row.append(box); }
      if (type === 'icon') { const cur = h('span', { className: 'cur' }), box = h('div', { className: 'ics', hidden: true, role: 'group', 'aria-label': 'Значки' }), b = h('button', { type: 'button', id, className: 'in ib', 'aria-expanded': 'false', onclick: () => { box.hidden = !box.hidden; b.setAttribute('aria-expanded', !box.hidden); } }, cur, h('span', { className: 'un', textContent: 'Выбрать другой' })); paint = () => { const v = val(), all = F().materials.icons; cur.replaceChildren(pic((all[v] || {}).path), h('span', { textContent: (all[v] || { name: 'нет значка' }).name })); box.replaceChildren(...Object.entries(all).map(([k, i]) => h('button', { type: 'button', title: i.name, 'aria-label': i.name, 'aria-pressed': k === v ? 'true' : 'false', onclick: () => set(k) }, pic(i.path)))); }; row.append(b, box); }
      if (o.help) row.append(h('p', { className: 'help', textContent: o.help }));
      const tag = up && h('span', { className: 'tag' }); if (tag) top.insertBefore(tag, back);
      const all = () => { if (this.sel && !this.exists(this.sel)) return; paint(); const v = own(), ex = up && v !== undefined; if (up) { tag.textContent = ex ? 'своё' : 'от вида'; tag.classList.toggle('ex', ex); back.textContent = 'Как у вида'; back.hidden = !ex; } else { back.hidden = !Store.base || Store.same(v, Store.get(p, Store.base)) || Store.get(p.split('/').slice(0, 3).join('/'), Store.base) === undefined; } };
      this.paints.push(all); all(); return row;
    },
    sec(t, ...kids) { return h('section', {}, t && h('h3', { textContent: t }), ...kids); },
    link(id) { const [g, k] = split(id), G = GROUP[g], v = G.all()[k]; return h('button', { type: 'button', className: 'it', onclick: () => this.pick(id) }, G.pic && pic(G.pic(v, k), 'pic' + (G.side ? ' ' + G.side : '')), h('span', { textContent: title(id) }), h('span', { className: 'n', textContent: G.shelf })); },
    kindOf(id, list) { const [g] = split(id), s = h('select', { className: 'in', id: 'f-kind' }, ...Object.entries(list).map(([k, v]) => h('option', { value: k, textContent: v.name }))), kg = g === 'world/places' ? 'kinds/places/' : 'kinds/units/'; s.onchange = () => { this.set(id + '/kind', s.value); this.props(); }; const p = () => { const w = Store.get(id); if (w) s.value = w.kind; }; this.paints.push(p); p(); return h('div', { className: 'f' }, h('div', { className: 'ft' }, h('label', { htmlFor: 'f-kind', textContent: 'Вид' }), B('Открыть вид', () => this.pick(kg + Store.get(id).kind), { className: 'back' })), s); },
    where(id) { const mk = i => { const e = h('input', { type: 'number', step: .05, className: 'in nn', id: 'f-at' + i, 'aria-label': i ? 'с севера на юг, км' : 'с запада на восток, км' }); e.oninput = () => { if (e.value === '') return; const s = [...this.spot(id)]; s[i] = +e.value; Store.set(this.place(id, ...s)); }; this.paints.push(() => { if (document.activeElement !== e && Store.get(id)) e.value = +this.spot(id)[i].toFixed(2); }); e.value = +this.spot(id)[i].toFixed(2); return e; };
      return h('div', { className: 'f' }, h('div', { className: 'ft' }, h('label', { htmlFor: 'f-at0', textContent: 'Место на карте' }), B('Показать', () => { const p = this.spot(id); this.app.e.look(p[0], p[1], 7); }, { className: 'back' })), h('div', { className: 'fd' }, h('span', { className: 'un', textContent: 'на восток' }), mk(0), h('span', { className: 'un', textContent: 'на юг, км' }), mk(1)), h('p', { className: 'help', textContent: 'Или перетащите метку прямо на карте' })); },
    globe(id) { const mk = i => { const e = h('input', { type: 'number', step: .5, className: 'in nn', id: 'f-gl' + i, 'aria-label': i ? 'широта' : 'долгота' }); e.oninput = () => { if (e.value === '') return; const s = [...Store.get(id).at]; s[i] = clamp(+e.value, i ? -88 : -180, i ? 88 : 180); this.set(id + '/at', s); }; const p = () => { const w = Store.get(id); if (w && document.activeElement !== e) e.value = w.at[i]; }; this.paints.push(p); p(); return e; };
      return h('div', { className: 'f' }, h('div', { className: 'ft' }, h('label', { htmlFor: 'f-gl0', textContent: 'Место на планете' }), B('Показать', () => { this.setView('planet'); if (this.P) { this.P.mark(id); this.P.look(); } }, { className: 'back' })), h('div', { className: 'fd' }, h('span', { className: 'un', textContent: 'долгота' }), mk(0), h('span', { className: 'un', textContent: 'широта' }), mk(1)), h('p', { className: 'help', textContent: 'Или перетащите знак прямо на планете' })); },
    // рисунок земли: любая фотография становится плиткой без шва
    picture(i) {
      const n = MATERIALS[i], p = `materials/pictures/${n}/file`, im = h('img', { className: 'tile', alt: 'Рисунок земли' }), paint = () => { const u = DATA.picture(i); if (im.getAttribute('src') !== u) im.src = u; }; this.paints.push(paint); paint();
      const file = h('input', { type: 'file', accept: 'image/*', hidden: true }); file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { const c = seamless(await createImageBitmap(f)), d = c.toDataURL('image/webp', .86), name = `${n}-${Date.now().toString(36)}.${d.startsWith('data:image/webp') ? 'webp' : 'png'}`; DATA.blobs[name] = d; this.set(p, name); } catch (e) { console.warn(e); Store.say('Этот файл не открылся. Подойдут JPG, PNG и WebP'); } };
      return h('div', { className: 'f' }, h('div', { className: 'ft' }, h('label', { textContent: 'Рисунок' })), im, h('div', { className: 'tail tight' }, B('Заменить картинкой', () => file.click()), B('Вернуть', () => this.set(p, Store.get(p, Store.base)))), file, h('p', { className: 'help', textContent: 'Подойдёт любая фотография сверху: края склеятся сами.' }));
    },
    tail(id, copy = true) { const [g, k] = split(id), use = this.users(id); return h('div', { className: 'tail' }, copy && B('Сделать копию', () => this.add(g, k)), B('Удалить', () => this.remove(id), { disabled: use.length > 0 || id === 'planet/places/ulr', className: 'b del' }), use.length > 0 && h('p', { className: 'help', textContent: 'Удалить нельзя, пока этим пользуются. Сначала поменяйте вид или значок у тех, кто ниже.' })); },
    used(id) { const u = this.users(id); return this.sec(u.length ? 'Кто это использует' : 'Пока никто не использует', h('div', { className: 'its' }, ...u.map(q => this.link(q)))); },

    props() {
      const box = $('props'), id = this.sel; this.paints = []; if (!F()) return;
      if (!id) { box.replaceChildren(h('div', { className: 'hint' }, h('h2', { textContent: 'Выберите, что менять' }), h('p', { textContent: 'Щёлкните по знаку или надписи на карте. Земля, линии, свет, стекло, виды и правила открываются слева.' }), h('p', { textContent: 'Знаки на карте и на планете можно перетаскивать. Любую правку отменяет Ctrl+Z.' }), Store.mode === 'site' && h('p', { textContent: 'Правки сначала лежат черновиком в этом браузере. Кнопка «Сохранить» кладёт их в проект и на сайт.' }))); return; }
      const [g, k] = split(id), G = GROUP[g], S = SCHEMA, f = (list, at = id, up) => list.map(q => this.field(q, at + '/' + q[0], up && up + '/' + q[0])), w = Store.get(id), body = [];
      const nm = h('h2'), paint = () => { if (this.exists(id)) nm.textContent = title(id); }; paint(); this.paints.push(paint);
      if (g === 'style/lines') { body.push(this.sec(null, ...f(S.lines[k]))); if (S.lines[k].some(q => q[3] && q[3].night)) body.unshift(h('p', { className: 'help', textContent: 'Ночные настройки видно ночью. Переключатель с луной вверху.' })); }
      if (/^style\/(marks|sky|glass|screen)$/.test(g)) body.push(this.sec(null, ...f(S[g.slice(6)][k])));
      if (g === 'style/sides') body.push(this.sec(null, ...f(S.sides)));
      if (g === 'materials/land') { const G = SETUP.find(q => q.id === k); body.push(G.mat != null && this.sec(null, this.picture(G.mat)), this.sec(null, ...f(S.land[k])), this.sec('Вся земля сразу', h('div', { className: 'tail tight' }, ...[['Исходный вид', null], ...S.looks].map(([t, v]) => B(t, () => { const base = Store.base.materials.land; Store.set(Object.keys(DATA.land()).map(q => { const [a, b] = q.split('.'); return [`materials/land/${a}/${b}`, v && v[q] !== undefined ? v[q] : base[a][b]]; })); }))), h('p', { className: 'help', textContent: 'Меняет цвета всей земли. Отмена вернёт одним шагом.' }))); }
      if (g.startsWith('planet/')) body.push(this.sec(null, ...f(S.planet[g.slice(7)]), this.globe(id)), this.tail(id));
      if (g === 'rules/planet') body.push(this.sec(null, ...S.planet.rules.map(q => this.field(q, 'rules/planet/' + q[0]))));
      if (g === 'materials/icons') {
        const big = pic(w.path, 'big'), demo = h('div', { className: 'demo' }), code = this.field(['path', 'Рисунок линиями, поле 24 на 24', 'area'], id + '/path'); const p = () => { const v = Store.get(id); if (!v) return; big.firstChild.setAttribute('d', v.path); demo.replaceChildren(...[['own', 'Наше'], ['foe', 'Карст'], ['draft', 'Выбрано']].map(([c, t]) => { const e = pic(v.path, 'pic'); e.style.color = F().style.sides[c].sign; return h('span', { title: t }, e); })); }; p(); this.paints.push(p);
        body.push(h('div', { className: 'sheet24' }, big), demo, this.sec(null, ...f(S.icon), h('div', { className: 'f' }, B('Заменить своим SVG', () => this.icon(id)), h('p', { className: 'help', textContent: 'Подойдёт простой SVG из линий и фигур. Заливку игра не рисует, только контур.' })), h('details', {}, h('summary', { textContent: 'Рисунок в виде кода' }), code)), this.used(id), this.tail(id));
      }
      if (g === 'kinds/units') body.push(this.sec('Вид', ...f(S.unitKind)), this.sec('Правила этого вида', ...f(S.unitRules, 'rules/units/' + k)), this.used(id), this.tail(id));
      if (g === 'kinds/places') body.push(this.sec('Вид', ...f(S.placeKind)), this.used(id), this.tail(id));
      if (g === 'world/units') { const n = w.force.length - 1, K = 'kinds/units/' + w.kind, R = 'rules/units/' + w.kind; body.push(this.sec(null, ...f(S.unit), this.kindOf(id, F().kinds.units), this.where(id), this.field([0, 'Сила', 'num', { lo: 0, hi: 100, st: 1 }], `${id}/force/${n}`), this.field([0, 'Дух', 'num', { lo: 0, hi: 100, st: 1 }], `${id}/morale/${n}`)), this.sec('Общее с видом', h('p', { className: 'help', textContent: 'Берётся от вида. Измените здесь, и это станет исключением только для этого отряда.' }), ...f(S.unitKind.slice(1), id, K), ...f(S.unitRules, id, R)), this.tail(id)); }
      if (g === 'world/enemies') { const n = w.seen.length - 1; body.push(this.sec(null, ...f(S.enemy), this.kindOf(id, F().kinds.units), this.where(id), ...f([S.unitKind[1]], id, 'kinds/units/' + w.kind)), n >= 0 && this.sec('Последнее донесение, ход ' + w.seen[n].t, ...f(S.seen, `${id}/seen/${n}`)), this.tail(id)); }
      if (g === 'world/places') { body.push(this.sec(null, this.kindOf(id, F().kinds.places), ...f(S.place), this.where(id), w.city && h('p', { className: 'help', textContent: 'Переедет только метка. Само здание пока часть города, отдельным предметом оно станет, когда дойдём до города.' })), this.sec('Гаснут без этого места', this.many(id + '/dark', TOWN.ds.map(d => d[0]))), this.sec('Общее с видом', h('p', { className: 'help', textContent: 'Берётся от вида. Измените здесь, и это станет исключением только для этого места.' }), ...f(S.placeKind, id, 'kinds/places/' + w.kind)), this.tail(id)); }
      if (g === 'world/labels') body.push(this.sec(null, ...f(S.label), this.where(id)), this.tail(id));
      if (g === 'rules/units') body.push(this.sec(null, ...f(S.unitRules)), h('div', { className: 'tail' }, B('Открыть вид', () => this.pick('kinds/units/' + k))));
      if (g === 'rules/orders') { body.push(this.sec(null, ...f(S.order)), w.options && this.sec('Варианты приказа', ...f(S.orderAsk), ...w.options.map((_, i) => this.field([i, 'Вариант ' + (i + 1), 'text'], `${id}/options/${i}`)), this.field([0, 'Сначала выбран', 'sel', { list: w.options.map((t, i) => [i, 'вариант ' + (i + 1)]) }], id + '/first'))); }
      if (g === 'rules/common') body.push(this.sec(null, ...S.common.map(q => this.field(q, 'rules/' + q[0]))));
      box.replaceChildren(h('header', {}, h('p', { className: 'adr', textContent: `${G.shelf}, раздел «${G.title}»` }), nm, h('code', { textContent: g.startsWith('rules/') && k === 'all' ? g : id })), ...body.filter(Boolean)); box.scrollTop = 0;
    },
    many(p, names) { const box = h('details', { className: 'many' }, h('summary')), p0 = () => { const v = Store.get(p) || []; box.firstChild.textContent = v.length ? v.join(', ') : 'Ничего не гаснет'; box.querySelectorAll('input').forEach(c => { c.checked = v.includes(c.value); }); }; box.append(...names.map(n => h('label', {}, h('input', { type: 'checkbox', value: n, onchange: e => { const v = new Set(Store.get(p) || []); e.target.checked ? v.add(n) : v.delete(n); this.set(p, v.size ? [...v] : undefined); } }), n))); this.paints.push(p0); p0(); return box; },

    // ---- список правок
    diffs() {
      const d = $('dlg'), list = Store.diff(), name = p => { const a = p.split('/'), id = a.slice(0, 3).join('/'), G = GROUP[a.slice(0, 2).join('/')]; if (a[0] === 'materials' && a[1] === 'pictures') return 'Рисунок земли: ' + (SETUP.find(q => MATERIALS[q.mat] === a[2]) || {}).name; if (p.startsWith('rules/planet/')) return 'Правила планеты: ' + (SCHEMA.planet.rules.find(q => q[0] === a[2]) || [0, a[2]])[1].toLowerCase(); if (!G) return 'Правила: ' + ((SCHEMA.common.find(q => p.startsWith('rules/' + q[0])) || [0, p])[1]); const all = [...SCHEMA.unitRules, ...SCHEMA.placeKind, ...SCHEMA.unitKind, ...SCHEMA.unit, ...SCHEMA.enemy, ...SCHEMA.place, ...SCHEMA.label, ...SCHEMA.order], own = a[0] === 'style' ? a[1] === 'sides' ? SCHEMA.sides : SCHEMA[a[1]][a[2]] || all : a[0] === 'materials' && a[1] === 'land' ? SCHEMA.land[a[2]] : a[0] === 'planet' ? SCHEMA.planet[a[1]] : all, x = { path: a[0] === 'materials' ? 'Рисунок' : 'Место', x: 'Место', z: 'Место', at: a[1] === 'enemies' ? 'Место' : 'Где', seen: 'Донесение', force: 'Сила', morale: 'Дух', kind: 'Вид', dark: 'Гаснут районы', options: 'Варианты' }; const t = Store.get(id) ? title(id) : (Store.get(id, Store.base) || {}).name || (Store.get(id, Store.base) || {}).text || a[2]; return `${G.title}: ${t}` + (a[3] ? ', ' + (x[a[3]] || (own.find(q => q[0] === a[3]) || [0, a[3]])[1]).toLowerCase() : ''); };
      const v = q => { if (q === undefined) return 'нет'; if (typeof q === 'number') return show(q, .001); if (typeof q === 'boolean') return q ? 'да' : 'нет'; if (typeof q === 'string') return q.length > 60 ? q.slice(0, 57) + '…' : SCHEMA.colors[q] || q; if (NUM(q)) return q.map(n => show(n)).join('; '); if (Array.isArray(q) && Array.isArray(q[0]) && q[0].length === 2) return q[q.length - 1].map(n => show(n)).join('; '); return Array.isArray(q) && JSON.stringify(q).length < 60 ? JSON.stringify(q).replace(/"/g, '') : 'запись'; };
      d.replaceChildren(h('header', {}, h('h2', { textContent: 'Правки: ' + list.length }), B('Закрыть', () => d.close())), h('ul', {}, ...list.map(q => h('li', {}, h('div', {}, h('b', { textContent: name(q.p) }), h('span', { textContent: q.was === undefined ? (q.p.split('/').length > 3 ? 'своё значение: ' + v(q.now) : 'добавлено') : q.now === undefined ? 'удалено' : `${v(q.was)} → ${v(q.now)}` })), B('Вернуть', () => { this.set(q.p, Store.copy(q.was)); this.props(); Store.diff().length ? this.diffs() : d.close(); })))), h('footer', {}, B('Скачать файлом', () => Store.download()), Store.mode === 'site' && GitHub.key && B('Забыть ключ', () => { GitHub.forget(); d.close(); Store.say('Ключ забыт'); }), B('Вернуть всё как было', () => { Store.set(Store.diff().reverse().map(q => [q.p, Store.copy(q.was)])); this.props(); d.close(); }, { className: 'b del' }))); if (!d.open) d.showModal();
    },

    // ---- свой значок из SVG
    icon(id) { const i = h('input', { type: 'file', accept: '.svg,image/svg+xml' }); i.onchange = async () => { const f = i.files[0]; if (!f) return; try { const path = Svg.read(await f.text()); if (id) { this.set(id + '/path', path); return; } const k = uid(F().materials.icons, 'icon'); Store.set([['materials/icons/' + k, { name: f.name.replace(/\.svg$/i, '').slice(0, 40), path }]]); this.pick('materials/icons/' + k); } catch (e) { console.warn(e); Store.say(e.nice || 'Этот файл не открылся. Нужен простой SVG'); } }; i.click(); }
  };

  // середина фотографии остаётся, края тают в другую половину, поэтому плитка повторяется без шва
  const seamless = (img, S = 1024) => {
    const c = h('canvas', { width: S, height: S }), x = c.getContext('2d', { willReadFrequently: true }), m = Math.min(img.width, img.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
    const I = x.getImageData(0, 0, S, S), s = I.data, w = new Float32Array(S), H = S / 2; for (let i = 0; i < S; i++) { const t = Math.min(1, Math.max(0, (Math.abs(i - H + .5) / H - .62) / .38)); w[i] = t * t * (3 - 2 * t); }
    const a = Float32Array.from(s); for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) if (w[i]) { const p = (y * S + i) * 4, q = (y * S + (i + H) % S) * 4; for (let k = 0; k < 3; k++) a[p + k] = s[p + k] * (1 - w[i]) + s[q + k] * w[i]; }
    for (let y = 0; y < S; y++) { const r = (y + H) % S; for (let i = 0; i < S; i++) { const p = (y * S + i) * 4, q = (r * S + i) * 4; for (let k = 0; k < 3; k++) s[p + k] = a[p + k] * (1 - w[y]) + a[q + k] * w[y]; s[p + 3] = 255; } } x.putImageData(I, 0, 0); return c;
  };

  // SVG превращается в одну линию на поле 24 на 24
  const Svg = {
    read(text) {
      const fail = t => Object.assign(new Error(t), { nice: t }), doc = new DOMParser().parseFromString(text, 'image/svg+xml'), s = doc.documentElement; if (s.localName !== 'svg') throw fail('Это не SVG');
      const vb = (s.getAttribute('viewBox') || `0 0 ${parseFloat(s.getAttribute('width')) || 24} ${parseFloat(s.getAttribute('height')) || 24}`).trim().split(/[\s,]+/).map(Number), k = 24 / Math.max(vb[2], vb[3]), dx = (24 - vb[2] * k) / 2 - vb[0] * k, dy = (24 - vb[3] * k) / 2 - vb[1] * k, out = [];
      if (s.querySelector('[transform]')) throw fail('В этом SVG есть сдвиги и повороты. Сохраните его с опцией «развернуть преобразования»'); const n = (e, a) => parseFloat(e.getAttribute(a)) || 0;
      for (const e of s.querySelectorAll('path,circle,ellipse,rect,line,polyline,polygon')) { if (e.closest('defs,clipPath,mask,symbol')) continue; let d = ''; const t = e.localName;
        if (t === 'path') d = e.getAttribute('d') || ''; if (t === 'line') d = `M${n(e, 'x1')} ${n(e, 'y1')}L${n(e, 'x2')} ${n(e, 'y2')}`; if (t === 'rect') { const w = n(e, 'width'), g = n(e, 'height'); if (e.getAttribute('fill') === 'none' && !e.getAttribute('stroke') && w >= vb[2] && g >= vb[3]) continue; d = `M${n(e, 'x')} ${n(e, 'y')}h${w}v${g}h${-w}z`; }
        if (t === 'circle' || t === 'ellipse') { const rx = n(e, t === 'circle' ? 'r' : 'rx'), ry = n(e, t === 'circle' ? 'r' : 'ry'); d = `M${n(e, 'cx') - rx} ${n(e, 'cy')}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`; } if (t === 'polyline' || t === 'polygon') { const p = (e.getAttribute('points') || '').trim().split(/[\s,]+/); d = 'M' + p.slice(0, 2).join(' ') + 'L' + p.slice(2).join(' ') + (t === 'polygon' ? 'z' : ''); }
        if (d) out.push(this.scale(d, k, dx, dy)); }
      if (!out.length) throw fail('В этом SVG нет линий и фигур'); const r = out.join(''); if (r.length > 6000) throw fail('Рисунок слишком подробный для значка'); return r;
    },
    scale(d, k, dx, dy) {
      const N = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }, r = v => +v.toFixed(2); let o = '', first = true;
      for (const [, c, rest] of d.matchAll(/([mlhvcsqtaz])([^mlhvcsqtaz]*)/gi)) { const l = c.toLowerCase(), abs = c !== l || first && l === 'm'; first = false; if (l === 'z') { o += 'z'; continue; } const a = []; let t = rest; // у дуги флаги могут стоять слитно: a5 5 0 01.5.5
        while ((t = t.replace(/^[\s,]+/, ''))) { const flag = l === 'a' && [3, 4].includes(a.length % 7), m = flag ? /^[01]/.exec(t) : /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(t); if (!m) break; a.push(+m[0]); t = t.slice(m[0].length); }
        for (let i = 0; i + N[l] <= a.length; i += N[l]) { const q = a.slice(i, i + N[l]).map((v, j) => { if (l === 'a') return j < 2 ? v * k : j < 5 ? v : v * k + (abs ? (j === 5 ? dx : dy) : 0); const y = l === 'v' || (l !== 'h' && j % 2); return v * k + (abs ? (y ? dy : dx) : 0); }); const cc = i && l === 'm' ? (c === 'm' ? 'l' : 'L') : c; o += (cc === 'm' && abs && !i ? 'M' : cc) + q.map(r).join(' '); } }
      return o;
    }
  };
  return window.Editor = Object.assign(Ed, { Svg, title, split });
})();
Editor.start();
