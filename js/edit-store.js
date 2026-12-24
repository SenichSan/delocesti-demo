// Правки: что поменяли, как отменить, как сохранить. Правка это адрес и новое значение, например
// style/lines/route/width = 5. Исходные файлы не портятся: рядом всегда лежит их нетронутая копия.
const Store = {
  base: null, past: [], next: [], onChange: () => {}, mode: 'none', status: '',
  copy: v => v === undefined ? undefined : JSON.parse(JSON.stringify(v)),
  same: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  path: p => Array.isArray(p) ? p : p.split('/'),
  get(p, from = DATA.files) { return this.path(p).reduce((o, k) => o == null ? undefined : o[k], from); },
  put(p, v, to = DATA.files) { p = this.path(p); const o = p.slice(0, -1).reduce((o, k) => o == null ? undefined : o[k], to), k = p[p.length - 1]; if (o == null) return false; if (v === undefined) { Array.isArray(o) ? o.splice(k, 1) : delete o[k]; } else o[k] = v; return true; },

  // одна правка или несколько сразу: [[адрес, значение], …]. Быстрые правки одного поля склеиваются в один шаг отмены
  set(list) {
    const step = list.map(([p, v]) => ({ p: this.path(p).join('/'), was: this.copy(this.get(p)), now: this.copy(v) })).filter(s => !this.same(s.was, s.now)); if (!step.length) return;
    const last = this.past[this.past.length - 1], t = performance.now(), key = step.map(s => s.p).join(); step.forEach(s => this.put(s.p, this.copy(s.now)));
    if (last && last.key === key && t - last.t < 900) { last.list.forEach((s, i) => { s.now = step[i].now; }); last.t = t; } else this.past.push({ key, t, list: step });
    this.next = []; this.changed(step);
  },
  undo() { const s = this.past.pop(); if (!s) return; [...s.list].reverse().forEach(q => this.put(q.p, this.copy(q.was))); s.t = 0; this.next.push(s); this.changed(s.list); return s; },
  redo() { const s = this.next.pop(); if (!s) return; s.list.forEach(q => this.put(q.p, this.copy(q.now))); s.t = 0; this.past.push(s); this.changed(s.list); return s; },
  changed(list) { this.onChange(false, list && list.map(s => s.p)); this.save(); },

  // разница с исходными файлами
  diff(a = this.base, b = DATA.files, at = []) {
    const o = [], plain = v => v && typeof v === 'object' && !Array.isArray(v);
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k], y = b[k], p = [...at, k]; if (this.same(x, y)) continue; if (plain(x) && plain(y)) o.push(...this.diff(x, y, p)); else o.push({ p: p.join('/'), was: x, now: y }); }
    return o;
  },
  apply(list) { for (const { p, now } of list) this.put(p, this.copy(now === null ? undefined : now)); },
  pack() { return this.diff().map(({ p, now }) => ({ p, now: now === undefined ? null : now })); },

  // Где хранить. files: редактор запущен с диска (tools/editor.py) и сразу пишет в site/data.
  // site: редактор открыт на сайте. Правки копятся черновиком в этом браузере, кнопка «Сохранить» кладёт их в проект и на сайт.
  DRAFT: 'delocesti-draft', SAVED: 'delocesti-saved',
  read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  write(k, v) { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); return true; } catch (e) { return false; } },
  async open() {
    this.base = this.copy(DATA.files);
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) try { const r = await fetch('save'); if (r.ok && (await r.text()).trim() === 'delocesti-editor') { this.mode = 'files'; this.say('Правки пишутся в файлы проекта'); return; } } catch (e) { /* обычная страница */ }
    this.mode = 'site'; const last = this.read(this.SAVED), draft = this.read(this.DRAFT);   // сайт обновляется минуту-другую после сохранения: до тех пор верим тому, что сохранили сами
    if (last && Date.now() - last.at < 5 * 60e3 && SHELVES.every(n => last.files[n])) { DATA.files = last.files; Object.assign(DATA.blobs, last.blobs); this.base = this.copy(DATA.files); }
    if (draft) { Object.assign(DATA.blobs, draft.blobs); this.apply(draft.list); } DATA.use(); this.told();
  },
  say(t) { this.status = t; this.onStatus && this.onStatus(t); },
  told() { const n = this.diff().length; this.say(n ? 'Правки лежат черновиком в этом браузере' : 'Всё сохранено'); },
  // рисунки, на которые ещё ссылаются правки
  fresh() { const used = new Set(Object.values(DATA.files.materials.pictures).map(p => p.file)); return Object.fromEntries(Object.entries(DATA.blobs).filter(([n]) => used.has(n) && !Object.values(this.base.materials.pictures).some(p => p.file === n))); },
  save() { if (this.mode === 'none') return; clearTimeout(this.timer); if (this.mode === 'files') this.say('Сохраняю…'); this.timer = setTimeout(() => this.flush(), this.mode === 'files' ? 700 : 250); },
  async flush() {
    clearTimeout(this.timer); this.timer = null;
    if (this.mode === 'site') { const list = this.pack(); if (this.write(this.DRAFT, list.length ? { list, blobs: this.fresh() } : null)) this.told(); else this.say('Черновик не поместился в браузер. Сохраните правки, чтобы не потерять'); return; }
    if (this.busy) { this.again = true; return; } this.busy = true;
    try {
      const was = this.disk || this.base, put = async (u, body) => { const r = await fetch(u, { method: 'PUT', body }); if (!r.ok) throw new Error(u + ' ' + r.status); }; for (const [n, d] of Object.entries(this.fresh())) if (!(this.put1 || (this.put1 = new Set())).has(n)) { await put('map/materials/' + n, await (await fetch(d)).blob()); this.put1.add(n); }
      for (const n of SHELVES) if (!this.same(was[n], DATA.files[n])) await put('data/' + n + '.json', DATA.print(DATA.files[n])); this.disk = this.copy(DATA.files); this.say('Правки записаны в файлы проекта');
    } catch (e) { console.error('Не сохранилось', e); this.say('Не сохранилось. Попробую ещё раз при следующей правке'); }
    this.busy = false; if (this.again) { this.again = false; this.flush(); }
  },
  // «Сохранить» на сайте: сначала репозиторий проекта, потом сайт. Если второй шаг сорвался, повтор безопасен: первый увидит, что менять уже нечего
  async publish(message) {
    const list = this.pack(), blobs = this.fresh(); if (!list.length || this.busy) return false; this.busy = true; clearTimeout(this.timer); this.timer = null;
    try {
      let files; for (const home of GitHub.homes) { this.say(home.dir ? 'Сохраняю в проект…' : 'Обновляю сайт…'); files = await GitHub.commit(home, list, blobs, message); }
      const later = this.diff(Object.fromEntries(SHELVES.map(n => [n, this.when(list, n)])), DATA.files); DATA.files = files; this.base = this.copy(files); this.apply(later.map(q => ({ p: q.p, now: q.now === undefined ? null : q.now })));
      this.write(this.SAVED, { at: Date.now(), files, blobs }) || this.write(this.SAVED, { at: Date.now(), files, blobs: {} }); this.write(this.DRAFT, null); this.onChange(true); this.flush(); this.say('Сохранено. Сайт обновится через минуту'); return true;
    } catch (e) { console.error('Не сохранилось', e.message); this.say(e.nice || 'Не сохранилось. Правки остались в этом браузере'); throw e; } finally { this.busy = false; }
  },
  // какой была полка в ту секунду, когда нажали «Сохранить»: что поменяли после, останется правкой
  when(list, n) { const o = { [n]: this.copy(this.base[n]) }; for (const { p, now } of list) if (p.startsWith(n + '/')) this.put(p, now === null ? undefined : this.copy(now), o); return o[n]; },
  download() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ delocesti: 'edits', list: this.pack() }, null, 1)], { type: 'application/json' })); a.download = 'delocesti-edits.json'; document.body.append(a); a.click(); a.remove(); }
};
addEventListener('pagehide', () => { if (Store.timer) Store.flush(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && Store.timer) Store.flush(); });
