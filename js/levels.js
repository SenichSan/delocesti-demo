// Три уровня карты и переход между ними. Город и планета рисуют эти слова сами, на своём холсте; галактика и клавиатура берут их ссылками отсюда.
const LEVELS = {
  list: [['galaxy', 'Галактика', 'galaxy.html'], ['planet', 'Планета', 'planet.html'], ['city', 'Город', 'city.html']],
  // в редакторе уровни не показываем: там город и планету переключают кнопки сверху
  off: () => window.top !== window || !!document.getElementById('globe'),
  go(k) { location.href = this.list.find(q => q[0] === k)[2]; },
  links() {
    const n = document.getElementById('levels'); if (!n || this.off()) return;
    n.append(...this.list.map(([k, t, u]) => { const on = k === n.dataset.here, a = Object.assign(document.createElement(on ? 'span' : 'a'), { textContent: t }); if (on) a.setAttribute('aria-current', 'page'); else a.href = u; return a; }));
  }
};
LEVELS.links();
