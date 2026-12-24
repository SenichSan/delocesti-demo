// Правка планеты. Работает, только когда planet.html открыт внутри редактора: оттуда приходят данные,
// отсюда уходят щелчки и перетаскивания. На самой странице планеты этого кода как будто нет.
window.PlanetEdit = (() => {
  let ed = null; try { ed = parent !== window && parent.Editor || null; } catch (e) { /* чужая страница */ } if (!ed) return null;
  const KIND = { unit: 'planet/armies/', fleet: 'planet/fleets/', poi: 'planet/places/', land: 'planet/landings/' }, high = t => t === 'fleet' ? .14 : 0, own = {};
  const rings = () => Files.all.planet.landings, spot = d => d.t === 'land' ? rings()[d.id].at : Planet.at(d);
  let bare = true, sel = null, drag = null;

  // вместо приборов рамка и круги плацдармов: в игре их не видно, а поправить надо
  const marks = () => {
    const g = Planet.x, m = Planet.m, { VW, VH } = Planet; if (!Planet.frame) Planet.frame = MARKS.frame(Planet.cv.width, Planet.cv.height, Planet.S, { VW, VH, big: !Planet.small(), cross: [.115, .86] }); g.drawImage(Planet.frame, 0, 0, VW, VH);
    for (const [id, l] of Object.entries(rings())) { const c = Planet.P(l.at); if (c[2] < .05) continue; const on = sel && sel.t === 'land' && sel.id === id, p = Array.from({ length: 65 }, (_, i) => Planet.P(away(l.at, l.radius, i * TAU / 64))).filter(q => q[2] > 0); g.save(); m.path(p); g.strokeStyle = on ? '#fff' : SIDE.foe.core; g.globalAlpha = on ? .95 : .6; g.lineWidth = on ? 1.6 : 1; g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(c[0] - 6, c[1]); g.lineTo(c[0] + 6, c[1]); g.moveTo(c[0], c[1] - 6); g.lineTo(c[0], c[1] + 6); g.stroke(); g.restore(); }
  };
  const near = s => { const f = Planet.find(...s); if (f && KIND[f.t]) return { t: f.t, id: f.id }; for (const [id, l] of Object.entries(rings())) { const p = Planet.P(l.at); if (p[2] > 0 && gap(p, s) < 12) return { t: 'land', id }; } return null; };
  const place = (d, w) => { if (d.t === 'poi') PLACES[d.id].p = w; else if (d.t === 'land') rings()[d.id].at = w; else if (d.t === 'fleet') { const f = World.fleet(d.id); f.p = f.o = w; } else { if (!World.land(w)) return false; const u = World.unit(d.id); u.p = u.o = w; } return true; };

  const down = e => {
    if (!bare || e.button || e.target !== view) return; const s = Planet.lens(e.clientX, e.clientY), d = near(s); if (!d) return; e.stopImmediatePropagation(); view.setPointerCapture(e.pointerId);
    const p = Planet.P(spot(d), high(d.t)); Planet.fly = Planet.zt = Planet.spin = null; drag = { ...d, s, off: [p[0] - s[0], p[1] - s[1]], pid: e.pointerId };
  };
  const move = e => {
    if (!drag) return; e.stopImmediatePropagation(); const s = Planet.lens(e.clientX, e.clientY); if (!drag.on && gap(s, drag.s) < 5) return; drag.on = true;
    const w = Planet.U(s[0] + drag.off[0], s[1] + drag.off[1], high(drag.t), true).map(v => Math.round(v * 100) / 100); if (place(drag, w)) drag.to = w; Planet.moved = true;
  };
  const up = e => { if (!drag) return; e.stopImmediatePropagation(); const d = drag; drag = null; if (d.on) { if (d.to && e.type === 'pointerup') ed.planetMoved(KIND[d.t] + d.id, d.to); else ed.refresh(); } else ed.pick(KIND[d.t] + d.id, true); };
  const keys = e => { if (!bare) return; if ((e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code)) { e.preventDefault(); ed.step(e.code === 'KeyY' || e.shiftKey ? 'redo' : 'undo'); e.stopImmediatePropagation(); } else if (e.key === 'Escape') { ed.pick(null); e.stopImmediatePropagation(); } else if (['Space', 'Delete', 'Backspace'].includes(e.code)) e.stopImmediatePropagation(); };

  const me = {
    start() {
      Planet.editing = true; for (const k of ['hud', 'call', 'pick']) own[k] = Planet[k]; me.play(false);
      for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['keydown', keys]]) addEventListener(n, f, true); ed.planetReady(me);
    },
    // играть по-настоящему прямо в редакторе; ничего при этом не сохраняется
    play(on) { bare = !on; Planet.sel = null; Object.assign(Planet, on ? own : { hud: marks, call() {}, pick(s) { Planet.sel = null; if (!s || s.t === 'prov') ed.pick(null); } }); World.s = World.start(); World.past = []; World.next = []; Planet.hold(); Planet.moved = true; },
    apply(files, id) { Files.use(JSON.parse(JSON.stringify(files))); World.s = World.start(); Planet.frame = null; Planet.hold(); me.mark(id); },
    mark(id) { sel = null; for (const t in KIND) if (id && id.startsWith(KIND[t])) sel = { t, id: id.slice(KIND[t].length) }; if (bare) Planet.sel = sel && sel.t !== 'land' ? sel : null; Planet.moved = true; },
    look() { const p = sel && spot(sel); if (p) Planet.to(p, Math.max(Planet.cam.R, Planet.home())); },
    whole() { Planet.to([41, 6], Math.min(Planet.VW, Planet.VH) * .43); },
    center() { return [Math.round(Planet.cam.lon * 10) / 10, Math.round(Planet.cam.lat * 10) / 10]; },
    pause(on) { if (on === !!window.__hold) return; window.__hold = on; if (!on) requestAnimationFrame(t => { Loop.last = t; Loop.tick(t); }); }
  };
  return me;
})();
