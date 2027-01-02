// Каталог конфигуратора ⇄ Excel (.xlsx).
// Каждый раздел каталога — отдельный лист с заголовками по-русски. Колонку «id» менять нельзя:
// по ней связаны устройства, группы, функции и пресеты квиза.
import ExcelJS from 'exceljs';
import { validateCatalog } from './catalog.js';
import { SUB_PERIODS } from '../../src/configurator/rules.js';

const subHeader = (m) => `Подписка: цена за ${m === 12 ? 'год' : m === 1 ? 'месяц' : `${m} мес.`}`;

const YES = new Set(['да', 'yes', 'true', '1', 'x', '+', 'д', 'y']);
const ACCENT = 'FFFFE3B8';

// ---------- запись ----------

function sheet(wb, name, columns, rows) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width || 16 }));
  for (const r of rows) ws.addRow(r);
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.alignment = { vertical: 'middle', wrapText: true };
  head.height = 32;
  head.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACCENT } }; });
  columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    if (c.money) col.numFmt = '#,##0.00';
    if (c.wrap) col.alignment = { wrapText: true, vertical: 'top' };
  });
  return ws;
}

const yes = (v) => (v ? 'да' : '');
const list = (a) => (a || []).join(', ');

function limitColumns(catalog) {
  const ids = catalog.packages.filter((p) => !p.unlimited).map((p) => p.id);
  for (const g of catalog.groups) for (const id of Object.keys(g.limits || {})) if (!ids.includes(id)) ids.push(id);
  return ids.map((id) => {
    const p = catalog.packages.find((x) => x.id === id);
    return { key: `limit:${id}`, header: `Лимит «${p?.name || id}» [${id}]`, width: 14 };
  });
}

