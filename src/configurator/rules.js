// Правила конфигуратора: лимиты пакетов, функции, переходы между пакетами.
// Общий модуль для браузера и сервера. Цен здесь нет — их знает только сервер (server/configurator/quote.js).
//
// Конфигурация посетителя:
// { package: 'optima' | null,      // null — пакет не выбран, подбирается автоматически
//   devices: { lock: 1, ... },      // количество устройств
//   disabledFunctions: ['tg_control'], // функции пакета, которые посетитель отключил
//   addons: ['web_remote'],         // включённые доп. опции (функции addon: true — не входят ни в один пакет,
//                                   // доступны во всех за доп. плату, по умолчанию выключены)
//   periods: { web_remote: 3 },     // выбранный период подписки, мес. (для опций с subscription)
//   custom: ['Сауна: контроль температуры'], // свои пожелания (только в пакете без ограничений)
//   linked: { sensor_humidity: 'sensor_temp' } } // парные устройства: второе из пары → первое (второе бесплатно)
//
// Парные устройства (поле linked в каталоге, например датчики температуры и влажности) выбираются
// вместе и в одинаковом количестве. Платит то, которое посетитель выбрал первым; второе — бесплатно
// и не занимает места в лимите пакета.

export const MAX_QTY = 999;
export const MAX_CUSTOM = 20;
export const MAX_CUSTOM_LEN = 200;

/** Периоды подписки, мес. Цены — в каталоге: functions[].subscription = { "1": 30, "3": 80, ... }. */
export const SUB_PERIODS = [1, 3, 6, 12];

export function periodLabel(months) {
  return months === 12 ? 'год' : months === 1 ? 'месяц' : `${months} мес.`;
}

/** Периоды подписки функции с ценами (только заданные в каталоге), по возрастанию. */
export function subscriptionPeriods(fn) {
  if (!fn?.subscription) return [];
  return SUB_PERIODS.filter((m) => Number.isFinite(fn.subscription[m])).map((m) => ({ months: m, price: fn.subscription[m] }));
}

export function sortedPackages(catalog) {
  return [...catalog.packages].sort((a, b) => a.level - b.level);
}

export function getPackage(catalog, id) {
  return catalog.packages.find((p) => p.id === id) || null;
}

export function getDevice(catalog, id) {
  return catalog.devices.find((d) => d.id === id) || null;
}

export function getGroup(catalog, id) {
  return catalog.groups.find((g) => g.id === id) || null;
}

/** Лимит группы устройств в пакете. Пакет без ограничений — Infinity; лимит не задан — 0 (недоступно). */
export function limitOf(catalog, pkgId, groupId) {
  const pkg = getPackage(catalog, pkgId);
  if (!pkg) return 0;
  if (pkg.unlimited) return Infinity;
  const v = getGroup(catalog, groupId)?.limits?.[pkgId];
  return Number.isFinite(v) ? v : 0;
}

/** Парное устройство (или null). */
export function twinOf(catalog, deviceId) {
  const id = getDevice(catalog, deviceId)?.linked;
  return id && id !== deviceId ? getDevice(catalog, id) : null;
}

/** Бесплатное ли устройство: второе в паре. */
export function isFree(config, deviceId) {
  return !!config.linked?.[deviceId];
}

export function groupCounts(catalog, config) {
  const counts = {};
  for (const g of catalog.groups) counts[g.id] = 0;
  for (const d of catalog.devices) if (!isFree(config, d.id)) counts[d.group] += config.devices[d.id] || 0;
  return counts;
}

export function emptyConfig() {
  return { package: null, devices: {}, disabledFunctions: [], addons: [], periods: {}, custom: [], linked: {} };
}

/**
 * Выравнивает пары: второе устройство — в том же количестве, что и первое (платное).
 * prev — прежняя разметка пар { второе: первое }, чтобы не менять, кто платит.
 */
function syncLinked(catalog, devices, prev = {}) {
  const linked = {};
  const seen = new Set();
  for (const d of catalog.devices) {
    const t = twinOf(catalog, d.id);
    if (!t || seen.has(d.id)) continue;
    seen.add(d.id);
    seen.add(t.id);
    const qa = devices[d.id] || 0;
    const qb = devices[t.id] || 0;
    let lead = null;
    if (prev[t.id] === d.id && qa) lead = d;
    else if (prev[d.id] === t.id && qb) lead = t;
    else if (qa) lead = d;
    else if (qb) lead = t;
    if (!lead) {
      delete devices[d.id];
      delete devices[t.id];
      continue;
    }
    const twin = lead === d ? t : d;
    devices[twin.id] = devices[lead.id];
    linked[twin.id] = lead.id;
  }
  return linked;
}

