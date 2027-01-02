import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  normalizeConfig, limitOf, violations, minimalPackage, effectivePackage, clampToPackage, setDeviceQty,
  activeFunctions, configFromQuiz, minPackageForFunction, groupCounts, functionInPackage,
} from '../src/configurator/rules.js';
import { validateCatalog, createCatalogStore } from '../server/configurator/catalog.js';
import { computeQuote, publicQuote, publicCatalog, equipmentTotal } from '../server/configurator/quote.js';
import { catalogToXlsx, xlsxToCatalog } from '../server/configurator/excel.js';
import ExcelJS from 'exceljs';
import { createApp } from '../server/app.js';
import { createLeadStore } from '../server/leadStore.js';
import { leadToTelegram } from '../server/format.js';

const catalog = JSON.parse(readFileSync(new URL('../data/configurator.json', import.meta.url), 'utf8'));
const cfg = (c) => normalizeConfig(catalog, c);

test('каталог в репозитории проходит проверку', () => {
  assert.deepEqual(validateCatalog(catalog), []);
});

test('validateCatalog находит ошибки', () => {
  const bad = structuredClone(catalog);
  bad.devices[0].group = 'nope';
  delete bad.devices[1].setup;
  bad.functions[0].requires = ['ghost'];
  const errs = validateCatalog(bad).join('\n');
  assert.match(errs, /неизвестная группа nope/);
  assert.match(errs, /нет цены подключения и настройки/);
  assert.match(errs, /ghost/);
});

test('лимиты пакетов из задания', () => {
  assert.equal(limitOf(catalog, 'base', 'sensors'), 16);
  assert.equal(limitOf(catalog, 'optima', 'sensors'), 32);
  assert.equal(limitOf(catalog, 'maxi', 'switches'), 36);
  assert.equal(limitOf(catalog, 'base', 'cameras'), 0);
  assert.equal(limitOf(catalog, 'optima', 'locks'), 1);
  assert.equal(limitOf(catalog, 'maxi', 'locks'), 3);
  assert.equal(limitOf(catalog, 'optima', 'valves'), 2);
  assert.equal(limitOf(catalog, 'maxi', 'energy'), 2);
  assert.equal(limitOf(catalog, 'maxi', 'hmi'), 1);
  assert.equal(limitOf(catalog, 'maxi', 'curtains'), 0);
  assert.equal(limitOf(catalog, 'individual', 'curtains'), Infinity);
});

test('normalizeConfig отбрасывает мусор', () => {
  const c = cfg({ package: 'hack', devices: { camera: '3', ghost: 5, lock: -1, valve: 1e9 }, disabledFunctions: ['x', 'notify'], custom: [' Сауна ', 5, ''] });
  assert.equal(c.package, null);
  assert.deepEqual(c.devices, { camera: 3, valve: 999 });
  assert.deepEqual(c.disabledFunctions, ['notify']);
  assert.deepEqual(c.custom, ['Сауна']);
});

test('датчики разных видов считаются вместе: 17 датчиков не помещаются в Базовый', () => {
  const c = cfg({ package: 'base', devices: { sensor_door: 10, sensor_leak: 7 } });
  const v = violations(catalog, c, 'base');
  assert.equal(v.length, 1);
  assert.equal(v[0].groupId, 'sensors');
  assert.equal(minimalPackage(catalog, c), 'optima');
});

test('без выбранного пакета подбирается минимальный', () => {
  assert.equal(effectivePackage(catalog, cfg({ devices: { sensor_leak: 2 } })), 'base');
  assert.equal(effectivePackage(catalog, cfg({ devices: { camera: 1 } })), 'optima');
  assert.equal(effectivePackage(catalog, cfg({ devices: { hmi: 1 } })), 'maxi');
  assert.equal(effectivePackage(catalog, cfg({ devices: { curtains: 1 } })), 'individual');
  assert.equal(effectivePackage(catalog, cfg({ devices: { camera: 9 } })), 'individual');
  assert.equal(effectivePackage(catalog, cfg({ custom: ['Бассейн'] })), 'individual');
});

