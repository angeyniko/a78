import { readFile, writeFile, rename, mkdir, copyFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { SUB_PERIODS } from '../../src/configurator/rules.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Проверка структуры каталога. Возвращает список ошибок (пустой — всё в порядке). */
export function validateCatalog(c) {
  const errors = [];
  const err = (m) => errors.push(m);
  if (!c || typeof c !== 'object') return ['каталог не является объектом'];

  if (!c.currency?.base) err('currency.base не задана');
  for (const [k, v] of Object.entries(c.currency?.rates || {})) if (!(isNum(v) && v > 0)) err(`курс ${k} должен быть > 0`);

  const pkgIds = new Set();
  if (!Array.isArray(c.packages) || !c.packages.length) err('нет packages');
  for (const p of c.packages || []) {
    if (!p.id || pkgIds.has(p.id)) err(`пакет: пустой или повторяющийся id «${p.id}»`);
    pkgIds.add(p.id);
    if (!p.name) err(`пакет ${p.id}: нет name`);
    if (!Number.isInteger(p.level)) err(`пакет ${p.id}: level должен быть целым`);
    else if (!Array.isArray(c.equipment?.[p.level]) || !c.equipment[p.level].length) err(`пакет ${p.id}: нет оборудования уровня ${p.level} (equipment)`);
  }
  if (!(c.packages || []).some((p) => p.unlimited)) err('нужен хотя бы один пакет с unlimited: true (Индивидуальный)');
  for (const [lvl, items] of Object.entries(c.equipment || {})) {
    if (!Array.isArray(items)) { err(`оборудование уровня ${lvl}: должен быть список`); continue; }
    const ids = new Set();
    for (const it of items) {
      if (!it.name || !isNum(it.price)) err(`оборудование уровня ${lvl}: у «${it.name || it.id}» нет названия или цены`);
      if (it.id && ids.has(it.id)) err(`оборудование уровня ${lvl}: повторяется id «${it.id}»`);
      ids.add(it.id);
    }
  }

  const groupIds = new Set();
  for (const g of c.groups || []) {
    if (!g.id || groupIds.has(g.id)) err(`группа: пустой или повторяющийся id «${g.id}»`);
    groupIds.add(g.id);
    for (const [pid, lim] of Object.entries(g.limits || {})) {
      if (!pkgIds.has(pid)) err(`группа ${g.id}: лимит для неизвестного пакета ${pid}`);
      if (!(Number.isInteger(lim) && lim >= 0)) err(`группа ${g.id}: лимит ${pid} должен быть целым ≥ 0`);
    }
  }
  const stepIds = new Set((c.steps || []).map((s) => s.id));
  const devIds = new Set();
  for (const d of c.devices || []) {
    if (!d.id || devIds.has(d.id)) err(`устройство: пустой или повторяющийся id «${d.id}»`);
    devIds.add(d.id);
    if (!groupIds.has(d.group)) err(`устройство ${d.id}: неизвестная группа ${d.group}`);
    if (!stepIds.has(d.step)) err(`устройство ${d.id}: неизвестный шаг ${d.step}`);
    if (!isNum(d.price)) err(`устройство ${d.id}: нет цены устройства (price)`);
    if (!isNum(d.setup)) err(`устройство ${d.id}: нет цены подключения и настройки (setup)`);
  }
  for (const d of c.devices || []) {
    if (d.linked == null) continue;
    const t = (c.devices || []).find((x) => x.id === d.linked);
    if (!t || d.linked === d.id) err(`устройство ${d.id}: парное устройство «${d.linked}» не найдено`);
    else if (t.linked !== d.id) err(`устройство ${d.id}: пара с ${t.id} должна быть взаимной (у ${t.id} укажите ${d.id})`);
  }
  const fnIds = new Set();
  for (const f of c.functions || []) {
    if (!f.id || fnIds.has(f.id)) err(`функция: пустой или повторяющийся id «${f.id}»`);
    fnIds.add(f.id);
    if (f.addon) {
      if (f.packages?.length) err(`функция ${f.id}: доп. опция (addon) не входит в пакеты — packages должен быть пустым`);
    } else if (!Array.isArray(f.packages) || !f.packages.length) err(`функция ${f.id}: нет packages`);
    for (const p of f.packages || []) if (!pkgIds.has(p)) err(`функция ${f.id}: неизвестный пакет ${p}`);
    for (const r of f.requires || []) if (!groupIds.has(r) && !devIds.has(r)) err(`функция ${f.id}: requires «${r}» — нет такой группы или устройства`);
    if (f.subscription != null) {
      if (!f.addon) err(`функция ${f.id}: подписка возможна только у доп. опции (addon)`);
      const keys = typeof f.subscription === 'object' ? Object.keys(f.subscription) : [];
      if (!keys.length) err(`функция ${f.id}: у подписки нет цен`);
      for (const k of keys) {
        if (!SUB_PERIODS.includes(Number(k))) err(`функция ${f.id}: период подписки ${k} — допустимы ${SUB_PERIODS.join(', ')} мес.`);
        if (!isNum(f.subscription[k])) err(`функция ${f.id}: цена подписки за ${k} мес. должна быть числом ≥ 0`);
      }
    } else if (!isNum(f.price)) err(`функция ${f.id}: нет цены`);
  }
  for (const [feature, preset] of Object.entries(c.quizPresets || {})) {
    for (const id of Object.keys(preset)) if (!devIds.has(id)) err(`quizPresets «${feature}»: нет устройства ${id}`);
  }
  return errors;
}

/** Сколько позиций с пометкой todo (условная цена). */
export function countTodo(c) {
  let n = c.currency?.todo ? 1 : 0;
  for (const items of Object.values(c.equipment || {})) n += items.filter((i) => i.todo).length;
  n += (c.devices || []).filter((d) => d.todo).length;
  n += (c.functions || []).filter((f) => f.todo).length;
  return n;
}

/**
 * Каталог из файла с автоматической перечиткой при изменении (по времени изменения файла).
 * Если новый файл с ошибкой — продолжаем работать на последнем корректном и пишем ошибку в лог.
 */
export function createCatalogStore(file, log = () => {}) {
  let current = null;
  let mtime = 0;
  let loading = null;

  async function reload() {
    const s = await stat(file);
    if (current && s.mtimeMs === mtime) return current;
    const text = await readFile(file, 'utf8');
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(`каталог ${file}: ошибка JSON — ${e.message}`);
    }
    const errors = validateCatalog(data);
    if (errors.length) throw new Error(`каталог ${file}: ${errors.join('; ')}`);
    const firstLoad = !current;
    current = data;
    mtime = s.mtimeMs;
    const todo = countTodo(data);
    log(`каталог конфигуратора ${firstLoad ? 'загружен' : 'обновлён'}${todo ? ` — условных цен: ${todo} (заполнить, npm run check-catalog)` : ''}`);
    return current;
  }

  /**
   * Замена каталога (загрузка из Excel): проверка → резервная копия текущего файла в backups/ →
   * запись через временный файл (сайт никогда не увидит наполовину записанный каталог).
   * Возвращает { ok, errors?, backup? }.
   */
  async function replace(data) {
    const errors = validateCatalog(data);
    if (errors.length) return { ok: false, errors };
    const dir = path.join(path.dirname(file), 'backups');
    await mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    let backup = null;
    try {
      backup = path.join(dir, `${path.basename(file, '.json')}-${stamp}.json`);
      await copyFile(file, backup);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      backup = null;
    }
    const tmp = `${file}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await rename(tmp, file);
    mtime = 0; // перечитать при следующем запросе
    log(`каталог конфигуратора заменён${backup ? `, прежняя версия: ${backup}` : ''}`);
    return { ok: true, backup };
  }

  return {
    file,
    replace,
    async get() {
      loading ??= reload().finally(() => { loading = null; });
      try {
        return await loading;
      } catch (e) {
        if (current) {
          log(`${e.message} — работаю на предыдущей версии`);
          mtime = 0; // повторим попытку при следующем запросе
          return current;
        }
        throw e;
      }
    },
  };
}
