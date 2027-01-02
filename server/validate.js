import { phoneDigits } from '../src/utils/phone.js';
import { CONTACT_METHODS, contactErrors, normalizeTelegram } from '../src/utils/contact.js';

export { CONTACT_METHODS };

export const LEAD_TYPES = ['consultation', 'install', 'callback', 'quiz', 'configurator', 'industrial'];
// Задачи промышленной автоматизации (заявки со страницы /prom/).
export const INDUSTRIAL_TASKS = {
  new: 'Новая система управления',
  modernize: 'Модернизация работающей системы',
  repair: 'Восстановление неисправной системы',
  service: 'Сервис и сопровождение',
};
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanQuiz(q) {
  if (!q || typeof q !== 'object' || Array.isArray(q)) return undefined;
  const out = {};
  if (q.objectType) out.objectType = str(q.objectType, 40);
  if (q.stage) out.stage = str(q.stage, 40);
  const area = Number(q.area);
  if (Number.isFinite(area) && area >= 10 && area <= 5000) out.area = Math.round(area);
  if (Array.isArray(q.features)) {
    out.features = q.features.filter((f) => typeof f === 'string').slice(0, 12).map((f) => str(f, 40));
  }
  return Object.keys(out).length ? out : undefined;
}

function cleanUtm(u) {
  if (!u || typeof u !== 'object') return undefined;
  const out = {};
  for (const k of UTM_KEYS) if (typeof u[k] === 'string' && u[k]) out[k] = str(u[k], 200);
  return Object.keys(out).length ? out : undefined;
}

/**
 * Проверяет и нормализует заявку.
 * @returns {{ ok: true, spam?: true, lead?: object } | { ok: false, errors: Record<string,string> }}
 */
export function validateLead(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: { body: 'Некорректный запрос' } };
  }
  // Ловушка для ботов: поле скрыто от людей.
  if (typeof body.website === 'string' && body.website.trim()) return { ok: true, spam: true };

  const errors = {};
  const type = LEAD_TYPES.includes(body.type) ? body.type : 'consultation';
  // Способов связи может быть несколько; старый формат — одно поле contact.
  const asked = Array.isArray(body.contacts) ? body.contacts : [body.contact];
  let contacts = CONTACT_METHODS.filter((m) => asked.includes(m));
  if (!contacts.length) contacts = ['call'];
  const phone = str(body.phone, 40);
  const email = str(body.email, 120);
  const telegram = str(body.telegram, 80);
  Object.assign(errors, contactErrors({ contacts, phone, email, telegram }));
  if (body.consent !== true) errors.consent = 'Нужно согласие на обработку данных';
  if (Object.keys(errors).length) return { ok: false, errors };

  const lead = {
    type,
    name: str(body.name, 80),
    phone: phoneDigits(phone).length > 3 ? '+' + phoneDigits(phone) : '',
    email: email.toLowerCase(),
    telegram: normalizeTelegram(telegram),
    contacts,
    package: str(body.package, 40),
    task: type === 'industrial' && Object.hasOwn(INDUSTRIAL_TASKS, body.task) ? INDUSTRIAL_TASKS[body.task] : '',
    comment: str(body.comment, 1000),
    quiz: cleanQuiz(body.quiz),
    utm: cleanUtm(body.utm),
    page: str(body.page, 300),
    referrer: str(body.referrer, 300),
  };
  for (const k of Object.keys(lead)) if (lead[k] === '' || lead[k] === undefined) delete lead[k];
  return { ok: true, lead };
}