test('setDeviceQty: выход за лимит выбранного пакета предлагает переход', () => {
  const c = cfg({ package: 'base', devices: { sensor_door: 16 } });
  const r = setDeviceQty(catalog, c, 'sensor_motion', 1);
  assert.equal(r.upgradeTo, 'optima');
  assert.equal(r.config.package, 'optima');
  assert.equal(r.violation.groupId, 'sensors');
  const ok = setDeviceQty(catalog, c, 'sensor_door', 15);
  assert.equal(ok.upgradeTo, undefined);
  assert.equal(ok.config.devices.sensor_door, 15);
  assert.equal(setDeviceQty(catalog, c, 'sensor_door', 0).config.devices.sensor_door, undefined);
});

test('setDeviceQty: замок в Оптиме — 1, второй требует Макси', () => {
  const c = cfg({ package: 'optima', devices: { lock: 1 } });
  assert.equal(setDeviceQty(catalog, c, 'lock', 2).upgradeTo, 'maxi');
  assert.equal(setDeviceQty(catalog, c, 'lock', 4).upgradeTo, 'individual');
});

test('clampToPackage: переход вниз снижает количество и перечисляет потери', () => {
  const c = cfg({ package: 'maxi', devices: { sensor_door: 10, sensor_motion: 10, camera: 3, lock: 2, hmi: 1 } });
  const r = clampToPackage(catalog, c, 'base');
  assert.equal(r.config.package, 'base');
  const sensors = (r.config.devices.sensor_door || 0) + (r.config.devices.sensor_motion || 0);
  assert.equal(sensors, 16);
  assert.equal(r.config.devices.camera, undefined);
  assert.equal(r.config.devices.lock, undefined);
  assert.ok(r.changes.some((x) => x.deviceId === 'camera' && x.to === 0));
  assert.ok(r.lostFunctions.includes('Снимки камер в приложении и Telegram'));
  assert.ok(r.lostFunctions.includes('Управление через Telegram'));
  const same = clampToPackage(catalog, cfg({ package: 'maxi', devices: { sensor_door: 3 } }), 'optima');
  assert.deepEqual(same.changes, []);
});

test('функции: включены по пакету, требуют устройств, отключаются посетителем', () => {
  const ids = (c, p) => activeFunctions(catalog, c, p).map((f) => f.id);
  const c = cfg({ package: 'optima', devices: { sensor_door: 2 } });
  assert.ok(ids(c, 'optima').includes('tg_control'));
  assert.ok(!ids(c, 'optima').includes('camera_snapshots'), 'без камер снимков нет');
  assert.ok(ids({ ...c, devices: { camera: 1 } }, 'optima').includes('camera_snapshots'));
  assert.ok(!ids({ ...c, disabledFunctions: ['tg_control'] }, 'optima').includes('tg_control'));
  assert.ok(!ids(c, 'base').includes('tg_control'));
  assert.equal(minPackageForFunction(catalog, 'energy_analytics'), 'maxi');
});

test('расчёт: ничего не выбрано — 0, только пакет — только оборудование', () => {
  const empty = computeQuote(catalog, {});
  assert.equal(empty.empty, true);
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.parts.map((p) => p.total), [0, 0, 0]);
  const onlyPkg = computeQuote(catalog, { package: 'optima' });
  const eq = catalog.equipment['2'].reduce((s, i) => s + i.price, 0);
  assert.deepEqual(onlyPkg.parts.map((p) => p.total), [0, 0, eq]);
  assert.equal(onlyPkg.total, eq);
  assert.equal(equipmentTotal(catalog, 2), eq);
});

