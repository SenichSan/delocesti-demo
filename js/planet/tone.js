// Оттенок атмосферы прямо на планете. Выбранное ложится черновиком в тот же ящик, что и правки редактора
// (js/edit-store.js, адрес style/sky/planet/air): в редакторе остаётся нажать «Сохранить». Сам по себе сайт от этого не меняется.
const Tone = {
  AT: 'style/sky/planet/air', DRAFT: 'delocesti-draft', SAVED: 'delocesti-saved', v: [0, 0, 0], base: '', on: false,
  read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  hex() { return HSL.hex(...this.v); }, changed() { return this.hex() !== this.base; },
  show() { TONE.air = [1, 3, 5].map(i => parseInt(this.hex().slice(i, i + 2), 16) / 255); Planet.moved = true; },
  // сразу после «Сохранить» сайт ещё минуту отдаёт старый файл, тогда верим сохранённому
  open() { const last = this.read(this.SAVED), ok = v => /^#[0-9a-f]{6}$/i.test(v || ''), saved = last && Date.now() - last.at < 5 * 60e3 && last.files?.style?.sky?.planet?.air; this.base = (ok(saved) ? saved : Files.all.style.sky.planet.air).toLowerCase(); const mine = this.read(this.DRAFT)?.list?.find(q => q.p === this.AT)?.now; this.v = HSL.from(ok(mine) ? mine : this.base); this.show(); },
  set(i, f) { this.v[i] = clamp(f) * HSL.rows[i][1]; this.show(); },
  back() { this.v = HSL.from(this.base); this.show(); this.keep(); },
  keep() { const d = this.read(this.DRAFT) || { list: [], blobs: {} }, list = (d.list || []).filter(q => q.p !== this.AT); if (this.changed()) list.push({ p: this.AT, now: this.hex() }); try { list.length ? localStorage.setItem(this.DRAFT, JSON.stringify({ list, blobs: d.blobs || {} })) : localStorage.removeItem(this.DRAFT); } catch (e) { /* хранить негде, цвет просто не запомнится */ } },
  async copy() { const c = this.hex(); try { await navigator.clipboard.writeText(c); Planet.tell(`Код ${c} скопирован.`); } catch (e) { Planet.tell(`Код цвета: ${c}`); } },
  // три линии в тёмном углу космоса
  paint() {
    const g = Planet.x, m = Planet.m, { VW } = Planet, big = !Planet.small(), w = big ? 160 : 330, x1 = big ? VW - 92 : VW / 2 + 215, x0 = x1 - w, y0 = big ? 84 : 100, st = big ? 28 : 44, fs = big ? 13.5 : 17;
    HSL.rows.forEach(([n, max, c], i) => {
      const y = y0 + i * st, f = clamp(this.v[i] / max), hot = Planet.btn(x0 - 12, y - st / 2, x1 + 12, y + st / 2, () => {}, '', { drag: s => this.set(i, (s[0] - x0) / w), done: () => this.keep() }) || Planet.act?.row === i;
      const G = g.createLinearGradient(x0, 0, x1, 0); for (let q = 0; q <= 12; q++) G.addColorStop(q / 12, c(this.v, q / 12)); g.save(); g.fillStyle = G; g.globalAlpha = hot ? 1 : .8; g.fillRect(x0, y - 1.5, w, 3); g.globalAlpha = 1; g.fillStyle = TXT.ink; g.fillRect(x0 + f * w - 1.5, y - (hot ? 9 : 7), 3, hot ? 18 : 14); g.restore(); m.text(n, x0 - 14, y + 5, fs, { c: TXT.ink, a: hot ? .95 : .6, al: 'right' });
    });
    let x = x0 - 68; const y = y0 + 3 * st + 4; for (const [n, f, tip] of [[this.hex(), () => this.copy(), 'Скопировать код цвета'], ...(this.changed() ? [['вернуть', () => this.back(), 'Вернуть цвет сайта'], ['сохранить', () => { this.keep(); location.href = 'editor.html#style/sky/planet'; }, 'Открыть редактор и сохранить на сайт']] : [])]) { const lw = m.width(n, fs, 500, .4), hot = Planet.btn(x - 6, y - 14, x + lw + 6, y + 14, f, tip); m.text(n, x, y + 5, fs, { c: hot ? TXT.ink : SIDE.own.text, sp: .4 }); g.save(); g.globalAlpha = hot ? .9 : .35; g.fillStyle = SIDE.own.text; g.fillRect(x, y + 9, lw, 1); g.restore(); x += lw + 18; }
  }
};
