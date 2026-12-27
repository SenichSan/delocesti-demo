// Управление: мышь, палец, клавиатура.
function controls(view, done) {
  const { cam } = Galaxy, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, C = Galaxy.data.camera;
  let goal = cam.dist, at = [.5, .5], vel = [0, 0], fly = null; const hands = new Map(), keys = new Set(); let grab = null, pinch = null, tap = 0;
  const most = () => Galaxy.home() * 1.25, clip = d => Math.min(most(), Math.max(C.near, d));
  const uv = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  // чем дальше камера, тем ближе к середине держим центр
  const hold = () => { const k = Math.min(1, Math.max(0, Math.log(most() / cam.dist) / Math.log(most() / .9))), R = .12 + 1.08 * k, l = Math.hypot(cam.x, cam.z); if (l > R) { cam.x *= R / l; cam.z *= R / l; } };
  const keep = (w, p) => { const h = w && Galaxy.hit(...p); if (h) { cam.x += w[0] - h[0]; cam.z += w[1] - h[1]; } hold(); };
  const zoom = (k, p) => { goal = clip(goal * k); at = p; fly = null; used(); Galaxy.wake(); };
  const used = () => done && done();
  const back = () => { fly = { x: C.at[0], z: C.at[1], dist: Galaxy.home() }; vel = [0, 0]; Galaxy.wake(); };

  Galaxy.step = ms => {
    let busy = false; const s = calm ? 1 : 1 - Math.exp(-ms / 110);
    if (keys.size) { const v = cam.dist * ms * .00055, c = Math.cos(cam.turn), n = Math.sin(cam.turn), dx = keys.has('ArrowRight') - keys.has('ArrowLeft'), dy = keys.has('ArrowDown') - keys.has('ArrowUp'); cam.x += (dx * c + dy * n) * v; cam.z += (dy * c - dx * n) * v; hold(); busy = true; }
    if (fly) { const k = calm ? 1 : 1 - Math.exp(-ms / 170); for (const q of ['x', 'z']) cam[q] += (fly[q] - cam[q]) * k; cam.dist *= Math.pow(fly.dist / cam.dist, k); cam.turn += ((fly.turn || 0) - cam.turn) * k; cam.lean += ((fly.lean || 0) - cam.lean) * k; goal = cam.dist; busy = true; if (Math.abs(cam.dist / fly.dist - 1) + Math.hypot(cam.x - fly.x, cam.z - fly.z) + Math.abs(cam.turn - (fly.turn || 0)) + Math.abs(cam.lean - (fly.lean || 0)) * .02 < .0012) { Object.assign(cam, { turn: 0, lean: 0 }, fly); goal = cam.dist; fly = null; } }
    else if (Math.abs(goal / cam.dist - 1) > .0008) { const w = Galaxy.hit(...at); cam.dist *= Math.pow(goal / cam.dist, s); keep(w, at); busy = true; }
    if (!hands.size && Math.hypot(...vel) > cam.dist * 1e-5) { cam.x += vel[0] * ms; cam.z += vel[1] * ms; const f = Math.exp(-ms / 140); vel = vel.map(v => v * f); hold(); busy = true; }
    return busy;
  };

  addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 32 : 1))) * (e.ctrlKey ? .008 : .0022)), uv(e)); }, { passive: false });
  view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); const p = uv(e); hands.set(e.pointerId, p); vel = [0, 0]; fly = null; goal = cam.dist; pinch = null; grab = { turn: e.button === 2 || e.shiftKey || e.ctrlKey, p, w: Galaxy.hit(...p), t: e.timeStamp, go: 0 }; });
  view.addEventListener('pointermove', e => {
    if (!hands.has(e.pointerId)) return; const p = uv(e), was = hands.get(e.pointerId); hands.set(e.pointerId, p); used();
    if (hands.size === 2) { const [a, b] = [...hands.values()], k = view.clientWidth / view.clientHeight, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot((a[0] - b[0]) * k, a[1] - b[1]), r = Math.atan2(a[1] - b[1], (a[0] - b[0]) * k); if (!pinch) pinch = { l, d: cam.dist, w: Galaxy.hit(...m), r }; let q = r - pinch.r; q -= 6.2831853 * Math.round(q / 6.2831853); pinch.r = r; cam.turn += q; goal = cam.dist = clip(pinch.d * pinch.l / l); keep(pinch.w, m); }
    else if (hands.size === 1 && grab) {
      if (grab.turn) { cam.turn -= (p[0] - was[0]) * 3.2; cam.lean = Math.max(-34, Math.min(34, cam.lean + (p[1] - was[1]) * 60)); }
      else { const x = cam.x, z = cam.z, dt = Math.max(4, e.timeStamp - grab.t); if (!grab.w) grab.w = Galaxy.hit(...p); keep(grab.w, p); vel = [vel[0] * .6 + (cam.x - x) / dt * .4, vel[1] * .6 + (cam.z - z) / dt * .4]; grab.t = e.timeStamp; }
      grab.go += Math.hypot(p[0] - was[0], p[1] - was[1]);
    }
    Galaxy.wake();
  });
  const up = e => { if (!hands.delete(e.pointerId)) return; if (e.timeStamp - (grab?.t || 0) > 60 || calm || grab?.turn) vel = [0, 0]; if (grab && grab.go < .006 && e.type === 'pointerup' && !grab.turn) { if (e.timeStamp - tap < 330) { zoom(.42, uv(e)); tap = 0; } else tap = e.timeStamp; } pinch = null; grab = hands.size ? { p: [...hands.values()][0], w: Galaxy.hit(...[...hands.values()][0]), t: e.timeStamp, go: 1 } : null; Galaxy.wake(); };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key.startsWith('Arrow')) { e.preventDefault(); if (e.shiftKey) { if (e.key === 'ArrowLeft') cam.turn += .06; if (e.key === 'ArrowRight') cam.turn -= .06; if (e.key === 'ArrowUp') cam.lean = Math.min(34, cam.lean + 2); if (e.key === 'ArrowDown') cam.lean = Math.max(-34, cam.lean - 2); } else keys.add(e.key); fly = null; used(); Galaxy.wake(); } else if ('+='.includes(e.key)) zoom(.75, [.5, .5]); else if ('-_'.includes(e.key)) zoom(1.33, [.5, .5]); else if (e.key === '0' || e.key === 'Home') back(); });
  addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());
  // плавно показать место; dist не задан, значит с того же расстояния
  const go = (w, dist = cam.dist) => { fly = { x: w[0], z: w[1], dist: clip(Math.min(dist, cam.dist)), turn: cam.turn, lean: cam.lean }; vel = [0, 0]; used(); Galaxy.wake(); };
  return { go, back, zoom: k => zoom(k, [.5, .5]) };
}