test('расчёт: система = настройка × n + функции; устройства = цена × n; оборудование по уровню', () => {
  const q = computeQuote(catalog, { package: 'base', devices: { sensor_leak: 3 } });
  const dev = catalog.devices.find((d) => d.id === 'sensor_leak');
  const part = (id) => q.parts.find((p) => p.id === id).total;
  const fnSum = catalog.functions.filter((f) => f.packages.includes('base') && !f.requires).reduce((s, f) => s + f.price, 0);
  assert.equal(part('system'), 3 * dev.setup + fnSum);
  assert.equal(part('devices'), 3 * dev.price);
  assert.equal(part('equipment'), catalog.equipment['1'].reduce((s, i) => s + i.price, 0));
  assert.equal(q.total, part('system') + part('devices') + part('equipment'));
  assert.ok(q.sections.every((s) => ['system', 'devices', 'equipment'].includes(s.part)));
  assert.equal(q.sections.find((s) => s.id === 'security').lines[0].total, 3 * dev.price);
  assert.ok(q.totals.USD > 0 && q.totals.RUB > 0);
  assert.equal(q.isFrom, false);
});

test('расчёт: оборудование растёт с уровнем пакета', () => {
  const eq = (c) => computeQuote(catalog, c).parts.find((p) => p.id === 'equipment').total;
  assert.ok(eq({ devices: { sensor_door: 1 } }) < eq({ devices: { camera: 1 } }), 'камера → Оптима, оборудование дороже');
  assert.ok(eq({ package: 'optima' }) < eq({ package: 'maxi' }));
});

test('расчёт: «дешевле» предлагается, только если функции старшего пакета отключены', () => {
  const c = { package: 'optima', devices: { sensor_door: 2 } };
  assert.equal(computeQuote(catalog, c).cheaper, null);
  const q = computeQuote(catalog, { ...c, disabledFunctions: ['tg_control'] });
  assert.equal(q.cheaper.package, 'base');
  assert.ok(q.cheaper.saving > 0);
});

test('расчёт: подделка (не помещается в пакет) считается по минимальному подходящему', () => {
  const q = computeQuote(catalog, { package: 'base', devices: { camera: 4 } });
  assert.equal(q.package, 'optima');
  assert.equal(q.adjusted, true);
});

test('расчёт: индивидуальные пожелания — «по запросу», итог «от»', () => {
  const q = computeQuote(catalog, { package: 'individual', custom: ['Сауна'] });
  assert.equal(q.isFrom, true);
  assert.ok(q.sections.find((s) => s.id === 'custom').lines[0].onRequest);
});

test('публичные данные не содержат цен позиций', () => {
  const pub = publicCatalog(catalog);
  const { packages, functions, ...rest } = pub;
  assert.ok(!JSON.stringify(rest).includes('"price"') && !JSON.stringify(pub).includes('"setup"'), 'цены устройств скрыты');
  assert.ok(functions.every((f) => (f.price != null || !!f.subscription) === !!f.addon), 'у функций цена видна только у доп. опций');
  assert.equal(packages[0].equipmentTotal, equipmentTotal(catalog, 1), 'оборудование пакета — открыто, с ценами');
  assert.ok(packages[0].equipment.every((i) => i.name && i.price > 0));
  assert.equal(packages[0].fromPrice, undefined);
  const pq = publicQuote(computeQuote(catalog, { devices: { camera: 2 } }));
  assert.ok(!JSON.stringify(pq).includes('"lines"'));
  for (const s of pq.sections) {
    const priced = s.items.some((i) => 'price' in i);
    assert.equal(priced, s.part === 'equipment', `цены строк только у оборудования (${s.id})`);
  }
});

test('парные устройства: выбираются вместе, платит выбранное первым', () => {
  let c = cfg({});
  c = setDeviceQty(catalog, c, 'sensor_humidity', 2).config;
  assert.deepEqual(c.devices, { sensor_humidity: 2, sensor_temp: 2 });
  assert.deepEqual(c.linked, { sensor_temp: 'sensor_humidity' });
  c = setDeviceQty(catalog, c, 'sensor_temp', 3).config;
  assert.deepEqual(c.devices, { sensor_humidity: 3, sensor_temp: 3 });
  assert.deepEqual(c.linked, { sensor_temp: 'sensor_humidity' }, 'кто платит — не меняется');
  assert.equal(groupCounts(catalog, c).sensors, 3, 'бесплатное второе не занимает лимит');

  const q = computeQuote(catalog, c);
  const hum = catalog.devices.find((d) => d.id === 'sensor_humidity');
  const lines = q.sections.filter((s) => s.part === 'devices').flatMap((s) => s.lines);
  assert.equal(lines.find((l) => l.id === 'sensor_humidity').total, 3 * hum.price);
  assert.deepEqual(lines.find((l) => l.id === 'sensor_temp'), { id: 'sensor_temp', name: 'Датчик температуры', qty: 3, price: 0, total: 0, free: true });
  assert.equal(q.sections.find((s) => s.id === 'setup').lines.find((l) => l.id === 'sensor_temp').total, 0);

  c = setDeviceQty(catalog, c, 'sensor_temp', 0).config;
  assert.deepEqual(c.devices, {});
  assert.deepEqual(c.linked, {});
});

