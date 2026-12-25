// Цвет тремя ползунками: тон в градусах, сочность и свет от 0 до 1. Общий для планеты и редактора.
const HSL = {
  hex(h, s, l) { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); },
  // у серого тона нет, поэтому прежний передают вторым
  from(hex, was = 0) { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(...c), m = Math.min(...c), d = M - m, l = (M + m) / 2; return [d ? 60 * (M === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4) : was, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; },
  // ручки: подпись, предел и цвет полоски в каждой точке
  rows: [['Тон', 359.9, (v, i) => HSL.hex(i * 359.9, Math.max(.35, v[1]), Math.min(.7, Math.max(.4, v[2])))], ['Сочность', 1, (v, i) => HSL.hex(v[0], i, v[2])], ['Свет', .9, (v, i) => HSL.hex(v[0], v[1], i * .9)]]
};