/** Книга Excel с каталогом. Возвращает Buffer. */
export async function catalogToXlsx(catalog) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'A78';
  wb.created = new Date();

  const help = wb.addWorksheet('Инструкция');
  help.getColumn(1).width = 110;
  [
    'Каталог конфигуратора умного дома',
    '',
    'Спецификация = стоимость системы + стоимость устройств + стоимость оборудования.',
    '• Стоимость системы — «Настройка» каждого устройства × количество + «Цена» функций пакета (функции учитываются, когда выбрано хотя бы одно устройство).',
    '• Стоимость устройств — «Цена устройства» × количество.',
    '• Стоимость оборудования — общее управление по уровню пакета (лист «Оборудование»). Посетитель видит состав и цены в карточке пакета.',
    '',
    'Правила редактирования:',
    '• Колонку «id» у существующих строк не меняйте — по ней связаны устройства, группы, функции и квиз. Новую строку — с новым уникальным id латиницей.',
    '• Да/нет: «да» или пусто. Списки (пакеты, «требует») — через запятую. Преимущества пакета — каждое с новой строки в ячейке (Alt+Enter).',
    '• «Условная цена» = «да» — цена ещё не проверена; уберите отметку после ввода реальной цены.',
    '• Лимит пустой — устройства группы в пакете недоступны. У пакета «без ограничений» лимитов нет.',
    '• Функции: «Доп. опция» = «да» — не входит ни в один пакет (колонку «Пакеты» оставьте пустой), доступна во всех за доп. плату, по умолчанию выключена.',
    '• Подписка: заполните цены в колонках «Подписка: цена за …» (можно не все периоды), колонку «Цена» оставьте пустой. Подписка показывается отдельно и в итог не входит.',
    '• «Парное устройство» — id второго устройства пары (указывается у обоих). Пара выбирается вместе; платит выбранное первым, второе — 0.',
    '• Цены — в базовой валюте (лист «Валюта»). Дробная часть — через запятую или точку.',
    '',
    'Загрузка: страница /admin/ → «Загрузить Excel» или npm run catalog:import <файл.xlsx>.',
    'Перед заменой файл проверяется: при ошибках каталог не меняется, а список ошибок показывается с листом и строкой.',
    'Прежняя версия каталога сохраняется в data/backups/.',
  ].forEach((t, i) => {
    const cell = help.getCell(i + 1, 1);
    cell.value = t;
    cell.alignment = { wrapText: true };
    if (i === 0) cell.font = { bold: true, size: 14 };
  });

  const cur = catalog.currency;
  sheet(wb, 'Валюта', [
    { key: 'key', header: 'Ключ (не менять)', width: 16 },
    { key: 'label', header: 'Параметр', width: 36 },
    { key: 'value', header: 'Значение', width: 16 },
  ], [
    { key: 'base', label: 'Базовая валюта (цены каталога)', value: cur.base },
    { key: 'ratesDate', label: 'Дата курсов (ГГГГ-ММ-ДД)', value: cur.ratesDate || '' },
    { key: 'todo', label: 'Курсы условные (да/нет)', value: yes(cur.todo) },
    ...Object.entries(cur.rates || {}).map(([k, v]) => ({ key: `rate:${k}`, label: `Курс ${k}: 1 ${cur.base} = … ${k}`, value: v })),
  ]);

  sheet(wb, 'Пакеты', [
    { key: 'id', header: 'id', width: 12 },
    { key: 'name', header: 'Название', width: 18 },
    { key: 'level', header: 'Уровень', width: 9 },
    { key: 'tagline', header: 'Слоган', width: 32 },
    { key: 'forWhom', header: 'Для кого', width: 24 },
    { key: 'popular', header: 'Популярный (да/нет)', width: 12 },
    { key: 'unlimited', header: 'Без ограничений (да/нет)', width: 14 },
    { key: 'highlights', header: 'Преимущества (каждое с новой строки)', width: 60, wrap: true },
  ], catalog.packages.map((p) => ({
    id: p.id, name: p.name, level: p.level, tagline: p.tagline || '', forWhom: p.forWhom || '',
    popular: yes(p.popular), unlimited: yes(p.unlimited), highlights: (p.highlights || []).join('\n'),
  })));

  sheet(wb, 'Оборудование', [
    { key: 'level', header: 'Уровень пакета', width: 10 },
    { key: 'id', header: 'id', width: 12 },
    { key: 'name', header: 'Название', width: 40 },
    { key: 'price', header: 'Цена', width: 14, money: true },
    { key: 'todo', header: 'Условная цена (да/нет)', width: 12 },
  ], Object.entries(catalog.equipment || {}).flatMap(([level, items]) => items.map((i) => ({
    level: Number(level), id: i.id || '', name: i.name, price: i.price, todo: yes(i.todo),
  }))));

  const limits = limitColumns(catalog);
  sheet(wb, 'Группы', [
    { key: 'id', header: 'id', width: 14 },
    { key: 'name', header: 'Название', width: 30 },
    ...limits,
  ], catalog.groups.map((g) => {
    const row = { id: g.id, name: g.name };
    for (const [pid, v] of Object.entries(g.limits || {})) row[`limit:${pid}`] = v;
    return row;
  }));

  sheet(wb, 'Разделы', [
    { key: 'id', header: 'id', width: 12 },
    { key: 'title', header: 'Название', width: 26 },
    { key: 'icon', header: 'Иконка', width: 10 },
    { key: 'intro', header: 'Описание', width: 70, wrap: true },
  ], catalog.steps.map((s) => ({ id: s.id, title: s.title, icon: s.icon || '', intro: s.intro || '' })));

  sheet(wb, 'Устройства', [
    { key: 'id', header: 'id', width: 16 },
    { key: 'name', header: 'Название', width: 32 },
    { key: 'group', header: 'Группа (id)', width: 12 },
    { key: 'step', header: 'Раздел (id)', width: 11 },
    { key: 'icon', header: 'Иконка', width: 10 },
    { key: 'price', header: 'Цена устройства', width: 13, money: true },
    { key: 'setup', header: 'Настройка (в стоимость системы)', width: 15, money: true },
    { key: 'todo', header: 'Условная цена (да/нет)', width: 11 },
    { key: 'linked', header: 'Парное устройство (id)', width: 16 },
    { key: 'benefit', header: 'Описание для посетителя', width: 70, wrap: true },
  ], catalog.devices.map((d) => ({
    id: d.id, name: d.name, group: d.group, step: d.step, icon: d.icon || '',
    price: d.price, setup: d.setup, todo: yes(d.todo), linked: d.linked || '', benefit: d.benefit || '',
  })));

  sheet(wb, 'Функции', [
    { key: 'id', header: 'id', width: 18 },
    { key: 'name', header: 'Название', width: 36 },
    { key: 'packages', header: 'Пакеты (id через запятую)', width: 26 },
    { key: 'addon', header: 'Доп. опция за доп. плату (да/нет)', width: 14 },
    { key: 'requires', header: 'Требует (id групп/устройств через запятую)', width: 20 },
    { key: 'price', header: 'Цена (в стоимость системы)', width: 14, money: true },
    ...SUB_PERIODS.map((m) => ({ key: `sub:${m}`, header: subHeader(m), width: 13, money: true })),
    { key: 'todo', header: 'Условная цена (да/нет)', width: 11 },
    { key: 'description', header: 'Описание', width: 60, wrap: true },
  ], catalog.functions.map((f) => ({
    id: f.id, name: f.name, packages: list(f.packages), addon: yes(f.addon), requires: list(f.requires),
    price: f.price ?? '', todo: yes(f.todo), description: f.description || '',
    ...Object.fromEntries(SUB_PERIODS.map((m) => [`sub:${m}`, f.subscription?.[m] ?? ''])),
  })));

  sheet(wb, 'Квиз', [
    { key: 'feature', header: 'Ответ квиза («Что автоматизировать»)', width: 30 },
    { key: 'device', header: 'Устройство (id)', width: 16 },
    { key: 'qty', header: 'Количество', width: 11 },
  ], Object.entries(catalog.quizPresets || {}).flatMap(([feature, preset]) =>
    Object.entries(preset).map(([device, qty]) => ({ feature, device, qty }))));

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------- чтение ----------

