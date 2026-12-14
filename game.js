'use strict';

const app = document.querySelector('#app');
const dialog = document.querySelector('#info');
const sexes = { female: 'Женщины', male: 'Мужчины', all: 'Все покупатели' };
let game, characters, state, screen, renderVersion = 0;

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const percent = value => value == null ? 'Нет данных' : `${escape(value)}%`;
const ageLabel = age => age === '60+' ? '60 лет и старше' : `${age} лет`;
const icon = (path, alt = '') => `<img src="${path}" alt="${alt}">`;
const object = (name, alt) => icon(`assets/objects/${name}.png`, alt);
const button = (label, action, attrs = '') => `<button type="button" data-action="${action}" ${attrs}>${label}</button>`;
const primary = (label, action = 'next', attrs = '') => button(label, action, `class="primary" ${attrs}`);
const heading = (title, copy = '') => `<header class="heading"><h1 tabindex="-1">${title}</h1>${copy ? `<p>${copy}</p>` : ''}</header>`;
const actions = content => `<div class="actions">${content}</div>`;

function field(label, key, values, current) {
  return `<label class="field">${label}<select name="${key}">${values.map(([value, name]) =>
    `<option value="${value}"${value === current ? ' selected' : ''}>${escape(name)}</option>`
  ).join('')}</select></label>`;
}

const ages = () => game.groups.age.map(age => [age, ageLabel(age)]);
const sexOptions = () => game.groups.sex.map(sex => [sex, sexes[sex]]);
const presets = () => characters.presets[state.sex].filter(preset => preset.visual_age === state.visual);
const preset = () => presets().find(item => item.id === state.preset);
const limit = () => game.rules.choices_per_round;

function start() {
  const age = game.groups.age[0];
  state = {
    name: '', sex: game.groups.sex[0], age, visual: characters.age_visual_map[age],
    preset: null, hair: null, platform: null, products: new Set(), criteria: new Set(),
    opened: false, filters: { platforms: 'all', products: age, criteria: game.groups.sex[0] }
  };
  state.preset = presets()[0].id;
  show('character');
}

const sequence = ['menu', 'character', 'platform', 'products', 'criteria', 'pickup', 'unboxing', 'results', 'research'];

function show(next) {
  screen = next;
  renderVersion++;
  const position = sequence.indexOf(next);
  const views = {
    menu, character, platform, products: () => round('products'), criteria: () => round('criteria'),
    pickup, unboxing, results, research
  };
  const top = `<div class="topbar"><span class="brand">${object('basket', '')}Что в корзине?</span>
    <div class="inline"><span class="step">Этап ${position} / ${sequence.length - 1}</span>${button('← Назад', 'back')}</div></div>`;
  app.innerHTML = (position ? top : '') + views[next]();
  if (next === 'character' || next === 'pickup') drawAvatar();
  if (next === 'research') Object.keys(state.filters).forEach(drawChart);
  window.scrollTo(0, 0);
  app.querySelector('h1')?.focus({ preventScroll: true });
}

function menu() {
  return `<section class="menu"><div class="panel">
    <h1 tabindex="-1">Что в<br>корзине?</h1>
    <p>Угадай, что покупают на маркетплейсах в России и что помогает людям выбрать товар.</p>
    ${actions(primary('Начать игру →', 'start') + button('Как играть', 'help') + button('О проекте', 'about'))}
  </div></section>`;
}

function openInfo(kind) {
  const help = kind === 'help';
  dialog.querySelector('h2').textContent = help ? 'Как играть' : 'О проекте';
  dialog.querySelector('#info-copy').innerHTML = help
    ? '<p>Создай персонажа и выбери площадку. Угадай три популярные категории по возрасту, затем три критерия выбора по полу. За каждое совпадение с лидерами опроса получишь балл, максимум шесть.</p><p>Кнопка «Назад» сохраняет ответы. После итогов можно сравнить группы в разделе исследования.</p>'
    : '<p>Как различаются покупательские предпочтения и критерии выбора между группами в России? Игра сравнивает ответы с агрегированными результатами двух опросов ВЦИОМ. Возраст и пол рассматриваются отдельно.</p><p>Проценты показывают долю покупателей, выбравших ответ. Сумма долей может превышать 100%: в опросах можно было дать несколько ответов.</p>';
  dialog.showModal();
}

