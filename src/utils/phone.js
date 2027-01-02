// Общий для клиента и сервера модуль работы с телефоном.

export function phoneDigits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

// Белорусские номера: «80 29 …» и «375 29 …» → +375 (29) 123-45-67.
// Остальные — просто +цифры. Разделители добавляются только перед следующей цифрой,
// чтобы Backspace не «застревал» на скобке или дефисе.
export function formatPhone(value) {
  let s = String(value ?? '');
  // Вставка полного номера в поле с заготовкой «+375 (»: берём номер после последнего «+».
  const plus = s.lastIndexOf('+');
  if (plus > 0) s = s.slice(plus);
  let d = phoneDigits(s);
  // «+375 (» + «80 29 …» или «375 29 …»: у белорусских кодов нет 37x и 80x, значит это повтор префикса.
  if (d.startsWith('375') && /^(375|80)/.test(d.slice(3)) && d.length > 12) d = d.slice(3);
  if (!d) return '';
  if (d.startsWith('80') && d.length <= 11) d = '375' + d.slice(2);
  if (!d.startsWith('375')) return '+' + d.slice(0, 15);

  const p = d.slice(3, 12);
  let out = '+375';
  if (p.length) out += ' (' + p.slice(0, 2);
  if (p.length > 2) out += ') ' + p.slice(2, 5);
  if (p.length > 5) out += '-' + p.slice(5, 7);
  if (p.length > 7) out += '-' + p.slice(7, 9);
  return out;
}

export function isValidPhone(value) {
  const d = phoneDigits(value);
  if (d.startsWith('375')) return d.length === 12;
  return d.length >= 10 && d.length <= 15;
}