function cellValue(v) {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('result' in v) return cellValue(v.result);
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join('');
    if ('text' in v) return cellValue(v.text);
    return '';
  }
  return v;
}

const text = (v) => String(cellValue(v)).replace(/\r\n/g, '\n').trim();

/** Читает лист в массив строк { row, get(key) } по заголовкам; ошибки — в errors. */
function readSheet(wb, name, columns, errors, { required = true } = {}) {
  const ws = wb.getWorksheet(name);
  if (!ws) {
    if (required) errors.push(`нет листа «${name}»`);
    return [];
  }
  const index = {};
  ws.getRow(1).eachCell((cell, col) => {
    const h = text(cell.value);
    const c = columns.find((x) => (x.match ? x.match(h) : x.header === h));
    if (c) index[c.key ?? h] = c.key ? col : col;
    if (c?.match) index[`@${col}`] = h;
  });
  for (const c of columns) {
    if (c.key && !c.optional && !index[c.key]) errors.push(`лист «${name}»: нет колонки «${c.header}»`);
  }
  const out = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const values = {};
    let empty = true;
    for (const [key, col] of Object.entries(index)) {
      if (key.startsWith('@')) continue;
      const v = cellValue(row.getCell(col).value);
      values[key] = v;
      if (text(v) !== '') empty = false;
    }
    if (!empty) out.push({ row: n, values, raw: row });
  });
  return { rows: out, index, ws };
}

function num(v, where, errors, { int = false, optional = false } = {}) {
  const s = text(v);
  if (s === '') {
    if (!optional) errors.push(`${where}: пусто, нужно число`);
    return undefined;
  }
  const n = typeof v === 'number' ? v : Number(s.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || (int && !Number.isInteger(n))) {
    errors.push(`${where}: «${s}» — нужно ${int ? 'целое ' : ''}число ≥ 0`);
    return undefined;
  }
  return n;
}

const bool = (v) => YES.has(text(v).toLowerCase());
const splitList = (v) => text(v).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);

/**
 * Каталог из книги Excel. base — текущий каталог: из него берутся поля, которых нет в Excel (_help).
 * Возвращает { catalog, errors } — ошибки чтения и проверки каталога.
 */