function character() {
  return `${heading('Создай персонажа', 'Возраст задаёт группу для корзины, пол — группу для критериев. Результаты описывают группы, а имя и внешность служат только для создания персонажа.')}
  <div class="creator">
    <div class="panel portrait"><canvas width="240" height="400" data-avatar role="img" aria-label="Выбранный персонаж"></canvas><p class="muted" id="avatar-status" role="status"></p></div>
    <section class="panel" aria-label="Настройки персонажа">
      <div class="character-fields">
        <label class="field">Имя (необязательно)<input name="name" maxlength="32" autocomplete="off" value="${escape(state.name)}" placeholder="Введи имя"></label>
        ${field('Пол', 'sex', [['female', 'Женский'], ['male', 'Мужской']], state.sex)}
        ${field('Возраст', 'age', ages(), state.age)}
        <div id="preset-field">${presetField()}</div>
      </div>
      <fieldset class="hair"><legend>Цвет волос</legend>
        <div class="swatches">${button('Исходный', 'hair', `data-value="" aria-pressed="${!state.hair}"`)}
          ${characters.hair_colors.map(({ color, label }) => button(`<span style="--hair:${color}"></span>`, 'hair',
            `class="swatch" data-value="${color}" aria-label="${label}" title="${label}" aria-pressed="${state.hair === color}"`)).join('')}
        </div>
        <small id="hair-name">Выбран цвет: ${hairName()}</small>
      </fieldset>
      ${actions(button('Случайный образ', 'random') + primary('Далее →'))}
    </section>
  </div>`;
}

const presetField = () => field('Образ', 'preset', presets().map(item => [item.id, item.label]), state.preset);
const hairName = () => characters.hair_colors.find(item => item.color === state.hair)?.label ?? 'Исходный';

function updateCharacter(updatePresets = false) {
  if (updatePresets) app.querySelector('#preset-field').innerHTML = presetField();
  app.querySelectorAll('[data-action="hair"]').forEach(control =>
    control.setAttribute('aria-pressed', String(control.dataset.value === (state.hair ?? ''))));
  app.querySelector('#hair-name').textContent = `Выбран цвет: ${hairName()}`;
  drawAvatar();
}

async function drawAvatar() {
  const canvas = app.querySelector('[data-avatar]');
  const current = preset();
  const version = ++renderVersion;
  const buffer = document.createElement('canvas');
  const status = app.querySelector('#avatar-status');
  canvas.style.visibility = 'hidden';
  if (status) status.textContent = current.label;
  try {
    await renderCharacter(buffer, current, state.visual, state.hair);
    if (version !== renderVersion) return;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(buffer, 0, 0);
    canvas.setAttribute('aria-label', `Персонаж: ${current.label}. Цвет волос: ${hairName()}.`);
    canvas.style.visibility = 'visible';
  } catch {
    if (version === renderVersion && status) status.textContent = 'Не удалось загрузить образ.';
  }
}

function platform() {
  return `${heading('Выбери маркетплейс', 'Где заберёшь посылку? Площадка не влияет на баллы или данные корзины.')}
    <section class="panel"><div class="platform-list">${game.platforms.map(item =>
      button(item.label, 'platform', `class="platform ${item.id}" data-value="${item.id}" aria-pressed="${item.id === state.platform}"`)).join('')}
    </div>${actions(primary('В каталог →', 'next', state.platform ? '' : 'disabled'))}</section>`;
}

function round(kind) {
  const products = kind === 'products';
  return `${heading(products ? 'Каталог' : 'Оформление заказа', products
    ? `Угадай три наиболее популярные категории среди покупателей возраста ${ageLabel(state.age)}.`
    : `Угадай три самых популярных критерия среди ${state.sex === 'male' ? 'мужчин' : 'женщин'} всех возрастов. Здесь сравниваем по полу, а в корзине — по возрасту. Это два отдельных разреза опроса.`)}
    <div class="catalog"><section class="panel choices" aria-label="${products ? 'Все товарные категории' : 'Все критерии'}">
      ${game[kind].map(item => button(`${icon(item.icon)}<span>${escape(item.label)}</span>`, 'pick',
        `class="choice" data-value="${item.id}" aria-pressed="${state[kind].has(item.id)}" aria-disabled="${!state[kind].has(item.id) && state[kind].size === limit()}"`)).join('')}
    </section><aside class="panel picks"><h2>${products ? 'Корзина' : 'Выбрано'} <span id="count" class="counter" role="status">${state[kind].size}/${limit()}</span></h2>
      <div id="picks">${picked(kind)}</div>
      ${actions(primary('Далее →', 'next', state[kind].size === limit() ? '' : 'disabled'))}</aside></div>`;
}