/** Приводит произвольные данные (из браузера, localStorage, запроса) к корректной конфигурации. */
export function normalizeConfig(catalog, raw) {
  const cfg = emptyConfig();
  if (!raw || typeof raw !== 'object') return cfg;
  if (typeof raw.package === 'string' && getPackage(catalog, raw.package)) cfg.package = raw.package;
  if (raw.devices && typeof raw.devices === 'object') {
    for (const d of catalog.devices) {
      const n = Math.floor(Number(raw.devices[d.id]));
      if (Number.isFinite(n) && n > 0) cfg.devices[d.id] = Math.min(n, MAX_QTY);
    }
  }
  if (Array.isArray(raw.disabledFunctions)) {
    const known = new Set(catalog.functions.map((f) => f.id));
    cfg.disabledFunctions = [...new Set(raw.disabledFunctions.filter((id) => known.has(id)))];
  }
  if (Array.isArray(raw.addons)) {
    const known = new Set(catalog.functions.filter((f) => f.addon).map((f) => f.id));
    cfg.addons = [...new Set(raw.addons.filter((id) => known.has(id)))];
  }
  // период подписки: из заданных в каталоге, по умолчанию — самый короткий
  for (const id of cfg.addons) {
    const periods = subscriptionPeriods(catalog.functions.find((f) => f.id === id));
    if (!periods.length) continue;
    const want = Number(raw.periods?.[id]);
    cfg.periods[id] = periods.some((x) => x.months === want) ? want : periods[0].months;
  }
  if (Array.isArray(raw.custom)) {
    cfg.custom = raw.custom
      .filter((s) => typeof s === 'string')
      .map((s) => s.trim().slice(0, MAX_CUSTOM_LEN))
      .filter(Boolean)
      .slice(0, MAX_CUSTOM);
  }
  cfg.linked = syncLinked(catalog, cfg.devices, raw.linked && typeof raw.linked === 'object' ? raw.linked : {});
  return cfg;
}

/** Входит ли функция в пакет. Доп. опции (addon) не входят ни в один. */
export function functionInPackage(fn, pkgId) {
  return !fn.addon && (fn.packages || []).includes(pkgId);
}

/** Есть ли устройства, без которых функция бессмысленна (requires — id групп или устройств, достаточно любого). */
export function requirementsMet(catalog, config, fn) {
  if (!fn.requires?.length) return true;
  const counts = groupCounts(catalog, config);
  return fn.requires.some((r) => (counts[r] || 0) > 0 || (config.devices[r] || 0) > 0);
}

/** Функции, которые реально войдут в систему: есть в пакете, хватает устройств, не отключены. Без доп. опций. */
export function activeFunctions(catalog, config, pkgId) {
  return catalog.functions.filter(
    (f) => functionInPackage(f, pkgId) && requirementsMet(catalog, config, f) && !config.disabledFunctions.includes(f.id),
  );
}

/** Включённые разовые доп. опции (при наличии нужных устройств). Подписки — отдельно. */
export function activeAddons(catalog, config) {
  return catalog.functions.filter((f) => f.addon && !f.subscription && (config.addons || []).includes(f.id) && requirementsMet(catalog, config, f));
}

/** Включённые подписки с выбранным периодом: [{ fn, months, price }]. */
export function activeSubscriptions(catalog, config) {
  return catalog.functions
    .filter((f) => f.addon && f.subscription && (config.addons || []).includes(f.id) && requirementsMet(catalog, config, f))
    .map((f) => {
      const periods = subscriptionPeriods(f);
      const p = periods.find((x) => x.months === config.periods?.[f.id]) || periods[0];
      return { fn: f, months: p.months, price: p.price };
    });
}

/** Самый «младший» пакет, в котором есть функция. */
export function minPackageForFunction(catalog, fnId) {
  const fn = catalog.functions.find((f) => f.id === fnId);
  if (!fn || fn.addon) return null;
  return sortedPackages(catalog).find((p) => functionInPackage(fn, p.id))?.id || null;
}

/**
 * Что в конфигурации не помещается в пакет.
 * wantFunctions — id функций, которые должны быть доступны (для подбора пакета «дешевле»).
 */
export function violations(catalog, config, pkgId, wantFunctions = []) {
  const pkg = getPackage(catalog, pkgId);
  const out = [];
  const counts = groupCounts(catalog, config);
  for (const g of catalog.groups) {
    const limit = limitOf(catalog, pkgId, g.id);
    if (counts[g.id] > limit) out.push({ kind: 'group', groupId: g.id, name: g.name, count: counts[g.id], limit });
  }
  if (config.custom.length && !pkg?.unlimited) out.push({ kind: 'custom', count: config.custom.length });
  for (const id of wantFunctions) {
    const fn = catalog.functions.find((f) => f.id === id);
    if (fn && !fn.addon && !functionInPackage(fn, pkgId)) out.push({ kind: 'function', functionId: id, name: fn.name });
  }
  return out;
}

