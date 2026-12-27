// Полёт из галактики к планете и обратно. Сам космос не трогаем: на время полёта подменяем только шаг камеры.
// Куда ныряем, написано в data/galaxy.json, dive: точка диска и расстояние до неё.
const Travel = {
  busy: false,
  start() {
    this.veil = document.getElementById('veil'); this.sun = document.getElementById('sun'); this.web = document.getElementById('web'); const { dive } = Galaxy.data, home = Galaxy.home();
    document.getElementById('levels').addEventListener('click', e => { const k = e.target.dataset.level; if (!k || !dive || e.ctrlKey || e.metaKey || e.shiftKey || LEVELS.calm()) return; e.preventDefault(); this.leave(k); });
    if (!dive) document.documentElement.classList.remove('way'); else if (LEVELS.from) { const at = Galaxy.data.camera.at; this.fly({ star: true, dist: dive.dist, turn: .7 }, { x: at[0], z: at[1], dist: home, turn: 0 }, 2700, LEVELS.slow, t => 1 - t / .3); }
    // вернулись кнопкой «назад»: снова общий вид
    addEventListener('pageshow', e => { if (!e.persisted) return; this.busy = false; const at = Galaxy.data.camera.at; Object.assign(Galaxy.cam, { x: at[0], z: at[1], dist: Galaxy.home(), turn: 0, lean: 0 }); this.dim(0); this.net(Galaxy.cam.dist); this.sun.style.opacity = 0; Galaxy.wake(); });
  },
  // где звезда сейчас: диск мог повернуться
  spot() { const [x, z] = Galaxy.data.dive.at, s = Math.sin(Galaxy.life.angle), c = Math.cos(Galaxy.life.angle); return { x: x * c + z * s, z: z * c - x * s }; },
  // вплотную к звезде сеть систем не нужна: она тает в полёте
  net(d) { this.web.style.opacity = Math.min(1, Math.max(0, (d / Galaxy.data.camera.dist - .12) / .3)); },
  dim(v) { this.veil.style.opacity = Math.min(1, Math.max(0, v)); },
  async fly(a, b, ms, ease, veil) {
    if (this.busy) return; this.busy = true; const own = Galaxy.step, { cam } = Galaxy, { dive } = Galaxy.data, H = innerHeight; let go = true; Galaxy.step = () => go;
    document.documentElement.classList.remove('way');
    await LEVELS.run(ms, t => {
      // масштаб меняется ровно, а точка, к которой летим, не уезжает с экрана
      const e = ease(t), fade = veil(t), d = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * e), w = (a.dist - d) / (a.dist - b.dist), A = a.star ? this.spot() : a, B = b.star ? this.spot() : b; cam.dist = d; cam.x = A.x + (B.x - A.x) * w; cam.z = A.z + (B.z - A.z) * w; cam.turn = a.turn + (b.turn - a.turn) * e; this.dim(fade); this.net(d);
      const p = Galaxy.project(...dive.at), s = dive.dist / d; if (p) { this.sun.style.transform = `translate(${p[0] * innerWidth}px,${p[1] * H}px) scale(${(.06 + .95 * Math.sqrt(s)) * H / 800})`; this.sun.style.opacity = Math.min(1, s * 14) * Math.min(1, (1.25 - fade) * 4); } Galaxy.wake();
    });
    go = false; Galaxy.step = own; if (ease === LEVELS.slow) { this.sun.style.opacity = 0; this.busy = false; } Galaxy.wake();
  },
  async leave(k) { if (this.busy) return; const { cam } = Galaxy, { dive } = Galaxy.data; await this.fly({ ...cam }, { star: true, dist: dive.dist, turn: cam.turn + .5 }, 1500, LEVELS.out, t => (t - .74) / .26 * 1.25); LEVELS.go(k); }
};