function picked(kind) {
  return state[kind].size ? `<ul>${[...state[kind]].map(id => {
    const item = game[kind].find(entry => entry.id === id);
    return `<li>${escape(item.label)}${button('×', 'remove', `data-value="${id}" aria-label="Убрать: ${escape(item.label)}"`)}</li>`;
  }).join('')}</ul>` : '<p class="muted">Выбери три карточки.</p>';
}

function changePick(id, remove) {
  const chosen = state[screen];
  if (chosen.has(id)) chosen.delete(id);
  else if (!remove && chosen.size < limit()) chosen.add(id);
  app.querySelectorAll('[data-action="pick"]').forEach(control => {
    const selected = chosen.has(control.dataset.value);
    control.setAttribute('aria-pressed', String(selected));
    control.setAttribute('aria-disabled', String(!selected && chosen.size === limit()));
  });
  const count = app.querySelector('#count');
  if (count.textContent !== `${chosen.size}/${limit()}`) count.textContent = `${chosen.size}/${limit()}`;
  app.querySelector('#picks').innerHTML = picked(screen);
  app.querySelector('[data-action="next"]').disabled = chosen.size !== limit();
  if (remove) app.querySelector(`[data-action="pick"][data-value="${id}"]`).focus();
}

function pickup() {
  return `${heading('Пункт выдачи')}<div class="scene">
    <img class="scenery" src="assets/backgrounds/pickup_point.png" alt="Пункт выдачи со стойкой и постаматами">
    <img class="employee" src="assets/objects/pickup_employee.png" alt="Сотрудник за стойкой">
    <canvas class="visitor" width="240" height="400" data-avatar role="img" aria-label="Выбранный персонаж"></canvas>
  </div><section class="panel"><p><strong>Сотрудник.</strong> ${state.name.trim() ? `${escape(state.name.trim())}, ваш` : 'Ваш'} заказ готов. Вот ваша посылка!</p>
    ${actions(primary('Забрать заказ →'))}</section>`;
}

function unboxing() {
  return `${heading('Распаковка', 'Открой коробку, чтобы сверить корзину с результатами опроса.')}
    <div class="unpack">
      <div class="scene"><img class="scenery" src="assets/backgrounds/unboxing_room.png" alt="Комната с диваном и коробкой на столике"></div>
      <section class="panel" aria-label="Посылка">
        ${button(object(state.opened ? 'box_open' : 'box_closed', ''), 'open-box',
          `class="box" aria-label="${state.opened ? 'Коробка открыта' : 'Открыть коробку'}" aria-expanded="${state.opened}" aria-controls="box-contents" ${state.opened ? 'disabled' : ''}`)}
        <div id="box-contents"${state.opened ? '' : ' hidden'}>${state.opened ? openedBox() : ''}</div>
        ${actions(primary('К итогам →'))}
      </section>
    </div>`;
}

function openedBox() {
  return `<h2 tabindex="-1">Твоя корзина</h2>${answerList(evaluate('products'))}`;
}

function compareValues(a, b) {
  if (a === b) return 0;
  if (a === '<1') return b === 0 ? 1 : -1;
  if (b === '<1') return a === 0 ? -1 : 1;
  return a - b;
}

function evaluate(kind) {
  const group = kind === 'products' ? state.age : state.sex;
  const entries = game[kind].map(item => ({ ...item, value: item.values[group] }));
  const sorted = entries.filter(item => item.value != null).sort((a, b) => compareValues(b.value, a.value));
  const threshold = sorted[limit() - 1]?.value;
  const leaders = threshold == null ? sorted : sorted.filter(item => compareValues(item.value, threshold) >= 0);
  const accepted = new Set(leaders.map(item => item.id));
  const answers = [...state[kind]].map(id => ({ ...entries.find(item => item.id === id), hit: accepted.has(id) }));
  return { leaders, answers, score: answers.filter(answer => answer.hit).length };
}