export async function xlsxToCatalog(buffer, { base = {} } = {}) {
  const errors = [];
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    return { catalog: null, errors: ['файл не читается как Excel (.xlsx)'] };
  }

  // Валюта
  const currency = { base: '', rates: {}, ratesDate: '' };
  const cur = readSheet(wb, 'Валюта', [
    { key: 'key', header: 'Ключ (не менять)' }, { key: 'label', header: 'Параметр', optional: true }, { key: 'value', header: 'Значение' },
  ], errors);
  for (const { row, values } of cur.rows || []) {
    const key = text(values.key);
    const where = `Валюта, строка ${row}`;
    if (key === 'base') currency.base = text(values.value).toUpperCase();
    else if (key === 'ratesDate') currency.ratesDate = text(values.value);
    else if (key === 'todo') { if (bool(values.value)) currency.todo = true; }
    else if (key.startsWith('rate:')) {
      const v = num(values.value, where, errors);
      if (v !== undefined) currency.rates[key.slice(5).toUpperCase()] = v;
    } else errors.push(`${where}: неизвестный ключ «${key}»`);
  }

  // Пакеты
  const packages = [];
  const pk = readSheet(wb, 'Пакеты', [
    { key: 'id', header: 'id' }, { key: 'name', header: 'Название' }, { key: 'level', header: 'Уровень' },
    { key: 'tagline', header: 'Слоган', optional: true }, { key: 'forWhom', header: 'Для кого', optional: true },
    { key: 'popular', header: 'Популярный (да/нет)', optional: true }, { key: 'unlimited', header: 'Без ограничений (да/нет)', optional: true },
    { key: 'highlights', header: 'Преимущества (каждое с новой строки)', optional: true },
  ], errors);
  for (const { row, values } of pk.rows || []) {
    const p = { id: text(values.id), name: text(values.name), level: num(values.level, `Пакеты, строка ${row}, уровень`, errors, { int: true }) };
    if (text(values.tagline)) p.tagline = text(values.tagline);
    if (text(values.forWhom)) p.forWhom = text(values.forWhom);
    p.highlights = text(values.highlights).split('\n').map((s) => s.trim()).filter(Boolean);
    if (bool(values.popular)) p.popular = true;
    if (bool(values.unlimited)) p.unlimited = true;
    packages.push(p);
  }

  // Оборудование
  const equipment = {};
  const eq = readSheet(wb, 'Оборудование', [
    { key: 'level', header: 'Уровень пакета' }, { key: 'id', header: 'id', optional: true }, { key: 'name', header: 'Название' },
    { key: 'price', header: 'Цена' }, { key: 'todo', header: 'Условная цена (да/нет)', optional: true },
  ], errors);
  for (const { row, values } of eq.rows || []) {
    const where = `Оборудование, строка ${row}`;
    const level = num(values.level, `${where}, уровень`, errors, { int: true });
    const item = { id: text(values.id) || undefined, name: text(values.name), price: num(values.price, `${where}, цена`, errors) };
    if (!item.id) delete item.id;
    if (bool(values.todo)) item.todo = true;
    if (level !== undefined) (equipment[level] ??= []).push(item);
  }

  // Группы: колонки «Лимит «…» [id пакета]»
  const groups = [];
  const gr = readSheet(wb, 'Группы', [
    { key: 'id', header: 'id' }, { key: 'name', header: 'Название' },
    { key: null, header: 'Лимит', match: (h) => /\[([^\]]+)\]\s*$/.test(h) && h.startsWith('Лимит') },
  ], errors);
  const limitCols = Object.entries(gr.index || {})
    .filter(([k]) => k.startsWith('@'))
    .map(([k, h]) => ({ col: Number(k.slice(1)), pkg: h.match(/\[([^\]]+)\]\s*$/)[1] }));
  for (const { row, values, raw } of gr.rows || []) {
    const g = { id: text(values.id), name: text(values.name), limits: {} };
    for (const { col, pkg } of limitCols) {
      const v = cellValue(raw.getCell(col).value);
      if (text(v) === '') continue;
      const n = num(v, `Группы, строка ${row}, лимит ${pkg}`, errors, { int: true });
      if (n !== undefined) g.limits[pkg] = n;
    }
    groups.push(g);
  }

  // Разделы
  const steps = [];
  const st = readSheet(wb, 'Разделы', [
    { key: 'id', header: 'id' }, { key: 'title', header: 'Название' },
    { key: 'icon', header: 'Иконка', optional: true }, { key: 'intro', header: 'Описание', optional: true },
  ], errors);
  for (const { values } of st.rows || []) {
    const s = { id: text(values.id), title: text(values.title) };
    if (text(values.icon)) s.icon = text(values.icon);
    if (text(values.intro)) s.intro = text(values.intro);
    steps.push(s);
  }

  // Устройства
  const devices = [];
  const dv = readSheet(wb, 'Устройства', [
    { key: 'id', header: 'id' }, { key: 'name', header: 'Название' }, { key: 'group', header: 'Группа (id)' },
    { key: 'step', header: 'Раздел (id)' }, { key: 'icon', header: 'Иконка', optional: true },
    { key: 'price', header: 'Цена устройства' }, { key: 'setup', header: 'Настройка (в стоимость системы)' },
    { key: 'todo', header: 'Условная цена (да/нет)', optional: true }, { key: 'linked', header: 'Парное устройство (id)', optional: true },
    { key: 'benefit', header: 'Описание для посетителя', optional: true },
  ], errors);
  for (const { row, values } of dv.rows || []) {
    const where = `Устройства, строка ${row}`;
    const d = {
      id: text(values.id), group: text(values.group), step: text(values.step), icon: text(values.icon) || undefined,
      name: text(values.name), benefit: text(values.benefit) || undefined,
      price: num(values.price, `${where}, цена устройства`, errors), setup: num(values.setup, `${where}, настройка`, errors),
    };
    for (const k of ['icon', 'benefit']) if (d[k] === undefined) delete d[k];
    if (bool(values.todo)) d.todo = true;
    if (text(values.linked)) d.linked = text(values.linked);
    devices.push(d);
  }

  // Функции
  const functions = [];
  const fn = readSheet(wb, 'Функции', [
    { key: 'id', header: 'id' }, { key: 'name', header: 'Название' }, { key: 'packages', header: 'Пакеты (id через запятую)' },
    { key: 'addon', header: 'Доп. опция за доп. плату (да/нет)', optional: true },
    { key: 'requires', header: 'Требует (id групп/устройств через запятую)', optional: true },
    { key: 'price', header: 'Цена (в стоимость системы)' }, { key: 'todo', header: 'Условная цена (да/нет)', optional: true },
    ...SUB_PERIODS.map((m) => ({ key: `sub:${m}`, header: subHeader(m), optional: true })),
    { key: 'description', header: 'Описание', optional: true },
  ], errors);
  for (const { row, values } of fn.rows || []) {
    const f = {
      id: text(values.id), name: text(values.name), description: text(values.description) || undefined,
      packages: splitList(values.packages),
    };
    const sub = {};
    for (const m of SUB_PERIODS) {
      const v = values[`sub:${m}`];
      if (text(v) !== '') {
        const n = num(v, `Функции, строка ${row}, ${subHeader(m).toLowerCase()}`, errors);
        if (n !== undefined) sub[m] = n;
      }
    }
    if (Object.keys(sub).length) f.subscription = sub;
    else f.price = num(values.price, `Функции, строка ${row}, цена`, errors);
    const req = splitList(values.requires);
    if (req.length) f.requires = req;
    if (f.description === undefined) delete f.description;
    if (bool(values.addon)) f.addon = true;
    if (bool(values.todo)) f.todo = true;
    functions.push(f);
  }

  // Квиз
  const quizPresets = {};
  const qz = readSheet(wb, 'Квиз', [
    { key: 'feature', header: 'Ответ квиза («Что автоматизировать»)' }, { key: 'device', header: 'Устройство (id)' },
    { key: 'qty', header: 'Количество' },
  ], errors, { required: false });
  for (const { row, values } of qz.rows || []) {
    const qty = num(values.qty, `Квиз, строка ${row}, количество`, errors, { int: true });
    if (qty !== undefined) (quizPresets[text(values.feature)] ??= {})[text(values.device)] = qty;
  }

  const catalog = {
    version: 2,
    ...(base._help ? { _help: base._help } : {}),
    currency, packages, equipment, groups, steps, devices, functions, quizPresets,
  };
  if (!errors.length) errors.push(...validateCatalog(catalog));
  return { catalog, errors };
}
