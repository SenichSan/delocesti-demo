// Партия на планете: правки, отмена и сохранение. Чистые данные, без рисования.
const NAMES = { own: 'Союз Вереси', foe: 'Директория Карст' }, other = s => s === 'own' ? 'foe' : 'own', gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
let uid = 1; const nid = () => 'n' + Date.now().toString(36) + (uid++), mark = (t, side, pts, flip = 0) => ({ id: nid(), t, side, pts, flip });
// Всё чужое (сохранённое) проходит через сито: только известные поля, числа в границах
const num = (v, a, b, d) => Number.isFinite(+v) ? clamp(+v, a, b) : d, str = (v, n) => String(v ?? '').slice(0, n), sid = v => v === 'foe' ? 'foe' : 'own', tidy = v => Math.round(v * 1e4) / 1e4;

const Board = {
  on(f) { this.hooks.push(f); }, tell(w) { this.hooks.forEach(f => f(w)); },
  // Любая правка идёт через edit: снимок для отмены, время, сохранение. Правки с одним ключом склеиваются в одну отмену
  edit(f, key = '') { const old = JSON.stringify(this.s); if (f(this.s) === false) return; if (JSON.stringify(this.s) === old) return; if (!key || key !== this.key) { this.past.push(old); if (this.past.length > 80) this.past.shift(); } this.key = key; this.next = []; this.s.at = Date.now(); this.tell('edit'); },
  // правка мышью: пока тянут, доска меняется вживую, в отмену уходит один снимок
  done(old) { if (JSON.stringify(this.s) === old) return; this.past.push(old); this.key = ''; this.next = []; this.s.at = Date.now(); this.tell('edit'); },
  step(a, b) { const o = a.pop(); if (!o) return; b.push(JSON.stringify(this.s)); this.s = JSON.parse(o); this.s.at = Date.now(); this.key = ''; this.tell('all'); },
  undo() { this.step(this.past, this.next); }, redo() { this.step(this.next, this.past); },
  load(s, keep) { if (keep) { this.past.push(JSON.stringify(this.s)); this.next = []; s = { ...s, at: Date.now() }; } this.key = ''; this.s = s; this.tell(keep ? 'all' : 'remote'); },
  unit(id) { return this.s.units.find(u => u.id === id); }, mark(id) { return this.s.marks.find(q => q.id === id); }
};

// Сохранение партии игрока в его браузере
const Save = (board, key, sieve) => ({
  local() { try { return sieve(JSON.parse(localStorage.getItem(key))); } catch (e) { return null; } },
  put() { try { localStorage.setItem(key, JSON.stringify(board.s)); } catch (e) {} }
});