function answerList(result) {
  return `<ul class="result-list">${result.answers.map(item =>
    `<li><span>${icon(item.icon)}${escape(item.label)}</span><strong>${percent(item.value)}</strong>
    <small>${item.hit ? '✓ Совпадение' : '○ Вне лидеров'}</small></li>`).join('')}</ul>`;
}

function source(kind) {
  const link = game.sources[kind].URL;
  if (kind === 'platforms') {
    return `<p class="source">База: покупатели цифровых платформ в выбранной группе. Опрос 01–02.10.2026, публикация 12.11.2026. <a href="${link}" target="_blank" rel="noopener">ВЦИОМ, публикация ЦАД</a>.</p>`;
  }
  return `<p class="source">Покупки за 2023 год, опрос 18.02.2024. База: покупатели всех маркетплейсов в выбранной группе. До трёх ответов, поэтому сумма долей может быть больше 100%. <a href="${link}" target="_blank" rel="noopener">ВЦИОМ</a>.</p>`;
}

function results() {
  const products = evaluate('products');
  const criteria = evaluate('criteria');
  const shop = game.platforms.find(item => item.id === state.platform);
  const block = (title, kind, result) => `<section>
    <h2>${title} <span class="counter">${result.score}/${limit()}</span></h2>
    <h3>Твои ответы</h3>${answerList(result)}
    <h3>Лидеры группы</h3>
    <p>${result.leaders.map(item => `${escape(item.label)} (${percent(item.value)})`).join(', ')}.</p>
    ${result.leaders.length > limit() ? '<p>Результаты на границе третьего места равны. Подходит каждый из этих вариантов.</p>' : ''}
    ${source(kind)}</section>`;
  const score = products.score + criteria.score;
  return `<article class="receipt"><header class="receipt-head"><h1 tabindex="-1">Чек игры</h1><strong class="score">${score}/${game.rules.max_score}</strong></header>
    <p>Совпадения с лидерами опроса: ${score} из ${game.rules.max_score}.</p>
    <div class="receipt-columns">
      ${block(`Корзина · ${ageLabel(state.age)}`, 'products', products)}
      ${block(`Критерии · ${sexes[state.sex].toLowerCase()}`, 'criteria', criteria)}
    </div>
    <section><h2>Площадка</h2><p>${shop.label} · ${percent(shop.values[state.sex])} — доля в группе «${sexes[state.sex]}». Выбор площадки не оценивается.</p>${source('platforms')}</section>
  </article>${actions(primary('Исследовать данные →') + button('Играть снова', 'start'))}`;
}

function research() {
  const chartSection = (kind, title, copy, options) => `<section class="panel">
    <h2>${title}</h2><p>${copy}</p>
    ${field(kind === 'products' ? 'Возраст покупателей' : 'Группа покупателей', `filter-${kind}`, options, state.filters[kind])}
    <div id="chart-${kind}"></div>${source(kind)}</section>`;
  const bySex = [['all', sexes.all], ...sexOptions()];
  return `${heading('Исследовать данные', 'Переключай группы и сравнивай, как различаются ответы.')}
  <div class="research">
    ${chartSection('platforms', 'Постаматы площадок', 'Доля покупателей цифровых платформ, использовавших каждую площадку. Одна подсвеченная ячейка = один процентный пункт.', bySex)}
    ${chartSection('products', 'Полки товарных категорий', 'Доля покупателей, назвавших категорию среди своих самых частых покупок. Длина полосы показывает долю по шкале от 0 до 100%.', ages())}
    ${chartSection('criteria', 'Кассовая лента критериев', 'Доля покупателей, отметивших каждый критерий. Длина полосы показывает долю по шкале от 0 до 100%. Штриховка у нуля обозначает «<1%» — верхнюю границу доли.', bySex)}
  </div>${actions(button('Играть снова', 'start'))}`;
}

