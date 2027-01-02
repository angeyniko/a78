import { TYPE_TITLES, contactsText } from './format.js';

// Битрикс24: каждая заявка с сайта становится лидом в CRM (метод crm.lead.add через входящий вебхук).
// Заявка уже сохранена в data/leads.jsonl до отправки, так что сбой CRM её не теряет:
// при ошибке делаем повторы с паузами, а перед повтором проверяем, не создан ли лид прошлой попыткой
// (лид помечается ORIGIN_ID = id заявки).

const RETRY_DELAYS = [30e3, 2 * 60e3, 10 * 60e3, 30 * 60e3];
const CURRENCIES = ['BYN', 'USD', 'EUR', 'RUB'];
const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

const money = (v) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Math.round(v));

export function normalizeWebhook(url) {
  if (!url) return null;
  let u;
  try { u = new URL(url.trim()); } catch { return null; }
  if (u.protocol !== 'https:' || !/^\/rest\/\d+\/[^/]+\/?$/.test(u.pathname)) return null;
  return u.origin + u.pathname.replace(/\/?$/, '/');
}

const direction = (lead) => (lead.type === 'industrial' ? 'Промавтоматика' : 'Умный дом');

function comments(lead) {
  const lines = [`Направление: ${direction(lead)}`, `Связь: ${contactsText(lead)}`];
  if (lead.telegram) lines.push(`Telegram: ${lead.telegram}`);
  if (lead.task) lines.push(`Задача: ${lead.task}`);
  if (lead.quiz) {
    const q = lead.quiz;
    if (q.objectType) lines.push(`Объект: ${q.objectType}${q.area ? `, ${q.area} м²` : ''}`);
    if (q.stage) lines.push(`Стадия: ${q.stage}`);
    if (q.features?.length) lines.push(`Интересует: ${q.features.join(', ')}`);
  }
  if (lead.package) lines.push(`Пакет: ${lead.package}`);
  const q = lead.configurator?.quote;
  if (q) {
    lines.push(`Конфигуратор: ${q.isFrom ? 'от ' : ''}${money(q.total)} ${q.currency}`);
    for (const s of q.sections || []) {
      const items = s.id === 'system' ? '' : ': ' + s.lines.map((l) => `${l.name}${l.qty > 1 ? ' ×' + l.qty : ''}`).join(', ');
      lines.push(`• ${s.name} — ${s.lines.some((l) => l.onRequest) ? 'по запросу' : money(s.total)}${items}`);
    }
  }
  if (lead.comment) lines.push('', lead.comment);
  return lines.join('\n');
}

/** Поля лида Битрикс24 по заявке с сайта. */
export function leadToBitrix(lead, { assignedById } = {}) {
  const fields = {
    TITLE: `${direction(lead)}: ${TYPE_TITLES[lead.type] || lead.type}${lead.task ? ` — ${lead.task}` : ''}`,
    NAME: lead.name || undefined,
    PHONE: lead.phone ? [{ VALUE: lead.phone, VALUE_TYPE: 'WORK' }] : undefined,
    EMAIL: lead.email ? [{ VALUE: lead.email, VALUE_TYPE: 'WORK' }] : undefined,
    IM: lead.telegram ? [{ VALUE: lead.telegram.replace(/^@/, ''), VALUE_TYPE: 'TELEGRAM' }] : undefined,
    SOURCE_ID: 'WEB',
    SOURCE_DESCRIPTION: lead.page || undefined,
    COMMENTS: comments(lead),
    ORIGINATOR_ID: 'a78-site',
    ORIGIN_ID: lead.id,
    ASSIGNED_BY_ID: assignedById || undefined,
  };
  for (const k of UTM_FIELDS) if (lead.utm?.[k]) fields[k.toUpperCase()] = lead.utm[k];
  const q = lead.configurator?.quote;
  if (q && CURRENCIES.includes(q.currency)) {
    fields.OPPORTUNITY = Math.round(q.total);
    fields.CURRENCY_ID = q.currency;
  }
  for (const k of Object.keys(fields)) if (fields[k] === undefined) delete fields[k];
  return fields;
}

export function createBitrixNotifier({
  webhook, assignedById, fetchImpl = fetch, log = () => {}, retryDelays = RETRY_DELAYS, setTimer = setTimeout,
}) {
  const base = normalizeWebhook(webhook);
  if (!webhook) return null;
  if (!base) {
    log('LANDING_B24_WEBHOOK задан неверно (нужен вид https://<портал>.bitrix24.by/rest/<id>/<ключ>/) — Битрикс24 выключен');
    return null;
  }

  async function call(method, body) {
    const res = await fetchImpl(`${base}${method}.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(`Битрикс24 ${method}: ${data.error_description || data.error || res.status}`);
    return data.result;
  }

  async function existing(lead) {
    const found = await call('crm.lead.list', {
      filter: { ORIGINATOR_ID: 'a78-site', ORIGIN_ID: lead.id },
      select: ['ID'],
    });
    return found?.[0]?.ID || null;
  }

  async function send(lead, attempt) {
    try {
      const id = (attempt > 0 && (await existing(lead)))
        || (await call('crm.lead.add', { fields: leadToBitrix(lead, { assignedById }), params: { REGISTER_SONET_EVENT: 'Y' } }));
      log(`заявка ${lead.id} → лид Битрикс24 #${id}`);
      return id;
    } catch (err) {
      if (attempt >= retryDelays.length) {
        log(`заявка ${lead.id} не передана в Битрикс24 после ${attempt + 1} попыток: ${err.message}. Она есть в data/leads.jsonl`);
        throw err;
      }
      log(`${err.message}; повтор через ${Math.round(retryDelays[attempt] / 1000)} с`);
      await new Promise((r) => setTimer(r, retryDelays[attempt]));
      return send(lead, attempt + 1);
    }
  }

  return (lead) => send(lead, 0);
}