test('парные устройства: нормализация и пресеты квиза', () => {
  const a = cfg({ devices: { sensor_temp: 2, sensor_humidity: 5 } });
  assert.deepEqual(a.devices, { sensor_temp: 2, sensor_humidity: 2 }, 'без разметки платит первое по каталогу');
  assert.deepEqual(a.linked, { sensor_humidity: 'sensor_temp' });
  const b = cfg({ devices: { sensor_temp: 2, sensor_humidity: 2 }, linked: { sensor_temp: 'sensor_humidity' } });
  assert.deepEqual(b.linked, { sensor_temp: 'sensor_humidity' });
  assert.deepEqual(cfg({ linked: { sensor_temp: 'sensor_humidity' } }).linked, {});
  const quiz = configFromQuiz(catalog, ['Отопление и климат']);
  assert.equal(quiz.devices.sensor_humidity, quiz.devices.sensor_temp);
  const bad = structuredClone(catalog);
  bad.devices.find((d) => d.id === 'sensor_humidity').linked = 'lock';
  assert.match(validateCatalog(bad).join('\n'), /должна быть взаимной/);
});

test('публичный расчёт: у устройств — сумма строки', () => {
  const pq = publicQuote(computeQuote(catalog, { devices: { sensor_door: 2 } }));
  const dev = catalog.devices.find((d) => d.id === 'sensor_door');
  const item = pq.sections.find((s) => s.part === 'devices').items[0];
  assert.equal(item.total, 2 * dev.price);
  assert.ok(pq.sections.filter((s) => s.part === 'system').every((s) => s.items.every((i) => i.total === undefined && i.price === undefined)));
});

test('доп. опция-подписка: ни в одном пакете, выключена по умолчанию, период на выбор, в итог не входит', () => {
  const fn = catalog.functions.find((f) => f.id === 'web_remote');
  assert.equal(fn.addon, true);
  assert.equal(catalog.functions.find((f) => f.id === 'web_control').name, 'Веб-приложение (локальное управление)');
  for (const p of catalog.packages) assert.ok(!functionInPackage(fn, p.id));
  assert.equal(minPackageForFunction(catalog, 'web_remote'), null);

  const base = { package: 'base', devices: { sensor_door: 1 } };
  const off = computeQuote(catalog, base);
  assert.deepEqual(off.subscriptions, [], 'по умолчанию выключена');
  const on = computeQuote(catalog, { ...base, addons: ['web_remote', 'notify', 'ghost'] });
  assert.deepEqual(on.config.addons, ['web_remote'], 'включить можно только доп. опции');
  assert.equal(on.config.periods.web_remote, 1, 'период по умолчанию — самый короткий');
  assert.equal(on.package, 'base', 'пакет не меняется');
  assert.equal(on.total, off.total, 'в итог не входит');
  assert.deepEqual(on.subscriptions, [{ id: 'web_remote', name: fn.name, months: 1, period: 'месяц', price: fn.subscription['1'] }]);

  const year = computeQuote(catalog, { ...base, addons: ['web_remote'], periods: { web_remote: 12 } });
  assert.equal(year.subscriptions[0].price, fn.subscription['12']);
  assert.equal(year.subscriptions[0].period, 'год');
  assert.equal(computeQuote(catalog, { ...base, addons: ['web_remote'], periods: { web_remote: 5 } }).config.periods.web_remote, 1, 'неизвестный период → самый короткий');

  const pub = publicCatalog(catalog).functions.find((f) => f.id === 'web_remote');
  assert.deepEqual(pub.subscription.map((p) => p.months), [1, 3, 6, 12], 'цены периодов видны посетителю');
  assert.equal(publicQuote(year).subscriptions[0].price, fn.subscription['12']);
  assert.match(leadToTelegram({ type: 'configurator', phone: '+375291234567', configurator: { quote: year } }), /Подписка.*год/);

  const bad = structuredClone(catalog);
  bad.functions.find((f) => f.id === 'web_remote').packages = ['base'];
  bad.functions.find((f) => f.id === 'web_remote').subscription = { 2: 10 };
  const errs = validateCatalog(bad).join('\n');
  assert.match(errs, /доп\. опция/);
  assert.match(errs, /период подписки 2/);
});

