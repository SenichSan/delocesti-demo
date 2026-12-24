// Экран игрока: разметка лежит в screen.html, данные отдаёт renderVals() из app.js.
//   {{ путь }}                       подставить значение
//   <sc-if value="{{ x }}">          показать, если x есть
//   <sc-for list="{{ xs }}" as="x">  повторить для каждого
// Шаблон разбирается один раз, дальше React меняет только то, что изменилось.
class View extends React.Component {
  renderVals() { return {}; }
  render() { return this.constructor.screen(this.renderVals()); }

  // this.state меняется сразу, а не после перерисовки: код в app.js читает его сразу после setState
  setState(change, done) {
    const next = typeof change === 'function' ? change(this.state, this.props) : change;
    if (next) this.state = { ...this.state, ...next };
    super.setState(next, done);
  }

  // разметка лежит в screen.html, данные в data/. Когда приходит и то и другое, экран появляется
  static async start(Screen, root, ready) {
    const get = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r; };   // правки с сайта видны сразу, а не через десять минут
    try {
      const page = document.getElementById('screen'), [html] = await Promise.all([page ? page.innerHTML : get('screen.html').then(r => r.text()), DATA.load(u => get(u).then(r => r.json()))]); if (ready) await ready();
      const t = document.createElement('template'); t.innerHTML = html.replace(/\son(?=[A-Z]\w*=")/g, ' on-');   // иначе защита страницы примет обработчики за чужой код
      Screen.screen = View.compile(t.content); ReactDOM.createRoot(root).render(React.createElement(Screen));
    } catch (e) { console.error(e); root.textContent = 'Игра не загрузилась. Проверьте соединение и обновите страницу.'; }
  }

  static compile(parent) {
    const parts = [...parent.childNodes].map(View.node).filter(Boolean);
    return scope => React.createElement(React.Fragment, null, ...parts.map(part => part(scope)));
  }

  static node(n) {
    if (n.nodeType === Node.TEXT_NODE) return n.data ? View.value(n.data) : null;
    if (n.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = n.localName;
    if (tag === 'sc-if') { const test = View.value(n.getAttribute('value')), body = View.compile(n); return scope => (test(scope) ? body(scope) : null); }
    if (tag === 'sc-for') {
      const list = View.value(n.getAttribute('list')), name = n.getAttribute('as'), body = View.compile(n);
      return scope => (list(scope) || []).map((item, i) => { const inner = Object.create(scope); inner[name] = item; return React.createElement(React.Fragment, { key: i }, body(inner)); });
    }
    const props = [...n.attributes].filter(a => !a.name.startsWith('hint-')).map(a => [View.prop(a.name), a.name === 'style' ? View.style(a.value) : View.value(a.value)]);
    const kids = [...n.childNodes].map(View.node).filter(Boolean);
    return scope => { const p = {}; for (const [key, get] of props) p[key] = get(scope); return React.createElement(tag, p, ...kids.map(kid => kid(scope))); };
  }

  // имена атрибутов HTML в том виде, в каком их ждёт React
  static prop(name) { if (name.startsWith('on-')) name = 'on' + name.slice(3); return View.names[name] || (/^(aria|data)-/.test(name) ? name : name.replace(/-(\w)/g, (_, c) => c.toUpperCase())); }

  static value(text) {
    const whole = /^\s*\{\{\s*([\w.]+)\s*\}\}\s*$/.exec(text);
    if (whole && text.trim() === text) { const path = whole[1].split('.'); return scope => View.look(scope, path); }
    if (!text.includes('{{')) return () => text;
    const bits = text.split(/\{\{\s*([\w.]+)\s*\}\}/).map((bit, i) => (i % 2 ? bit.split('.') : bit));
    return scope => bits.map((bit, i) => (i % 2 ? View.look(scope, bit) ?? '' : bit)).join('');
  }

  static look(scope, path) { let v = scope; for (const key of path) { if (v == null) return undefined; v = v[key]; } return v; }

  static style(text) {
    const css = {};
    for (const rule of text.split(';')) { const at = rule.indexOf(':'); if (at < 0) continue; const key = rule.slice(0, at).trim(); css[key.startsWith('--') ? key : key.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = rule.slice(at + 1).trim(); }
    return () => css;
  }
}
View.names = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', onclick: 'onClick', onchange: 'onChange', oninput: 'onInput', onkeydown: 'onKeyDown', onsubmit: 'onSubmit', onfocus: 'onFocus', onblur: 'onBlur' };
