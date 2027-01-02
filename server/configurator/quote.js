import {
  normalizeConfig, effectivePackage, violations, minimalPackage, activeFunctions, activeAddons, activeSubscriptions, subscriptionPeriods, periodLabel, getPackage, sortedPackages, isFree,
} from '../../src/configurator/rules.js';
import { round2, convert, CURRENCIES } from '../../src/configurator/money.js';

// Спецификация = стоимость системы + стоимость устройств + стоимость оборудования.
//  • система — подключение и настройка устройств (setup × кол-во) + функции пакета;
//    функции считаются, когда выбрано хотя бы одно устройство; доп. опции (addon) — если посетитель их включил;
//  • устройства — цена самих устройств (price × кол-во);
//  • оборудование — общее управление по уровню пакета (equipment[уровень]);
//    считается, когда выбран пакет или хотя бы одно устройство.
// Подписки (доп. опции с subscription) — отдельно: в стоимость системы и итог не входят.
// Второе устройство пары (config.linked) — бесплатно: 0 и в устройствах, и в настройке.
// Пока ничего не выбрано — всё 0.
export const PARTS = [
  { id: 'system', name: 'Стоимость системы', hint: 'Подключение и настройка устройств, функции' },
  { id: 'devices', name: 'Стоимость устройств', hint: 'Датчики, выключатели, камеры и другие устройства' },
  { id: 'equipment', name: 'Стоимость оборудования', hint: 'Общее управление: ПК, ИБП, Zigbee, накопитель' },
];

/** Рекомендуемое оборудование уровня пакета. */
export function equipmentOf(catalog, level) {
  return (catalog.equipment?.[level] || []).map((i) => ({ id: i.id, name: i.name, price: i.price }));
}

export function equipmentTotal(catalog, level) {
  return round2(equipmentOf(catalog, level).reduce((s, i) => s + i.price, 0));
}

/**
 * Полный расчёт (с ценами по строкам) — только для сервера, заявки и спецификации.
 * Если конфигурация не помещается в выбранный пакет (подделка или устаревшие данные),
 * расчёт идёт по минимальному подходящему пакету и adjusted = true.
 */
export function computeQuote(catalog, rawConfig, { withCheaper = true } = {}) {
  const config = normalizeConfig(catalog, rawConfig);
  let pkgId = effectivePackage(catalog, config);
  let adjusted = false;
  if (violations(catalog, config, pkgId).length) {
    pkgId = minimalPackage(catalog, config);
    adjusted = true;
  }
  const pkg = getPackage(catalog, pkgId);
  const hasDevices = Object.keys(config.devices).length > 0;
  const selected = catalog.devices.filter((d) => config.devices[d.id]);
  const sections = [];

  // --- стоимость системы ---
  if (selected.length) {
    sections.push({
      id: 'setup', part: 'system', name: 'Подключение и настройка устройств',
      lines: selected.map((d) => {
        const qty = config.devices[d.id];
        const price = isFree(config, d.id) ? 0 : d.setup;
        return { id: d.id, name: d.name, qty, price, total: round2(qty * price), ...(isFree(config, d.id) ? { free: true } : {}) };
      }),
    });
  }
  const fns = hasDevices ? activeFunctions(catalog, config, pkgId) : [];
  if (fns.length) {
    sections.push({ id: 'functions', part: 'system', name: 'Функции', lines: fns.map((f) => ({ id: f.id, name: f.name, qty: 1, price: f.price, total: f.price })) });
  }
  const addons = hasDevices ? activeAddons(catalog, config) : [];
  if (addons.length) {
    sections.push({ id: 'addons', part: 'system', name: 'Дополнительные опции', lines: addons.map((f) => ({ id: f.id, name: f.name, qty: 1, price: f.price, total: f.price })) });
  }
  if (config.custom.length && pkg.unlimited) {
    sections.push({ id: 'custom', part: 'system', name: 'Индивидуальные пожелания', lines: config.custom.map((text) => ({ name: text, onRequest: true, total: 0 })) });
  }

  // --- стоимость устройств: по разделам конфигуратора ---
  for (const step of catalog.steps) {
    const lines = selected
      .filter((d) => d.step === step.id)
      .map((d) => {
        const qty = config.devices[d.id];
        const price = isFree(config, d.id) ? 0 : d.price;
        return { id: d.id, name: d.name, qty, price, total: round2(qty * price), ...(isFree(config, d.id) ? { free: true } : {}) };
      });
    if (lines.length) sections.push({ id: step.id, part: 'devices', name: step.title, lines });
  }

  // --- стоимость оборудования ---
  if (hasDevices || config.package) {
    sections.push({
      id: 'equipment', part: 'equipment', name: `Оборудование пакета «${pkg.name}»`,
      lines: equipmentOf(catalog, pkg.level).map((i) => ({ id: i.id, name: i.name, qty: 1, price: i.price, total: i.price })),
    });
  }

  for (const s of sections) s.total = round2(s.lines.reduce((sum, l) => sum + l.total, 0));
  const parts = PARTS.map((p) => ({
    ...p,
    total: round2(sections.filter((s) => s.part === p.id).reduce((sum, s) => sum + s.total, 0)),
  }));
  const total = round2(parts.reduce((s, p) => s + p.total, 0));
  const totals = {};
  for (const cur of CURRENCIES) {
    const v = convert(total, cur, catalog.currency);
    if (v != null) totals[cur] = v;
  }

  let cheaper = null;
  if (withCheaper && config.package && !adjusted) {
    const want = fns.map((f) => f.id);
    const min = minimalPackage(catalog, config, want);
    if (getPackage(catalog, min).level < pkg.level) {
      const alt = computeQuote(catalog, { ...config, package: min }, { withCheaper: false });
      if (alt.total < total) cheaper = { package: min, name: getPackage(catalog, min).name, total: alt.total, saving: round2(total - alt.total) };
    }
  }

  const subscriptions = activeSubscriptions(catalog, config).map((x) => ({
    id: x.fn.id, name: x.fn.name, months: x.months, period: periodLabel(x.months), price: x.price,
  }));

  return {
    config: { ...config, package: config.package && !adjusted ? config.package : config.package ? pkgId : null },
    package: pkgId,
    packageName: pkg.name,
    level: pkg.level,
    auto: !config.package,
    adjusted,
    empty: total === 0 && !config.custom.length,
    parts,
    sections,
    total,
    totals,
    subscriptions,
    isFrom: sections.some((s) => s.id === 'custom'),
    cheaper,
    currency: catalog.currency.base,
    rates: { ...catalog.currency.rates },
    ratesDate: catalog.currency.ratesDate,
  };
}