test('квиз → конфигурация по пресетам', () => {
  const c = configFromQuiz(catalog, ['Видеонаблюдение', 'Защита от протечек', 'Неизвестно']);
  assert.deepEqual(c.devices, { camera: 2, sensor_leak: 3, valve: 1 });
  assert.equal(c.package, null);
});

// --- HTTP ---
let dir, server, base, notified;

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'conf-test-'));
  const file = path.join(dir, 'configurator.json');
  await writeFile(file, JSON.stringify(catalog));
  notified = [];
  const app = createApp({
    store: createLeadStore(dir),
    catalogStore: createCatalogStore(file),
    adminToken: 't',
    notify: async (l) => { notified.push(l); },
  });
  server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.close();
  await rm(dir, { recursive: true, force: true });
});
const postJson = (url, body) => fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('GET /api/configurator — каталог без цен', async () => {
  const data = await (await fetch(`${base}/api/configurator`)).json();
  assert.equal(data.ok, true);
  assert.equal(data.catalog.packages.length, 4);
  assert.ok(!JSON.stringify(data).includes('"setup"'));
});

test('POST /api/configurator/quote — суммы разделов', async () => {
  const data = await (await postJson('/api/configurator/quote', { config: { devices: { camera: 2 } } })).json();
  assert.equal(data.quote.package, 'optima');
  assert.equal(data.quote.auto, true);
  assert.ok(data.quote.sections.find((s) => s.id === 'video').total > 0);
});

test('заявка из конфигуратора: сервер сам пересчитывает и сохраняет расчёт', async () => {
  const res = await postJson('/api/leads', {
    type: 'configurator', phone: '+375291234567', consent: true,
    config: { package: 'optima', devices: { camera: 2 } }, total: 1,
  });
  assert.equal(res.status, 201);
  await new Promise((r) => setImmediate(r));
  const lead = notified.at(-1);
  assert.equal(lead.package, 'Оптима');
  assert.ok(lead.configurator.quote.total > 1);
  assert.ok(lead.configurator.quote.sections.find((x) => x.part === 'devices').lines[0].price > 0, 'в заявке есть строки с ценами');
  assert.equal(lead.configurator.quote.parts.length, 3);
  const msg = leadToTelegram(lead);
  assert.match(msg, /Пакет: Оптима/);
  assert.match(msg, /Стоимость системы/);
  assert.match(msg, /Стоимость оборудования/);
  assert.match(msg, /Видеокамера ×2/);
});

test('заявка из конфигуратора без конфигурации → 422', async () => {
  const res = await postJson('/api/leads', { type: 'configurator', phone: '+375291234567', consent: true });
  assert.equal(res.status, 422);
});