export function fits(catalog, config, pkgId, wantFunctions = []) {
  return violations(catalog, config, pkgId, wantFunctions).length === 0;
}

/** Минимальный пакет, в который помещается конфигурация. Пакет без ограничений помещает всё. */
export function minimalPackage(catalog, config, wantFunctions = []) {
  for (const p of sortedPackages(catalog)) if (fits(catalog, config, p.id, wantFunctions)) return p.id;
  return sortedPackages(catalog).at(-1).id;
}

/** Пакет, по которому идёт расчёт: выбранный или подобранный автоматически. */
export function effectivePackage(catalog, config) {
  return config.package || minimalPackage(catalog, config);
}

/**
 * Подгоняет конфигурацию под пакет (переход в меньший пакет).
 * Лишние устройства группы снимаются с конца списка каталога.
 * Возвращает новую конфигурацию и список изменений для окна подтверждения.
 */
export function clampToPackage(catalog, config, pkgId) {
  const next = { ...config, package: pkgId, devices: { ...config.devices }, custom: [...config.custom], linked: { ...config.linked } };
  const changes = [];
  for (const g of catalog.groups) {
    const limit = limitOf(catalog, pkgId, g.id);
    const devs = catalog.devices.filter((d) => d.group === g.id && !isFree(config, d.id));
    let total = devs.reduce((s, d) => s + (next.devices[d.id] || 0), 0);
    for (let i = devs.length - 1; i >= 0 && total > limit; i--) {
      const d = devs[i];
      const have = next.devices[d.id] || 0;
      if (!have) continue;
      const cut = Math.min(have, total - limit);
      const left = have - cut;
      if (left) next.devices[d.id] = left;
      else delete next.devices[d.id];
      total -= cut;
      changes.push({ deviceId: d.id, name: d.name, from: have, to: left });
    }
  }
  // вторые устройства пар — вслед за первыми
  for (const [twinId, leadId] of Object.entries(config.linked || {})) {
    const have = config.devices[twinId] || 0;
    const left = next.devices[leadId] || 0;
    if (left === have) continue;
    if (left) next.devices[twinId] = left;
    else {
      delete next.devices[twinId];
      delete next.linked[twinId];
    }
    changes.push({ deviceId: twinId, name: getDevice(catalog, twinId)?.name, from: have, to: left });
  }
  const pkg = getPackage(catalog, pkgId);
  const customRemoved = pkg?.unlimited ? 0 : next.custom.length;
  if (customRemoved) next.custom = [];

  const before = effectivePackage(catalog, config);
  const was = new Set(activeFunctions(catalog, config, before).map((f) => f.id));
  const now = new Set(activeFunctions(catalog, next, pkgId).map((f) => f.id));
  const lostFunctions = catalog.functions.filter((f) => was.has(f.id) && !now.has(f.id)).map((f) => f.name);

  return { config: next, changes, lostFunctions, customRemoved };
}

/**
 * Изменение количества устройства.
 * Возвращает { config } если всё помещается, или { config, upgradeTo, violation } —
 * тогда нужно спросить посетителя о переходе в пакет upgradeTo.
 */
export function setDeviceQty(catalog, config, deviceId, qty) {
  const n = Math.max(0, Math.min(MAX_QTY, Math.floor(Number(qty)) || 0));
  const next = { ...config, devices: { ...config.devices }, linked: { ...config.linked } };
  const twin = twinOf(catalog, deviceId);
  if (n) next.devices[deviceId] = n;
  else delete next.devices[deviceId];
  if (twin) {
    // пара: второе устройство — в том же количестве; платит выбранное первым
    if (n) {
      next.devices[twin.id] = n;
      if (!config.devices[deviceId] && !config.devices[twin.id]) {
        delete next.linked[deviceId];
        next.linked[twin.id] = deviceId;
      }
    } else {
      delete next.devices[twin.id];
      delete next.linked[deviceId];
      delete next.linked[twin.id];
    }
  }
  if (!config.package) return { config: next };
  const v = violations(catalog, next, config.package);
  if (!v.length) return { config: next };
  const want = activeFunctions(catalog, config, config.package).map((f) => f.id);
  const upgradeTo = minimalPackage(catalog, next, want);
  return { config: { ...next, package: upgradeTo }, upgradeTo, violation: v[0] };
}

/** Устройства по ответам квиза (пресеты из каталога). */
export function configFromQuiz(catalog, features = []) {
  const cfg = emptyConfig();
  for (const f of features) {
    const preset = catalog.quizPresets?.[f];
    if (!preset) continue;
    for (const [id, n] of Object.entries(preset)) {
      if (getDevice(catalog, id)) cfg.devices[id] = (cfg.devices[id] || 0) + n;
    }
  }
  return normalizeConfig(catalog, cfg);
}
