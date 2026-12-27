// Рисует космос. Камеру двигает controls.js. Слой игры сможет спросить Galaxy.project(x, z): где точка диска на экране.
const Galaxy = (() => {
  const rad = Math.PI / 180, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  let gl, view, G, P = {}, tex = {}, T = {}, star, W = 0, H = 0, n = 0, frame = 0, past = null, last = null, start = 0, tick = 0;
  let k = 4, steps = 44, cells = [], age = 0, turn = 0, clock = null, asks = [], spent = 0, gaps = 0, seen = 0, fmt, stat = { ms: 0, gap: 16.7, worst: 0 };
  // движение: 'off' стоит, 'stars' звёзды плывут по орбитам, 'spin' вращается весь диск
  const life = { mode: 'off', speed: 1, path: .07, pace: .0025, time: 0, angle: 0, load: .35, fps: [8, 12, 30], chosen: false };
  let lastW = null, q = 1, cost = 0, tries = 0, heavy = 0, costOf = '';
  const cam = { x: 0, z: 0, dist: 2.7, turn: 0, lean: 0 }, enough = () => Math.max(8, Math.round(320 / (k * k)));

  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p.sh = [...(p.sh || []), h]; } gl.linkProgram(p); return p; };
  const ready = p => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(p.sh.map(h => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p)); p.u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); p.u[k] = [gl.getUniformLocation(p, a.name), a.type]; } return p; };
  const set = (p, o) => { gl.useProgram(p); let unit = 0; for (const k in o) { const u = p.u[k]; if (!u) continue; const [l, t] = u, v = o[k];
    if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
    else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(t === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.t || v); gl.uniform1i(l, unit++); } } };
  const target = (w, h, f0 = gl.RGBA16F) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f0, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('нет плавающих текстур'); return { t, f, w, h }; };
  const drop = t => { if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } };
  const draw = (p, out, o) => { gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : W, out ? out.h : H); set(p, o); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // --- камера
  const home = () => Math.max(G.camera.dist, 1.2 / (Math.tan(G.camera.fov * rad / 2) * (W / H || 1.78)));
  const depth = d => { const a = Math.log(home()), b = Math.log(G.camera.near); return Math.min(1, Math.max(0, (a - Math.log(d)) / (a - b))); };
  const pose = (c = cam) => {
    const k = depth(c.dist), e = k * k * (3 - 2 * k), el = Math.min(84, Math.max(28, G.camera.tilt + (G.camera.tiltNear - G.camera.tilt) * e + c.lean)) * rad, ro = G.camera.roll * (1 - e) * rad, az = c.turn;
    const eye = [c.x + c.dist * Math.cos(el) * Math.sin(az), c.dist * Math.sin(el), c.z + c.dist * Math.cos(el) * Math.cos(az)], z = norm([c.x - eye[0], -eye[1], c.z - eye[2]]), rx = norm(cross(z, [0, 1, 0])), ry = cross(rx, z), co = Math.cos(ro), si = Math.sin(ro), t = Math.tan(G.camera.fov * rad / 2);
    return { uEye: eye, uZ: z, uX: rx.map((v, i) => v * co + ry[i] * si), uY: ry.map((v, i) => v * co - rx[i] * si), uTan: [t * W / H, t] };
  };
  // та же камера в осях самого диска: он повёрнут, а дальний фон стоит
  const inDisk = p => { if (!life.angle) return p; const s = Math.sin(life.angle), c = Math.cos(life.angle), f = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; return { ...p, uEye: f(p.uEye), uX: f(p.uX), uY: f(p.uY), uZ: f(p.uZ) }; };
  // точка диска под точкой экрана; координаты в долях экрана, 0…1
  const hit = (u, v, p = pose()) => { const d = add(add(p.uZ, p.uX, (u * 2 - 1) * p.uTan[0]), p.uY, (1 - v * 2) * p.uTan[1]); if (d[1] > -.02) return null; const t = -p.uEye[1] / d[1]; return [p.uEye[0] + d[0] * t, p.uEye[2] + d[2] * t]; };
  // обратное к project: точка диска под точкой экрана, с учётом вращения
  const where = (u, v) => hit(u, v, inDisk(pose()));
  const project = (x, z, y = 0) => { const p = inDisk(pose()), w = [x - p.uEye[0], y - p.uEye[1], z - p.uEye[2]], d = dot(w, p.uZ); return d < .01 ? null : [(dot(w, p.uX) / p.uTan[0] / d + 1) / 2, (1 - dot(w, p.uY) / p.uTan[1] / d) / 2, d]; };

  // --- подготовка: шум, карта диска, звёзды
  async function init(canvas, data) {
    view = canvas; G = data; gl = view.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw Error('нет WebGL2'); const full = gl.getExtension('EXT_color_buffer_float'); if (!full && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('нет плавающих текстур');
    fmt = full ? gl.R11F_G11F_B10F : gl.RGBA16F; clock = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const list = { cube: [S.quad, S.cube], disc: [S.quad, S.disc], neb: [S.nebV, S.nebF], march: [S.quad, S.march], drift: [S.quad, S.drift], calm: [S.quad, S.calm], join: [S.quad, S.join], haze: [S.quad, S.haze], glow: [S.quad, S.glow], scene: [S.quad, S.scene], star: [S.starV, S.starF], far: [S.farV, S.farF], down: [S.quad, S.down], blur: [S.quad, S.blur], final: [S.quad, S.final] };
    for (const k in list) P[k] = prog(...list[k]);
    const par = gl.getExtension('KHR_parallel_shader_compile'); if (par) for (const k in P) while (!gl.getProgramParameter(P[k], par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 15));
    for (const k in P) ready(P[k]);
    const N = 160, f = gl.createFramebuffer(); tex.uNoise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, tex.uNoise); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RG16F, N, N, N); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, a, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(P.cube); gl.viewport(0, 0, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindTexture(gl.TEXTURE_3D, null);
    for (let i = 0; i < N; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex.uNoise, 0, i); gl.uniform1i(P.cube.u.uLayer[0], i); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.deleteFramebuffer(f);
    const A = new Float32Array(32), B = new Float32Array(16); G.arms.slice(0, 8).forEach((a, i) => { A.set([a.phase * rad, a.pitch * rad, a.width, a.power], i * 4); B.set([a.from, a.to], i * 2); });
    const arms = { uNoise: tex.uNoise, uArmA: A, uArmB: B, uArms: Math.min(8, G.arms.length), uSeed: G.seed * .37, uVeins: G.power.veins, uScraps: G.power.scraps };
    tex.uMap = target(2048, 2048); draw(P.disc, tex.uMap, arms);
    const small = target(512, 512), px = new Float32Array(512 * 512 * 4); draw(P.disc, small, arms); gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.FLOAT, px); drop(small);
    tex.uNeb = target(1024, 1024); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(G.nebulae.flat()), gl.STATIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.viewport(0, 0, 1024, 1024); gl.useProgram(P.neb); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.nebulae.length); gl.disable(gl.BLEND);
    tex.uHaze = target(2048, 2048, gl.R16F); draw(P.haze, tex.uHaze, { uNoise: tex.uNoise, uSeed11: G.seed });
    await new Promise(r => setTimeout(r));
    const sky = makeStars(G, (x, z) => { const i = (x / 2.8 + .5) * 512 | 0, j = (z / 2.8 + .5) * 512 | 0; return i < 0 || j < 0 || i > 511 || j > 511 ? 0 : px[(j * 512 + i) * 4]; });
    const mesh = (d, sizes) => { const v = gl.createVertexArray(), st = sizes.reduce((a, b) => a + b) * 4; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); let o = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, st, o); o += s * 4; }); return { v, n: d.length * 4 / st }; };
    // звёзды лежат в текстуре, видеокарта сама достаёт каждую: точки WebGL в Windows рисуются обходным медленным путём
    const dots = d => { const h = Math.max(1, Math.ceil(d.n / 1024)), px = new Uint32Array(1024 * h * 4), t = gl.createTexture(); px.set(new Uint32Array(d.data)); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, 1024, h); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, h, gl.RGBA_INTEGER, gl.UNSIGNED_INT, px); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST); return { t, n: d.n, M: d.M, from: d.from }; };
    star = { disk: dots(sky.disk), back: dots(sky.back), far: mesh(sky.far, [3, 3, 4]) };
    Object.assign(life, G.life || {}); cam.x = G.camera.at[0]; cam.z = G.camera.at[1]; size(); cam.dist = home(); start = performance.now();
    new ResizeObserver(size).observe(view); wake();
  }
  function size() {
    const r = Math.min(devicePixelRatio || 1, 2), cap = q * Math.min(1, Math.sqrt(3.8e6 / (view.clientWidth * view.clientHeight * r * r || 1))), w = Math.max(2, Math.round(view.clientWidth * r * cap)), h = Math.max(2, Math.round(view.clientHeight * r * cap)); if (w === W && h === H) return;
    const was = W ? home() : 0; W = view.width = w; H = view.height = h; if (was && Math.abs(cam.dist / was - 1) < .02) cam.dist = home();
    for (const q in T) drop(T[q]); T = { a: target(W, H), b: target(W, H), scene: target(W, H, fmt) };
    for (const [i, d] of [[1, 4], [2, 16], [3, 64]]) for (const s of 'xy') T['g' + i + s] = target(Math.max(1, Math.ceil(W / d)), Math.max(1, Math.ceil(H / d)), fmt);
    T.glow = target(T.g1x.w, T.g1x.h, fmt); grid(k); past = null; n = 0; wake();
  }
  // клетка k×k: порядок пикселей такой, чтобы соседние кадры попадали подальше друг от друга
  function grid(v) {
    k = v; for (const q of ['part', 'drift', 'soft']) { drop(T[q]); T[q] = target(Math.ceil(W / k) + 2, Math.ceil(H / k) + 2); } cells = []; const all = Array.from({ length: k * k }, (_, i) => [i % k, i / k | 0]), wrap = d => { d = Math.abs(d); return Math.min(d, k - d); };
    while (all.length) { let best = 0, top = -1; all.forEach((c, i) => { const s = cells.length ? cells.reduce((a, q, t) => Math.min(a, (wrap(c[0] - q[0]) ** 2 + wrap(c[1] - q[1]) ** 2) * (1 + (cells.length - t) * .12)), 99) : 0; if (s > top) { top = s; best = i; } }); cells.push(all.splice(best, 1)[0]); } turn = 0;
  }

  // --- кадр
  let asked = 0;
  const wake = () => { if (!asked && gl) asked = requestAnimationFrame(loop); };
  function loop(now) {
    asked = 0; const alive = life.mode !== 'off' && life.speed > 0;
    if (alive && calm && now - tick < 1000 / rate() - 4) return wake();
    const gap = now - tick; tick = now; const busy = Galaxy.step ? Galaxy.step(Math.min(50, gap)) : false, quiet = calm; calm = alive && !busy && age >= Math.min(8, enough()) && now - start > 1300; stat.calm = calm;
    if (alive) { const d = Math.min(50, gap) / 1000 * life.speed * life.pace * Math.sqrt(Math.min(1.2, cam.dist / G.camera.dist)); if (life.mode === 'stars') life.time += d / life.path; else life.angle -= d; }
    if (gap < 400 && !quiet) { stat.gap = stat.gap * .92 + gap * .08; stat.worst = Math.max(stat.worst * .985, gap); gaps = gaps * .94 + gap * .06; }
    if (calm && quiet) weigh(); else render(); pace(quiet); if (busy || alive || age < enough() || now - start < 1300) wake(); else stat.worst = 0; if (Galaxy.watch) Galaxy.watch(stat);
  }
  // Пока движется только галактика, кадров ровно столько, чтобы звёзды плыли гладко, и не больше доли load времени видеокарты.
  function rate() {
    const [low, usual, top] = life.fps, d = cam.dist, slide = life.speed * life.pace * Math.sqrt(Math.min(1.2, d / G.camera.dist)) * Math.min(1.1, Math.hypot(cam.x, cam.z) + d * .4) * H / (2 * Math.tan(G.camera.fov * rad / 2) * d);
    const f = Math.min(top, Math.max(usual, slide / .2)); return Math.max(low, Math.min(f, cost ? life.load * 1000 / cost : f, document.hasFocus() ? f : low));
  }
  // Сколько стоит кадр: первые пять подряд, пока видеокарта ещё разогнана, потом изредка. Не тянет, и движение никто не включал: останавливаем.
  const px1 = new Uint8Array(4), wait = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); };
  function weigh() {
    if (costOf !== life.mode + W) { costOf = life.mode + W; cost = tries = heavy = 0; } if (++tries > 5 && tries % 40) return render();
    wait(); const t = performance.now(); render(); wait(); const ms = performance.now() - t; if (tries <= 5) cost = cost ? Math.min(cost, ms) : ms; heavy = heavy ? heavy * .7 + ms * .3 : ms; stat.cost = cost;
    if (!life.chosen && (tries === 5 && life.load * 1000 / cost < life.fps[0] || tries > 5 && heavy > 90)) { life.mode = 'off'; if (Galaxy.tired) Galaxy.tired(); }
  }
  // держим нагрузку на видеокарту ровной: сначала меняется то, за сколько кадров обновится вся картинка, и в самом конце чёткость
  let calm = false;
  function pace(quiet) {
    while (asks.length && gl.getQueryParameter(asks[0], gl.QUERY_RESULT_AVAILABLE)) { const q = asks.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!gl.getParameter(clock.GPU_DISJOINT_EXT) && ms > 0 && ms < 900) { spent = spent ? spent * .9 + ms * .1 : ms; stat.ms = spent; } }
    if (quiet && !spent || ++seen < 45) return; const ms = clock && spent ? spent : 0, hard = ms ? ms > 11 : gaps > 24, easy = ms && ms < 5 && gaps < 19;
    if (hard && k < 5) { grid(k + 1); seen = 0; } else if (hard && steps > 28) { steps -= 8; seen = 0; } else if (easy && steps < 44) { steps += 8; seen = -60; } else if (hard && q > .6 && (ms ? ms > 26 : gaps > 32)) { q = q > .9 ? .8 : .6; spent = 0; seen = 0; size(); } else if (easy && k > 3) { grid(k - 1); seen = -120; } else seen = 20;
  }
  const visible = (p, x, y, z, R) => { const w = [x - p.uEye[0], y - p.uEye[1], z - p.uEye[2]], d = dot(w, p.uZ); if (d < -R) return false; return Math.abs(dot(w, p.uX)) - p.uTan[0] * d < R * Math.hypot(1, p.uTan[0]) && Math.abs(dot(w, p.uY)) - p.uTan[1] * d < R * Math.hypot(1, p.uTan[1]); };
  function dots(s, p) {
    gl.bindVertexArray(null); if (s.M < 2) return gl.drawArrays(gl.TRIANGLES, 0, s.n * 3); const M = s.M, c = 2.8 / M; let a = -1, e = 0;
    const flush = () => { if (a >= 0 && e > a) gl.drawArrays(gl.TRIANGLES, a * 3, (e - a) * 3); a = -1; };
    for (let i = 0; i <= M * M; i++) { const on = i === M * M || visible(p, (i % M + .5) * c - 1.4, 0, ((i / M | 0) + .5) * c - 1.4, c * .71 + .11 + life.path / 2); if (on) { if (a < 0) a = s.from[i]; e = s.from[i + 1]; } else flush(); } flush();
  }
  function render() {
    const W0 = pose(), p = inDisk(W0), near2 = (a, b) => a && [a.uEye, a.uZ, a.uX].every((v, i) => { const q = [b.uEye, b.uZ, b.uX][i]; return Math.abs(v[0] - q[0]) + Math.abs(v[1] - q[1]) + Math.abs(v[2] - q[2]) < 2e-7; }), same = last && [p.uEye, p.uZ, p.uX].every((v, i) => { const q = [last.uEye, last.uZ, last.uX][i]; return Math.abs(v[0] - q[0]) + Math.abs(v[1] - q[1]) + Math.abs(v[2] - q[2]) < 2e-7; }), fresh = !past;
    const ask = clock && asks.length < 4 ? gl.createQuery() : null; if (ask) gl.beginQuery(clock.TIME_ELAPSED_EXT, ask);
    const C = G.color, w = G.power; if (fresh) { age = 0; turn = 0; } else if (!same) age = Math.min(age, near2(lastW, W0) ? 9 : 1);
    const drift = !same && near2(lastW, W0); lastW = W0;
    if (age < enough() || !same) {
      const cell = cells[turn], cyc = Math.floor(frame / (k * k)), out = past === T.a ? T.b : T.a, q = last || p, near = last ? Math.abs(Math.log(p.uEye[1] / q.uEye[1])) : 0;
      draw(P.march, T.part, { ...p, uNoise: tex.uNoise, uMap: tex.uMap, uNeb: tex.uNeb, uJit: [frame * .754877 % 1 - .5, frame * .569840 % 1 - .5], uCell: cell, uSize: [W, H], uK: k, uTurn: cyc % 1024 * .61803399 % 1, uPix: 2 * p.uTan[1] / H, uSteps: steps,
        cCore: C.core, cOld: C.old, cGas: C.gas, cBright: C.gasBright, cDeep: C.gasDeep, cDust: C.dust, pCoreR: w.coreSize, pCore: w.core, pOld: w.old, pGas: w.gas, pDust: w.dust, pErode: w.erode, pNeb: w.nebula });
      const j = { ...p, uEye0: q.uEye, uX0: q.uX, uY0: q.uY, uZ0: q.uZ, uNew: T.part, uPast: past || (out === T.a ? T.b : T.a), uCell: cell, uSize: [W, H], uK: k, uMode: fresh ? 0 : same ? 1 : 2 }, share = fresh || age > 2 && !drift ? 0 : drift ? .03 : same ? .25 / (age + 1) : .25;
      if (share) { draw(P.drift, T.drift, j); draw(P.calm, T.soft, { uT: T.drift, uD: [1 / T.drift.w, 0] }); draw(P.calm, T.drift, { uT: T.soft, uD: [0, 1 / T.drift.h] }); } draw(P.join, out, { ...j, uDrift: T.drift, uShare: share, uAlpha: same || drift ? 1 / (age + 1) : Math.min(.65, .45 + near * 8) });
      frame++; if (++turn >= k * k) { turn = 0; age++; } past = out; last = p;
    }
    draw(P.scene, T.scene, { ...W0, uVol: past, uHaze: tex.uHaze, cDust: C.dust, cHaze: C.haze, pHaze: w.haze });
    if (Galaxy.lite) { if (ask) { gl.endQuery(clock.TIME_ELAPSED_EXT); asks.push(ask); } if (Galaxy.lite > 1) return; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const o = { ...p, uVol: past, cDust: C.dust, cYoung: C.starYoung, cOld: C.starOld, uQ: H / 1440, uGain: w.stars, uD0: G.camera.dist };
    o.uSize = [W, H]; set(P.star, { ...o, ...W0, uStars: star.back, uFar: 1, uPath: 0 }); dots(star.back, W0); set(P.star, { ...o, uStars: star.disk, uFar: 0, uPath: life.path, uFlow: life.time % 1 }); dots(star.disk, p);
    set(P.far, { ...o, ...W0 }); gl.bindVertexArray(star.far.v); gl.drawArrays(gl.POINTS, 0, star.far.n); gl.disable(gl.BLEND);
    let src = T.scene; for (const i of [1, 2, 3]) { const a = T[`g${i}x`], b = T[`g${i}y`]; draw(P.down, a, { uT: src, uD: [1 / src.w, 1 / src.h] }); draw(P.blur, b, { uT: a, uD: [1 / a.w, 0] }); draw(P.blur, a, { uT: b, uD: [0, 1 / b.h] }); src = a; }
    draw(P.glow, T.glow, { uB1: T.g1x, uB2: T.g2x, uB3: T.g3x });
    const f = Math.min(1, (performance.now() - start) / 1100); draw(P.final, null, { uT: T.scene, uGlow: T.glow, uExp: w.exposure, uSat: w.saturation, uFade: f * f * (3 - 2 * f) }); if (ask) { gl.endQuery(clock.TIME_ELAPSED_EXT); asks.push(ask); }
  }
  const card = () => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); };
  return { life, grid, init, cam, pose, hit, where, project, home, wake, render, card, step: null, watch: null, get data() { return G; }, get done() { return age >= enough(); }, get info() { return { age, k, steps, q, W, H, fps: rate(), stars: star && star.disk.n }; }, settle(c = enough()) { start = -1e5; for (let i = 0; i < c * k * k; i++) render(); gl.finish(); } };
})();
