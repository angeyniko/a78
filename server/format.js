export const TYPE_TITLES = {
  consultation: 'Консультация',
  install: 'Установка системы',
  callback: 'Обратный звонок',
  quiz: 'Расчёт стоимости (квиз)',
  configurator: 'Конфигуратор',
  industrial: 'Промышленная автоматизация',
};
export const CONTACT_TITLES = { call: 'звонок', telegram: 'Telegram', email: 'e-mail', whatsapp: 'WhatsApp', viber: 'Viber' };
// Способы связи заявки: новые — массив contacts, старые записи — одно поле contact.
export const contactsText = (lead) => (lead.contacts || [lead.contact]).filter(Boolean).map((c) => CONTACT_TITLES[c] || c).join(', ');
const tgLink = (t) => (t.startsWith('@') ? `https://t.me/${t.slice(1)}` : `https://t.me/${t}`);

const money = (v) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Math.round(v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function leadToTelegram(lead) {
  const lines = [
    `${lead.type === 'industrial' ? '🏭' : '🏠'} <b>Новая заявка: ${esc(TYPE_TITLES[lead.type] || lead.type)}</b>`,
    lead.phone ? `📞 ${esc(lead.phone)}${lead.name ? ' — ' + esc(lead.name) : ''}` : `👤 ${esc(lead.name || 'без имени')}`,
  ];
  if (lead.telegram) lines.push(`✈️ Telegram: <a href="${esc(tgLink(lead.telegram))}">${esc(lead.telegram)}</a>`);
  if (lead.email) lines.push(`✉️ ${esc(lead.email)}`);
  lines.push(`💬 Связь: ${esc(contactsText(lead))}`);
  if (lead.task) lines.push(`🛠 Задача: ${esc(lead.task)}`);
  if (lead.quiz) {
    const q = lead.quiz;
    if (q.objectType) lines.push(`🏡 Объект: ${esc(q.objectType)}${q.area ? `, ${q.area} м²` : ''}`);
    if (q.stage) lines.push(`🔧 Стадия: ${esc(q.stage)}`);
    if (q.features?.length) lines.push(`✅ Интересует: ${esc(q.features.join(', '))}`);
  }
  if (lead.package) lines.push(`📦 Пакет: ${esc(lead.package)}`);
  const q = lead.configurator?.quote;
  if (q) {
    const alt = Object.entries(q.totals || {}).filter(([c]) => c !== q.currency).map(([c, v]) => `${money(v)} ${c}`).join(' · ');
    lines.push(`💰 ${q.isFrom ? 'от ' : ''}${money(q.total)} ${esc(q.currency)}${alt ? ` (≈ ${alt})` : ''}`);
    // Новый расчёт — три части (система, устройства, оборудование); старые заявки — только разделы.
    for (const p of q.parts || [{ id: null }]) {
      if (p.id) lines.push(`<b>${esc(p.name)}: ${money(p.total)}</b>`);
      for (const s of q.sections.filter((x) => !p.id || x.part === p.id)) {
        const items = s.id === 'system' || s.part === 'equipment' || s.id === 'setup'
          ? '' : ': ' + s.lines.map((l) => (l.onRequest ? l.name : `${l.name}${l.qty > 1 ? ' ×' + l.qty : ''}`)).join(', ');
        lines.push(`• ${esc(s.name)} — ${s.lines.some((l) => l.onRequest) ? 'по запросу' : money(s.total)}${esc(items)}`);
      }
    }
    for (const x of q.subscriptions || []) {
      lines.push(`🔁 <b>Подписка</b> (не в итоге): ${esc(x.name)} — ${money(x.price)} / ${esc(x.period)}`);
    }
  }
  if (lead.comment) lines.push(`📝 ${esc(lead.comment)}`);
  if (lead.utm) lines.push(`📈 ${esc(Object.entries(lead.utm).map(([k, v]) => `${k}=${v}`).join(' '))}`);
  return lines.join('\n');
}

const CSV_COLUMNS = ['createdAt', 'type', 'name', 'phone', 'email', 'telegram', 'contacts', 'task', 'package', 'total', 'objectType', 'area', 'stage', 'features',
  'comment', 'utm_source', 'utm_medium', 'utm_campaign', 'page', 'ip'];

function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // защита от формул при открытии в Excel
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function leadsToCsv(leads) {
  const rows = leads.map((l) => {
    const flat = {
      ...l,
      ...(l.quiz || {}),
      ...(l.utm || {}),
      contacts: contactsText(l),
      phone: l.phone, // телефон без экранирования «'»: начинается с «+», но это не формула
      features: (l.quiz?.features || []).join(', '),
      total: l.configurator?.quote ? `${l.configurator.quote.isFrom ? 'от ' : ''}${l.configurator.quote.total}` : '',
    };
    return CSV_COLUMNS.map((c) => (c === 'phone' ? flat.phone ?? '' : csvCell(flat[c]))).join(';');
  });
  // BOM — чтобы Excel правильно открыл кириллицу; разделитель «;» — для русской локали.
  return '﻿' + [CSV_COLUMNS.join(';'), ...rows].join('\r\n');
}
