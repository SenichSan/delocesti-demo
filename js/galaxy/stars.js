// Звёзды. Россыпь следует за рукавами: map(x, z) отдаёт силу рукава в этой точке.
function makeStars(G, map) {
  let s = 0x9e3779b9 ^ G.seed;
  const rnd = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.2831853 * rnd());
  const sat = x => x < 0 ? 0 : x > 1 ? 1 : x, ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const Y = G.color.starYoung, O = G.color.starOld, rad = Math.PI / 180, ang = (a, r) => a.phase * rad + Math.log(r / .16) / Math.tan(a.pitch * rad);
  const buf = max => { const f = new Float32Array(max * 7); let n = 0; return { put(x, y, z, k, b, r, stay = 0) { if (n >= max) return; const i = n++ * 7; f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = k; f[i + 4] = b; f[i + 5] = r; f[i + 6] = stay; }, pack(M) {
    // M×M клеток, последняя группа: всё, что висит высоко над диском
    const id = new Uint16Array(n), size = new Uint32Array(M * M + 2), at = q => Math.min(M - 1, Math.max(0, (q / 2.8 + .5) * M | 0));
    for (let i = 0; i < n; i++) { const o = i * 7, c = M > 1 && Math.abs(f[o + 1]) < .11 ? at(f[o + 2]) * M + at(f[o]) : M * M; id[i] = c; size[c + 1]++; }
    for (let i = 1; i < size.length; i++) size[i] += size[i - 1]; const pos = size.slice(), out = new ArrayBuffer(n * 16), s16 = new Int16Array(out), u16 = new Uint16Array(out), f32 = new Float32Array(out), u8 = new Uint8Array(out);
    for (let i = 0; i < n; i++) { const o = i * 7, q = pos[id[i]]++; for (let a = 0; a < 3; a++) s16[q * 8 + a] = Math.round(f[o + a] / 1.4 * 32767); s16[q * 8 + 3] = Math.round(Math.min(7.9, f[o + 5]) / 8 * 32767); f32[q * 4 + 2] = f[o + 4]; u8[q * 16 + 12] = Math.round(sat(f[o + 3]) * 255); u8[q * 16 + 13] = f[o + 6]; }
    return { data: out, n, M, from: size }; } }; };
  const D = buf(1000000), T = 6.2831853;

  for (let n = 0; n < 120000; n++) { // ядро
    const r = G.power.coreSize * 1.5 * Math.pow(rnd(), 1.3) * (1 + .5 * Math.abs(gauss())), c = 2 * rnd() - 1, q = Math.sqrt(1 - c * c), t = T * rnd();
    D.put(r * q * Math.cos(t), r * c * .6, r * q * Math.sin(t), 0, .022 * Math.pow(rnd() + 1e-5, -.4), 1);
  }
  const A = G.arms, pick = p => A[Math.floor(p * A.length)];
  for (let n = 0; n < 240; n++) { // рассеянные скопления
    const a = pick(rnd()), r = a.from * 1.1 + (a.to - a.from * 1.1) * rnd(), t = ang(a, r) + gauss() * .66 * a.width / (r + .1), x = r * Math.cos(t), z = r * Math.sin(t); if (map(x, z) < .25) continue;
    const R0 = .004 + .012 * rnd() ** 2, k = 14 + 70 * rnd() * rnd(), c = .35 + .65 * rnd();
    for (let i = 0; i < k; i++) { const q = R0 * (.25 + Math.abs(gauss())), m = Math.min(40, Math.pow(rnd() + 1e-4, -.7)); D.put(x + gauss() * q, gauss() * .006, z + gauss() * q, c, .055 * m, 1.05 + .07 * Math.sqrt(m), 1); }
  }
  for (let n = 0; n < 60; n++) { // молодые звёзды вдоль гребня рукава
    const a = pick(rnd() * rnd()), r = a.from * 1.4 + (a.to * .95 - a.from * 1.4) * Math.sqrt(rnd()), t = ang(a, r) + gauss() * .25 * a.width / (r + .1), x = r * Math.cos(t), z = r * Math.sin(t), q = t + 1.5708 - a.pitch * rad, ca = Math.cos(q), sa = Math.sin(q), R0 = .012 + .022 * rnd(), k = 50 + 150 * rnd(), c = .7 + .3 * rnd();
    for (let i = 0; i < k; i++) { const g = gauss(), u = R0 * 1.44 * g * Math.abs(g), w = R0 * .6 * gauss(), m = Math.min(45, Math.pow(rnd() + 1e-4, -.62)); D.put(x + u * ca - w * sa, gauss() * .008, z + u * sa + w * ca, c, .05 * m * a.power, 1 + .06 * Math.sqrt(m), 1); }
  }
  for (let n = 0; n < 34; n++) { // шаровые скопления над диском
    const r = .25 + .95 * rnd(), t = T * rnd(), y = gauss() * .16, k = 90 + 160 * rnd(), R0 = .0022 + .0035 * rnd();
    for (let i = 0; i < k; i++) { const q = R0 * Math.pow(rnd(), .9) * 1.6; D.put(r * Math.cos(t) + gauss() * q, y + gauss() * q, r * Math.sin(t) + gauss() * q, 0, .028 * Math.pow(rnd() + 1e-3, -.4), 1, 1); }
  }
  for (let n = 0; n < 420; n++) { // отдельные яркие
    const r = .15 + .95 * Math.sqrt(rnd()), t = T * rnd(), x = r * Math.cos(t), z = r * Math.sin(t); if (rnd() > .06 + map(x, z)) continue;
    const m = Math.pow(rnd() + 1e-3, -.6); D.put(x, .012, z, rnd(), .9 * m, 1.25 + .12 * Math.sqrt(m));
  }
  for (let n = 0; n < 1250000; n++) { // диск
    const r = -.27 * Math.log(rnd() * rnd() + 1e-9) * .75; if (r > 1.22) continue;
    const t = T * rnd(), x = r * Math.cos(t), z = r * Math.sin(t), g = map(x, z); if (rnd() > .10 + .95 * g) continue;
    const m = Math.min(90, Math.pow(rnd() + 1e-7, -.55));
    D.put(x, gauss() * (.012 + .02 * (1 - sat(g))), z, sat((.38 + g * 1.1) * ss(.10, .42, r) + .35 * (rnd() - .5)), .0062 * 2.7 * m * (.55 + .8 * g), 1 + .035 * Math.sqrt(m));
  }
  // дальний фон: направления, а не места. Камера смотрит только вниз, верх не нужен
  const B = buf(90000), cl = Array.from({ length: 260 }, () => { const y = -rnd(), t = T * rnd(), q = Math.sqrt(1 - y * y); return [q * Math.cos(t), y, q * Math.sin(t), .02 + .10 * rnd()]; });
  for (let n = 0; n < 90000; n++) {
    let y = -rnd() * 1.02 + .02, t = T * rnd(), q = Math.sqrt(1 - y * y), v = [q * Math.cos(t), y, q * Math.sin(t)];
    if (n % 3 === 0) { const c = cl[Math.floor(rnd() * cl.length)]; v = [c[0] + gauss() * c[3], c[1] + gauss() * c[3], c[2] + gauss() * c[3]]; const l = Math.hypot(...v); v = v.map(e => e / l); }
    const m = Math.min(60, Math.pow(rnd(), -.62)); B.put(...v, rnd(), .05 * m, 1.03 + .083 * Math.sqrt(m));
  }
  const far = []; for (let n = 0; n < 240; n++) { const y = -rnd(), t = T * rnd(), q = Math.sqrt(1 - y * y), k = rnd() * .6; far.push(q * Math.cos(t), y, q * Math.sin(t), ...[0, 1, 2].map(i => O[i] + (Y[i] - O[i]) * k), 2 + 7 * rnd() ** 3, rnd() * 6.28, .25 + .6 * rnd(), .01 + .03 * rnd()); }
  return { disk: D.pack(14), back: B.pack(1), far: new Float32Array(far) };
}
