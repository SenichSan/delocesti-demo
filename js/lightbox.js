// Свет города ползунками прямо на карте. Числа лежат в data/style.json, раздел sky.light.
// Сдвинутое ложится черновиком в тот же ящик, что и правки редактора (js/edit-store.js, адреса style/sky/light/…):
// в этом браузере карта сразу светит по-новому, а для всех меняется после «Сохранить» в редакторе.
const LightBox = {
  AT: 'style/sky/light/', DRAFT: 'delocesti-draft', SAVED: 'delocesti-saved', keys: ['side', 'signs', 'boards', 'lamps', 'windows', 'dark'], mine: null,
  read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  ok: n => typeof n === 'number' && n >= 0 && n <= 1,
  start(E) {
    if (this.box) return; this.e = E; const S = DATA.files.style.sky.light, last = this.read(this.SAVED), saved = last && Date.now() - last.at < 5 * 60e3 && last.files?.style?.sky?.light || {}, mine = Object.fromEntries((this.read(this.DRAFT)?.list || []).filter(q => q.p.startsWith(this.AT)).map(q => [q.p.slice(this.AT.length), q.now]));
    // сразу после «Сохранить» сайт ещё минуту отдаёт старый файл, тогда верим сохранённому
    this.base = Object.fromEntries(this.keys.map(k => [k, this.ok(saved[k]) ? saved[k] : S[k]])); const names = { side: 'Цвет сторон', signs: 'Вывески', boards: 'Билборды', lamps: 'Фонари', windows: 'Окна', dark: 'Темнота у врага' }, el = (t, o, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; };
    this.inp = {}; this.out = {}; const b = this.box = el('div', { className: 'lightbox', hidden: true }); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Свет города');
    for (const k of this.keys) { const i = this.inp[k] = el('input', { type: 'range', min: 0, max: 100, id: 'light-' + k }), o = this.out[k] = el('output'); i.oninput = () => { this.mine = null; this.apply(); this.keep(); }; b.append(el('label', {}, el('span', { textContent: names[k] }), i, o)); }
    this.back = el('button', { type: 'button', onclick: () => this.flick() }); this.send = el('button', { type: 'button', textContent: 'Сохранить на сайт', onclick: () => { this.keep(); location.href = 'editor.html#style/sky/light'; } }); b.append(el('p', {}, this.back, this.send, el('button', { type: 'button', textContent: 'Закрыть', onclick: () => this.flip() }))); document.body.append(b);
    addEventListener('keydown', e => { if (e.key === 'Escape' && !b.hidden) { e.stopPropagation(); this.flip(); } }, true);
    this.fill(Object.fromEntries(this.keys.map(k => [k, this.ok(mine[k]) ? mine[k] : this.base[k]]))); this.apply();
  },
  vals() { return Object.fromEntries(this.keys.map(k => [k, +this.inp[k].value / 100])); },
  fill(v) { for (const k of this.keys) this.inp[k].value = Math.round(v[k] * 100); },
  moved() { const v = this.vals(); return this.keys.filter(k => v[k] !== this.base[k]); },
  apply() { const v = this.vals(); for (const k of this.keys) this.out[k].textContent = this.inp[k].value; Object.assign(this.e.L.city, v); this.e.need = true; const m = this.moved().length; this.back.textContent = this.mine ? 'Вернуть мои' : 'Как на сайте'; this.back.hidden = !m && !this.mine; this.send.hidden = !m; },
  // показать, как сейчас на сайте, и вернуть обратно своё
  flick() { if (this.mine) { this.fill(this.mine); this.mine = null; } else { this.mine = this.vals(); this.fill(this.base); } this.apply(); this.keep(); },
  flip() { this.box.hidden = !this.box.hidden; if (!this.box.hidden) this.inp.side.focus({ preventScroll: true }); },
  keep() { const d = this.read(this.DRAFT) || { list: [], blobs: {} }, v = this.vals(), list = (d.list || []).filter(q => !q.p.startsWith(this.AT)); for (const k of this.moved()) list.push({ p: this.AT + k, now: v[k] }); try { list.length ? localStorage.setItem(this.DRAFT, JSON.stringify({ list, blobs: d.blobs || {} })) : localStorage.removeItem(this.DRAFT); } catch (e) { /* хранить негде, свет просто не запомнится */ } }
};
window.LIGHT = LightBox;