/**
 * Расчёт для браузера: итоги частей и разделов. По строкам: у оборудования — цена,
 * у устройств — сумма строки (количество × цена). Цены настройки и функций по строкам не передаются.
 */
export function publicQuote(q) {
  return {
    ...q,
    sections: q.sections.map((s) => ({
      id: s.id,
      part: s.part,
      name: s.name,
      total: s.total,
      items: s.lines.map((l) => ({
        id: l.id, name: l.name, qty: l.qty, onRequest: !!l.onRequest,
        ...(l.free ? { free: true } : {}),
        ...(s.part === 'equipment' || s.id === 'addons' ? { price: l.price } : {}),
        ...(s.part === 'devices' ? { total: l.total } : {}),
      })),
    })),
  };
}

/** Каталог для браузера: без цен устройств и функций; оборудование пакетов — с ценами. */
export function publicCatalog(catalog) {
  return {
    version: catalog.version,
    currency: { base: catalog.currency.base, rates: catalog.currency.rates, ratesDate: catalog.currency.ratesDate },
    packages: sortedPackages(catalog).map((p) => ({
      id: p.id, name: p.name, level: p.level, tagline: p.tagline, forWhom: p.forWhom,
      highlights: p.highlights || [], popular: !!p.popular, unlimited: !!p.unlimited,
      equipment: equipmentOf(catalog, p.level), equipmentTotal: equipmentTotal(catalog, p.level),
    })),
    parts: PARTS,
    groups: catalog.groups.map((g) => ({ id: g.id, name: g.name, limits: g.limits || {} })),
    steps: catalog.steps,
    devices: catalog.devices.map((d) => ({ id: d.id, group: d.group, step: d.step, icon: d.icon, name: d.name, benefit: d.benefit, ...(d.linked ? { linked: d.linked } : {}) })),
    // доп. опции — с ценой: посетитель решает, платить ли за них
    functions: catalog.functions.map((f) => ({
      id: f.id, name: f.name, description: f.description, packages: f.packages || [], requires: f.requires || [],
      ...(f.addon ? { addon: true, ...(f.subscription ? { subscription: subscriptionPeriods(f) } : { price: f.price }) } : {}),
    })),
    quizPresets: catalog.quizPresets || {},
  };
}