function drawChart(kind) {
  const group = state.filters[kind];
  const chart = app.querySelector(`#chart-${kind}`);
  if (kind === 'platforms') {
    chart.innerHTML = `<div class="lockers">${game.platforms.map(item => {
      const value = item.values[group];
      return `<figure class="locker ${item.id}"><figcaption>${item.label} <strong>${percent(value)}</strong></figcaption>
        <div class="cells" aria-hidden="true">${Array.from({ length: 100 }, (_, index) =>
          `<span${typeof value === 'number' && index >= 100 - value ? ' class="lit"' : ''}></span>`).join('')}</div></figure>`;
    }).join('')}</div>`;
    return;
  }
  const scale = '<div class="scale" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>';
  chart.innerHTML = `<div class="${kind === 'products' ? 'shelves' : 'tape'}">${scale}<div class="chart">
    ${game[kind].map(item => {
      const value = item.values[group];
      const width = value === '<1' ? 1 : value;
      return `<div class="chart-row"><span>${icon(item.icon)}${escape(item.label)}</span>
        <span class="track" aria-hidden="true">${value == null ? '' : `<span class="fill${value === '<1' ? ' limit' : ''}" style="--value:${width}%"></span>`}</span>
        <strong>${percent(value)}</strong></div>`;
    }).join('')}</div></div>`;
}

app.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  const { action, value } = control.dataset;
  switch (action) {
    case 'start': start(); break;
    case 'back': show(sequence[sequence.indexOf(screen) - 1]); break;
    case 'help':
    case 'about': openInfo(action); break;
    case 'next':
      if (screen === 'platform' && !state.platform) break;
      if ((screen === 'products' || screen === 'criteria') && state[screen].size !== limit()) break;


      show(sequence[sequence.indexOf(screen) + 1]);
      break;
    case 'platform':
      state.platform = value;
      app.querySelectorAll('[data-action="platform"]').forEach(item =>
        item.setAttribute('aria-pressed', String(item.dataset.value === value)));
      app.querySelector('[data-action="next"]').disabled = false;
      break;
    case 'pick': if (control.getAttribute('aria-disabled') !== 'true') changePick(value, false); break;
    case 'remove': changePick(value, true); break;
    case 'hair':
      state.hair = value || null;
      updateCharacter();
      break;
    case 'random': {
      const alternatives = presets().filter(item => item.id !== state.preset);
      state.preset = alternatives[Math.floor(Math.random() * alternatives.length)].id;
      state.hair = null;
      app.querySelector('[name="preset"]').value = state.preset;
      updateCharacter();
      break;
    }
    case 'open-box':
      if (state.opened) break;
      state.opened = true;
      control.innerHTML = object('box_open', '');
      control.setAttribute('aria-label', 'Коробка открыта');
      control.setAttribute('aria-expanded', 'true');
      control.disabled = true;
      const contents = app.querySelector('#box-contents');
      contents.innerHTML = openedBox();
      contents.hidden = false;
      contents.querySelector('h2').focus();
      break;
  }
});

app.addEventListener('input', event => {
  if (event.target.name === 'name') state.name = event.target.value;
});

app.addEventListener('change', event => {
  const { name, value } = event.target;
  if (name.startsWith('filter-')) {
    const kind = name.slice(7);
    state.filters[kind] = value;
    drawChart(kind);
  } else if (name === 'preset') {
    state.preset = value;
    state.hair = null;
    updateCharacter();
  } else if (name === 'age' || name === 'sex') {
    state[name] = value;
    state.visual = characters.age_visual_map[state.age];
    if (!preset()) {
      state.preset = presets()[0].id;
      state.hair = null;
    }
    if (name === 'age') state.filters.products = value;
    if (name === 'sex') state.filters.criteria = value;
    updateCharacter(true);
  }
});

async function readJson(path) {
  const result = await fetch(path);
  if (!result.ok) throw new Error(path);
  return result.json();
}

Promise.all([readJson('data/statistics.json'), readJson('config/characters.json')])
  .then(([statistics, config]) => {
    game = statistics.game;
    characters = config;
    show('menu');
  })
  .catch(() => {
    app.innerHTML = heading('Не удалось загрузить игру', 'Запусти локальный сервер по инструкции в README и открой сайт через HTTP.');
  });
