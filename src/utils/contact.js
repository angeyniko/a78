// Общий для клиента и сервера модуль: способы связи, e-mail и Telegram.
import { isValidPhone, phoneDigits } from './phone.js';

export const CONTACT_METHODS = ['call', 'telegram', 'email'];
export const CONTACT_TITLES = { call: 'Звонок', telegram: 'Telegram', email: 'E-mail' };

export function isValidEmail(value) {
  const v = String(value ?? '').trim();
  return v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

// Telegram: логин (@name, name, t.me/name) или номер телефона.
// Возвращает «@name», «+375…» или '' если распознать не удалось.
export function normalizeTelegram(value) {
  const v = String(value ?? '').trim();
  if (!v) return '';
  const login = v.replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, '').replace(/^@/, '');
  if (/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(login)) return '@' + login;
  if (/^[\d\s()+-]+$/.test(v) && isValidPhone(v)) return '+' + phoneDigits(v);
  return '';
}

/**
 * Проверка контактов заявки. Телефон нужен для звонка; для Telegram — логин или телефон;
 * для e-mail — адрес. Поле, которое заполнено, должно быть корректным.
 * @returns {Record<string,string>} ошибки по полям (пусто — всё верно)
 */
export function contactErrors({ contacts = [], phone = '', email = '', telegram = '' }) {
  const errors = {};
  const has = (m) => contacts.includes(m);
  const phoneFilled = phoneDigits(phone).length > 3; // «+375 (» — заготовка маски, не номер
  const phoneOk = phoneFilled && isValidPhone(phone);
  if (!contacts.length) errors.contacts = 'Выберите хотя бы один способ связи';
  if (phoneFilled && !phoneOk) errors.phone = 'Введите номер полностью';
  else if (has('call') && !phoneOk) errors.phone = 'Укажите телефон для звонка';
  if (String(telegram).trim() && !normalizeTelegram(telegram)) errors.telegram = 'Логин: латиница, цифры и «_», от 5 символов — или номер телефона';
  else if (has('telegram') && !normalizeTelegram(telegram) && !phoneOk) errors.telegram = 'Укажите логин Telegram или телефон';
  if (String(email).trim() && !isValidEmail(email)) errors.email = 'Проверьте адрес e-mail';
  else if (has('email') && !isValidEmail(email)) errors.email = 'Укажите e-mail';
  return errors;
}