test('каталог перечитывается при изменении файла, ошибочный файл не ломает работу', async () => {
  const file = path.join(dir, 'configurator.json');
  const logs = [];
  const store = createCatalogStore(file, (m) => logs.push(m));
  assert.equal((await store.get()).packages[0].name, 'Базовый');
  const changed = structuredClone(catalog);
  changed.packages[0].name = 'Базовый-2';
  await new Promise((r) => setTimeout(r, 20));
  await writeFile(file, JSON.stringify(changed));
  assert.equal((await store.get()).packages[0].name, 'Базовый-2');
  await new Promise((r) => setTimeout(r, 20));
  await writeFile(file, '{ битый json');
  assert.equal((await store.get()).packages[0].name, 'Базовый-2');
  assert.ok(logs.some((m) => m.includes('предыдущей версии')));
  await writeFile(file, await readFile(new URL('../data/configurator.json', import.meta.url)));
});

// --- Excel ---
test('Excel: выгрузка и загрузка без потерь', async () => {
  const buf = await catalogToXlsx(catalog);
  const { catalog: back, errors } = await xlsxToCatalog(buf, { base: catalog });
  assert.deepEqual(errors, []);
  assert.deepEqual(back, catalog);
});

async function editXlsx(fn) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await catalogToXlsx(catalog));
  fn(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

test('Excel: правка цены и лимита применяется', async () => {
  const buf = await editXlsx((wb) => {
    wb.getWorksheet('Устройства').getRow(2).getCell(6).value = '123,5';
    const eq = wb.getWorksheet('Оборудование');
    eq.addRow([1, 'router', 'Роутер', 99]);
  });
  const { catalog: c, errors } = await xlsxToCatalog(buf);
  assert.deepEqual(errors, []);
  assert.equal(c.devices[0].price, 123.5);
  assert.equal(equipmentTotal(c, 1), equipmentTotal(catalog, 1) + 99);
});

test('Excel: ошибки с листом и строкой, каталог не собирается', async () => {
  const buf = await editXlsx((wb) => {
    wb.getWorksheet('Устройства').getRow(3).getCell(6).value = 'дорого';
    wb.getWorksheet('Устройства').getRow(4).getCell(3).value = 'nope';
  });
  const { errors } = await xlsxToCatalog(buf);
  assert.match(errors.join('\n'), /Устройства, строка 3, цена устройства: «дорого»/);
  const buf2 = await editXlsx((wb) => { wb.getWorksheet('Устройства').getRow(4).getCell(3).value = 'nope'; });
  assert.match((await xlsxToCatalog(buf2)).errors.join('\n'), /неизвестная группа nope/);
  const buf3 = await editXlsx((wb) => wb.removeWorksheet(wb.getWorksheet('Функции').id));
  assert.match((await xlsxToCatalog(buf3)).errors.join('\n'), /нет листа «Функции»/);
  assert.deepEqual((await xlsxToCatalog(Buffer.from('not excel'))).errors, ['файл не читается как Excel (.xlsx)']);
});

test('admin API: Excel только с токеном; загрузка с ошибкой не меняет каталог; удачная — с резервной копией', async () => {
  assert.equal((await fetch(`${base}/api/admin/catalog.xlsx`)).status, 401);
  assert.equal((await fetch(`${base}/api/admin/catalog.xlsx?token=x`)).status, 401);
  const res = await fetch(`${base}/api/admin/catalog.xlsx`, { headers: { Authorization: 'Bearer t' } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /spreadsheetml/);
  const xlsx = Buffer.from(await res.arrayBuffer());

  const post = (body, token = 't') => fetch(`${base}/api/admin/catalog.xlsx`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  assert.equal((await post(xlsx, 'bad')).status, 401);

  const bad = await editXlsx((wb) => { wb.getWorksheet('Пакеты').getRow(2).getCell(3).value = 'x'; });
  const r1 = await post(bad);
  assert.equal(r1.status, 422);
  assert.ok((await r1.json()).errors.length);

  const good = await editXlsx((wb) => { wb.getWorksheet('Пакеты').getRow(2).getCell(2).value = 'Старт'; });
  const r2 = await post(good);
  assert.equal(r2.status, 200);
  const j = await r2.json();
  assert.match(j.backup, /^configurator-.*\.json$/);
  const pub = await (await fetch(`${base}/api/configurator`)).json();
  assert.equal(pub.catalog.packages[0].name, 'Старт');
  await post(xlsx);
});
