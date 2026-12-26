// Что можно менять и как это назвать по-русски. Панель свойств строится из этого списка.
// Поле: [ключ, подпись, вид поля, настройки]. Чтобы в редакторе появилась новая ручка, её добавляют сюда.
const SCHEMA = (() => {
  const num = (k, t, lo, hi, st, o) => [k, t, 'num', { lo, hi, st, ...o }], px = (k, t, hi, o) => num(k, t, 0, hi, .2, o), part = (k, t, o) => num(k, t, 0, 1, .02, o), km = (k, t, hi, st = .1, o) => num(k, t, 0, hi, st, { unit: 'км', ...o });
  const text = (k, t, o) => [k, t, 'text', o], area = (k, t, o) => [k, t, 'area', o], color = (k, t, o) => [k, t, 'color', o], dash = (k, t, o) => [k, t, 'dash', o], bool = (k, t, o) => [k, t, 'bool', o], sel = (k, t, list, o) => [k, t, 'sel', { list, ...o }], icon = (k, t) => [k, t, 'icon'];
  const night = { night: true };
  const COLORS = { own: 'Союз', foe: 'Карст', tech: 'Приборы', draft: 'Черновик' }, SIDES = [['own', 'Союза Вереси'], ['foe', 'Директории Карст']];
  // hue: обычный цвет. color: цвет линии, можно взять цвет стороны или свой. pow: сила, 1 это как задумано
  const hue = (k, t, o) => color(k, t, { own: true, ...o }), pow = (k, t, hi = 2, o) => num(k, t, 0, hi, .05, o);
  const GENDER = [[0, 'он: батальон дошёл'], [1, 'она: рота дошла'], [2, 'они: шагоходы дошли']];
  const glow = [px('halo', 'Тёмный кант', 12), px('glow', 'Сияние', 30), part('glowAlpha', 'Сила сияния')], wall = [color('color', 'Цвет'), px('width', 'Толщина', 10), px('tooth', 'Длина зубцов', 30), px('band', 'Ширина подложки', 40), part('bandAlpha', 'Плотность подложки'), px('back', 'Пунктир в тылу', 6), hue('haloColor', 'Цвет канта'), px('halo', 'Ширина канта', 14), part('builtAlpha', 'Плотность построенного')];
  const hex = [hue('color', 'Цвет днём'), part('alpha', 'Заметность днём'), hue('nightColor', 'Цвет ночью', night), part('nightAlpha', 'Заметность ночью', night)];

  const LINES = {
    route: [color('color', 'Цвет'), px('width', 'Толщина', 12), dash('dash', 'Пунктир черновика'), num('run', 'Бег пунктира', 0, 60, 1), ...glow, px('tip', 'Стрелка', 40), px('dot', 'Точка поворота', 14), px('nextWidth', 'Линия к курсору', 8), dash('nextDash', 'Пунктир к курсору')],
    strike: [color('color', 'Цвет'), px('width', 'Ширина ближнего удара', 60), px('arcWidth', 'Ширина дальнего удара', 60), part('draftAlpha', 'Плотность черновика'), num('arc', 'Высота дуги', 0, 3, .05), px('groundWidth', 'Толщина следа на земле', 8), part('groundAlpha', 'Плотность следа'), dash('groundDash', 'Пунктир следа'), px('gapFrom', 'Отступ от отряда', 80, { st: 1 }), px('gapTo', 'Отступ от цели', 80, { st: 1 })],
    aim: [color('color', 'Цвет'), px('width', 'Толщина', 8), px('radius', 'Размер', 60, { st: 1 })],
    area: [color('color', 'Цвет'), px('width', 'Толщина', 10), dash('dash', 'Пунктир черновика'), num('run', 'Бег пунктира', 0, 60, 1), ...glow, part('fill', 'Заливка'), px('icon', 'Знак в середине', 50, { st: 1 })],
    fort: [...wall, km('radius', 'Радиус вне города', 1.5, .02)],
    trench: wall,
    bar: [color('color', 'Цвет'), px('width', 'Толщина', 12), px('halo', 'Тёмный кант', 14), px('gap', 'Между ежами', 40), px('half', 'Ширина ежа', 20), px('height', 'Высота ежа', 20)],
    draft: [color('color', 'Цвет'), px('width', 'Толщина', 8), dash('dash', 'Пунктир'), num('run', 'Скорость', 0, 80, 1)],
    ring: [color('color', 'Цвет'), px('width', 'Толщина', 8), dash('dash', 'Пунктир'), num('run', 'Скорость', 0, 60, 1), part('alpha', 'Заметность'), num('radius', 'Размер от отряда', .6, 4, .02)],
    thread: [hue('color', 'Цвет'), px('width', 'Толщина', 8), hue('haloColor', 'Цвет канта днём'), px('halo', 'Кант днём', 16), part('haloAlpha', 'Плотность канта днём'), hue('nightHaloColor', 'Сияние ночью', night), px('nightHalo', 'Ширина сияния ночью', 30, night), part('nightHaloAlpha', 'Сила сияния ночью', night), num('cabin', 'Размер кабины', 0, 4, .1)],
    front: [num('width', 'Толщина', 0, 14, .1), num('height', 'Высота стены днём', 0, 300, 2, { unit: 'м' }), num('nightHeight', 'Высота стены ночью', 0, 300, 2, { unit: 'м', ...night })],
    hexCity: hex, hexBig: hex, contour: hex
  };
  const SIDE = [hue('core', 'Главный цвет'), hue('deep', 'Сияние и подложка'), hue('hot', 'Выбранное и вспышка'), hue('text', 'Подписи'), hue('sign', 'Значки мест')];
  const MARKS = {
    unit: [px('size', 'Размер эмблемы', 80, { lo: 10, st: 1 }), px('label', 'Размер имени', 30, { lo: 8, st: .5 }), km('labelFrom', 'Имя видно с расстояния', 40, 1)],
    place: [px('size', 'Размер вблизи', 30), px('sizeFar', 'Размер в середине', 30), px('dot', 'Ромб издалека', 14), km('signFrom', 'Значок вместо ромба с', 40, .5), km('from', 'Видно с расстояния', 40, 1), px('label', 'Размер имени', 30, { lo: 8, st: .5 }), km('nameFrom', 'Имя видно с расстояния', 40, .5)],
    label: [px('city', 'Размер: город', 50, { lo: 8, st: .5 }), px('small', 'Размер: остальное', 40, { lo: 8, st: .5 }), hue('cityColor', 'Цвет: город'), hue('color', 'Цвет: посёлки и районы'), hue('waterColor', 'Цвет: вода'), hue('reliefColor', 'Цвет: рельеф')],
    planet: [px('army', 'Размер армии', 60, { lo: 6, st: .5 }), px('ring', 'Кольцо опорного места', 60, { lo: 6, st: .5 }), px('place', 'Значок места', 24), px('dot', 'Ромб издалека', 14), num('fleet', 'Размер эскадры', .2, 2, .02), px('title', 'Имя опорного места', 30, { lo: 8, st: .5 }), px('label', 'Остальные имена', 26, { lo: 8, st: .5 }), hue('labelColor', 'Цвет имён')],
    line: [px('width', 'Толщина линий в значках', 5, { st: .1 })]
  };
  const SKY = {
    day: [hue('haze', 'Дымка и горизонт'), part('fog', 'Сила дымки'), hue('cloud', 'Облака'), hue('cloudShade', 'Тень облаков'), part('clouds', 'Плотность облаков'), part('mute', 'Приглушённость', { help: '0: живые цвета земли, 1: тёмный пульт' }), part('tintOwn', 'Окраска наших гексов'), part('tintFoe', 'Окраска гексов противника'), part('tintFight', 'Окраска боя'), num('change', 'Смена дня и ночи', 0, 10, .1, { unit: 'с' })],
    night: [hue('haze', 'Дымка и горизонт'), part('fog', 'Сила дымки'), hue('cloud', 'Темнота над неизвестным'), hue('cloudShade', 'Её тень'), part('clouds', 'Плотность темноты'), hue('streetOwn', 'Улицы наши'), hue('streetFoe', 'Улицы противника'), hue('streetIdle', 'Улицы ничьи'), pow('street', 'Яркость улиц', 3), hue('warm', 'Отблеск огней'), hue('carFront', 'Фары'), hue('carBack', 'Габариты'), pow('traffic', 'Сколько машин', 3), hue('air', 'Огни аэродрома'), hue('beacon', 'Маяки на башнях'), hue('fire', 'Пожары'), hue('flash', 'Вспышки боя'), pow('war', 'Сила боя', 3), pow('frontDark', 'Темнота у фронта', 3), part('mute', 'Приглушённость'), hue('unknown', 'Неизвестное'), hue('land', 'Земля'), hue('sea', 'Море'), hue('shore', 'Берег')],
    planet: [hue('low', 'Тени и море'), hue('mid', 'Суша'), hue('high', 'Горы и лёд'), hue('lamp', 'Огни городов'), pow('lamps', 'Яркость огней', 3), hue('air', 'Атмосфера', { tone: true }), part('tint', 'Окраска владений')],
    // те же шесть ползунков открываются значком на карте: lightbox.js
    light: [part('side', 'Цвет сторон', { st: .01, help: '0: свет одинаковый у всех, 1: чья земля, видно сразу' }), part('signs', 'Вывески', { st: .01 }), part('boards', 'Билборды', { st: .01 }), part('lamps', 'Фонари', { st: .01 }), part('windows', 'Окна', { st: .01 }), part('dark', 'Темнота у врага', { st: .01 })],
    war: [pow('heat', 'Обстрелы', 3, { help: 'Как часто бьют. 0: тишина' }), num('depth', 'Как глубоко гаснет город', .3, 5, .1, { unit: 'км' }), pow('outage', 'Отключения света', 3), pow('gunfire', 'Вспышки стрельбы', 3), pow('tracers', 'Трассеры', 3), pow('fires', 'Пожары', 3), pow('smoke', 'Дым', 3), hue('tracer', 'Цвет трассеров'), hue('smokeDay', 'Дым днём'), hue('smokeNight', 'Дым ночью')]
  };
  const LENS = [pow('bend', 'Выпуклость'), pow('edge', 'Размытые края', 3), pow('glow', 'Свечение', 3), pow('lines', 'Строки развёртки', 3), pow('grain', 'Зерно', 4), pow('shade', 'Тёмные края', 2), px('step', 'Шаг сетки', 200, { lo: 20, st: 1 }), hue('grid', 'Цвет сетки'), pow('net', 'Сила сетки', 3)];
  const GLASS = { city: [...LENS, pow('nightNet', 'Сетка ночью', 3), part('dayLight', 'Светится сама карта днём'), part('nightLight', 'Светится сама карта ночью')], planet: LENS };
  const SCREEN = {
    text: [hue('ink', 'Основной текст'), hue('dim', 'Тихий текст'), hue('warn', 'Предупреждения'), hue('dead', 'Руины'), hue('halo', 'Подложка под буквами'), part('haloAlpha', 'Плотность подложки'), hue('barOwn', 'Плашка: наше'), hue('barFoe', 'Плашка: противник'), hue('barFight', 'Плашка: бой'), part('barAlpha', 'Плотность плашки')],
    frame: [hue('top', 'Металл сверху'), hue('middle', 'Металл в середине'), hue('bottom', 'Металл снизу'), hue('corner', 'Уголки'), hue('plate', 'Пластины'), hue('edge', 'Кромка'), hue('lamp', 'Лампы'), hue('cross', 'Крестики на стекле'), hue('button', 'Кнопка хода'), hue('stripe', 'Полосы на кнопке')]
  };
  // земля: ручки описаны в look.js рядом с тем, что они меняют
  const LAND = Object.fromEntries(SETUP.map(g => [g.id, g.rows.map(([k, t, lo, hi, st]) => lo === undefined ? hue(k, t) : num(k, t, lo, hi, st))]));
  const PHOTOS = [['city', 'Ульрихель с высоты'], ['nit', 'Нить'], ['dom', 'Дом Союза'], ['stn', 'Вокзал'], ['port', 'Порт'], ['fly', 'Эстакада'], ['power', 'Электростанция'], ['fuel', 'Топливный порт'], ['fort', 'Крепость'], ['hosp', 'Госпиталь'], ['metro', 'Депо метро'], ['desal', 'Опреснитель'], ['stad', 'Стадион'], ['tv', 'Телебашня'], ['arms', 'Арсенал'], ['comm', 'Узел связи'], ['aero', 'Аэродром'], ['drone', 'Завод дронов'], ['fac', 'Завод'], ['dam', 'Плотина'], ['bridge', 'Мост'], ['relay', 'Ретранслятор'], ['karst', 'Карст'], ['solenaya', 'Солёная'], ['tihiy', 'Порт Тихий'], ['verhnyaya', 'Верхняя'], ['zastava', 'Застава'], ['pass', 'Перевал'], ['ridge', 'Хребет'], ['crater', 'Кратер'], ['salt', 'Соляная падь'], ['forest', 'Лес'], ['sea', 'Море'], ['gulf', 'Залив'], ['veres', 'Река']];
  const PLANET = {
    places: [text('name', 'Название'), area('say', 'Что о нём сказать'), icon('icon', 'Значок'), sel('photo', 'Снимок', PHOTOS), bool('big', 'Опорное: кольцо и крупное имя')],
    armies: [text('name', 'Название'), sel('side', 'Чья', SIDES), num('force', 'Сила', 0, 100, 1)],
    fleets: [text('name', 'Название'), num('load', 'Армий на борту', 0, 9, 1)],
    landings: [text('name', 'Название'), num('radius', 'Радиус', 1, 40, .5, { unit: '°', help: 'Внутри круга в начале игры землю держит Карст. В игре круг не виден' })],
    rules: [num('go', 'Армия проходит за ход', 0, 90, 1, { unit: '°', help: '1° это 111 км' }), num('drop', 'Эскадра высаживает не дальше', 0, 90, 1, { unit: '°' }), num('shift', 'Эскадра проходит за ход', 0, 180, 1, { unit: '°' }), num('clash', 'Сражение начинается ближе', 0, 30, .1, { unit: '°' }), num('landing', 'Сила высаженной армии', 1, 100, 1), num('win', 'Победитель теряет', 0, 100, 1), num('lose', 'Проигравший теряет', 0, 100, 1)]
  };
  const unitKind = [text('name', 'Название вида'), icon('icon', 'Значок'), area('what', 'Кто это', { help: '{range} превратится в дальность стрельбы из правил' })];
  const unitRules = [km('see', 'Видит', 12), km('go', 'Проходит за ход', 30, .5), km('range', 'Стреляет на', 30, .5, { help: '0: стрелять издалека не умеет' }), bool('take', 'Занимает гексы'), bool('hold', 'Держит оборону'), bool('fight', 'Ходит в атаку'), bool('build', 'Строит и сносит'), bool('fly', 'Летает'), bool('quiet', 'Проходит незаметно')];
  const placeKind = [text('name', 'Название'), icon('icon', 'Значок'), area('what', 'Что это'), area('give', 'Что даёт'), area('dead', 'Текст после сноса'), text('at', 'Где: «у…»'), text('to', 'Куда: «к…»'), text('acc', 'Снести что?'), km('lift', 'Высота значка над землёй', 1, .01), km('radius', 'Радиус сноса', 1.5, .02), ['ruin', 'Завал', 'nums', { parts: [['ширина, км', 0, 2, .02], ['глубина, км', 0, 2, .02], ['обломков', 0, 200, 5]], empty: [.2, .2, 40] }],
    sel('effect', 'При сносе', [['', 'обычные руины'], ['span', 'рушится пролёт дороги'], ['station', 'закрывается железная дорога'], ['cranes', 'падают краны'], ['runway', 'полоса в воронках'], ['works', 'рушится цех'], ['mast', 'падает мачта']]), area('keep', 'Почему сносить нельзя', { help: 'Пусто: сносить можно' })];
  return {
    colors: COLORS, sides: SIDE, lines: LINES, marks: MARKS, sky: SKY, glass: GLASS, screen: SCREEN, land: LAND, planet: PLANET, unitKind, unitRules, placeKind,
    icon: [text('name', 'Название')],
    unit: [text('name', 'Название'), text('short', 'Имя на карте'), sel('gender', 'Склонять как', GENDER)],
    enemy: [text('name', 'Название'), area('what', 'Что о нём известно'), text('acc', 'Атаковать кого?'), sel('gender', 'Склонять как', GENDER), km('reach', 'Замечает нас с', 3, .02, { none: .8 })],
    seen: [text('src', 'Кто увидел'), num('c', 'Уверенность из 10', 1, 10, 1)],
    place: [sel('side', 'Чьё в начале игры', [['own', 'Союза'], ['foe', 'Директории']]), bool('city', 'Стоит в городе', { help: 'В городе хозяина решает гекс под местом' })],
    label: [text('text', 'Надпись'), sel('type', 'Вид надписи', [['c1', 'город'], ['c2', 'посёлок'], ['c3', 'урочище, район'], ['r', 'рельеф'], ['w', 'вода']]), bool('small', 'Мелкая'), bool('foe', 'Земля противника'), km('min', 'Видна с расстояния от', 40, .5), km('max', 'Видна с расстояния до', 99, 1), text('to', 'Куда: «к…»'), text('at', 'Где: «у…»')],
    order: [text('name', 'На кнопке'), text('one', 'Отряд что делает'), text('many', 'Отряды что делают')], orderAsk: [text('ask', 'Вопрос')],
    common: [['sight/city', 'В городе видно не дальше', 'num', { lo: 0, hi: 6, st: .05, unit: 'км' }], ['capture', 'Отряд занимает гексы вокруг', 'num', { lo: 0, hi: 1.5, st: .05, unit: 'км' }], ...[['city', 'в городе'], ['field', 'вне города']].flatMap(([k, t]) => ['дронами', 'дозором', 'с орбиты'].map((n, i) => ['recon/' + k + '/' + i, `Разведка ${n} ${t}`, 'num', { lo: 0, hi: 5, st: .05, unit: 'км' }]))],

    // готовые виды земли: что поменять против исходного
    looks: [['Сочное лето', { 'meadow.tint': '#7f9a5a', 'meadow.tint2': '#a3ae72', 'meadow.dry': .36, 'forest.tint': '#3b5a30', 'trees.tint': '#4f7434', 'trees.tint2': '#36583c', 'light.color': 1.06 }],
      ['Сухое лето', { 'meadow.tint': '#a89f6e', 'meadow.tint2': '#c9b684', 'meadow.dry': .62, 'forest.tint': '#525a38', 'trees.tint': '#6f7440', 'trees.tint2': '#4a5a41', 'fields.c1': '#a39a5c', 'fields.c4': '#b5a96c', 'light.warm': .45 }],
      ['Осень', { 'meadow.tint': '#97915f', 'meadow.tint2': '#b59c68', 'meadow.dry': .55, 'forest.tint': '#7a5a30', 'trees.tint': '#b0702c', 'trees.tint2': '#46563a', 'fields.c1': '#8f7f52', 'fields.c4': '#a48f5c', 'light.warm': .5 }]],
    // образцы линий: куда смотреть и что нарисовать, чтобы правку было видно сразу
    samples: (() => {
      const a = [12.0, 14.0], pts = (x, z) => [[x, z], [x + .5, z - .35], [x + 1.25, z - .1]], two = f => [f(0, false), f(1, true)];
      const near = { x: 12.85, z: 14.65, d: 5, p: 50, y: 0 };
      return {
        route: { cam: near, shapes: two((i, draft) => ({ k: 'route', pts: pts(a[0], a[1] + .35 + i * .6), draft })) },
        strike: { cam: near, shapes: [...two((i, draft) => ({ k: 'strike', a: [12.0, 14.2 + i * .75], b: [13.2, 13.9 + i * .75], draft })), { k: 'strike', a: [11.7, 14.95], b: [13.2, 15.2], arc: true }] },
        aim: { cam: near, shapes: two((i, draft) => ({ k: 'aim', x: 12.3 + i * .7, z: 14.4, draft })) },
        area: { cam: near, shapes: two((i, draft) => ({ k: 'area', x: 12.1 + i * 1.05, z: 14.5, r: .45, draft })) },
        fort: { cam: near, shapes: two((i, draft) => ({ k: 'fort', x: 12.1 + i * 1.1, z: 14.5, draft })) },
        trench: { cam: near, shapes: [...two((i, draft) => ({ k: 'trench', pts: pts(a[0], a[1] + .3 + i * .45), draft })), { k: 'trench', pts: pts(a[0], a[1] + 1.2), built: true }] },
        bar: { cam: near, shapes: [{ k: 'bar', x: 12.1, z: 14.4 }, { k: 'bar', x: 12.6, z: 14.4, draft: true }, { k: 'bar', x: 13.1, z: 14.4, built: true }] },
        draft: { cam: near, shapes: [{ k: 'route', pts: pts(a[0], a[1] + .6), draft: true }, { k: 'trench', pts: pts(a[0], a[1] + 1.1), draft: true }] }, ring: { cam: { x: 6.4, z: 11.9, d: 8, p: 46, y: 0 }, focus: true }, thread: { cam: { x: 6.6, z: 11.6, d: 9, p: 32, y: 0 } },
        front: { cam: { x: 14.9, z: 10.2, d: 7.5, p: 40, y: 0 } }, hexCity: { cam: { x: 5.0, z: 11.2, d: 6, p: 52, y: 0 } }, hexBig: { cam: { x: 13, z: 11.5, d: 17, p: 55, y: 0 } }, contour: { cam: { x: 13.8, z: 9.6, d: 8, p: 50, y: 0 } },
        marks: { cam: { x: 5.4, z: 11.0, d: 7.2, p: 48, y: 0 } }, sky: { cam: { x: 7.4, z: 11.2, d: 12, p: 42, y: 0 } }, light: { cam: { x: 6.5, z: 11.1, d: 6, p: 48, y: 0 } }, war: { cam: { x: 6.6, z: 10.8, d: 9, p: 46, y: 0 } }, glass: { cam: { x: 8.6, z: 11.6, d: 21.5, p: 47, y: 0 } },
        // земля: где лучше видно каждое
        land: { forest: [12.2, 10.0, 2.6, 38, .5], trees: [11.9, 9.9, 1.9, 32, -.4], meadow: [12.0, 9.6, 2.4, 40, .2], fields: [12.8, 14.9, 3.4, 44, .2], rock: [13.6, 8.6, 4.2, 38, -.3], salt: [9.2, 16.2, 3.6, 44, .1], sand: [17.4, 13.6, 3.2, 44, -.5], water: [17.6, 13.4, 3.4, 40, -.5], light: [11.2, 10.4, 7.5, 42, .4], map: [7.4, 11.4, 5.5, 44, .2] }
      };
    })()
  };
})();
