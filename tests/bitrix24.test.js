import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBitrixNotifier, leadToBitrix, normalizeWebhook } from '../server/bitrix24.js';

const WH = 'https://a78.bitrix24.by/rest/1/abc123/';
const lead = {
  id: '11111111-2222-3333-4444-555555555555', type: 'industrial', name: 'Иван', phone: '+375291234567', contact: 'telegram',
  task: 'Модернизация работающей системы', comment: 'Насосная, 3 насоса', page: 'https://a78.by/prom/',
  utm: { utm_source: 'yandex', utm_campaign: 'prom' },
};

function fakeFetch(handlers) {
  const calls = [];
  const fn = async (url, opts) => {
    const method = url.slice(WH.length).replace('.json', '');
    const body = JSON.parse(opts.body);
    calls.push({ method, body });
    const out = handlers[method](body, calls.length);
    return { ok: !out.error, status: out.error ? 400 : 200, json: async () => out };
  };
  fn.calls = calls;
  return fn;
}

test('normalizeWebhook: принимает только https-вебхук вида /rest/<id>/<ключ>/', () => {
  assert.equal(normalizeWebhook('https://a78.bitrix24.by/rest/1/abc123'), WH);
  assert.equal(normalizeWebhook(' https://a78.bitrix24.by/rest/1/abc123/ '), WH);
  assert.equal(normalizeWebhook('http://a78.bitrix24.by/rest/1/abc123/'), null);
  assert.equal(normalizeWebhook('https://a78.bitrix24.by/rest/1/abc123/crm.lead.add.json'), null);
  assert.equal(normalizeWebhook('мусор'), null);
});

test('leadToBitrix: название, телефон, UTM, метка заявки, сумма конфигуратора', () => {
  const f = leadToBitrix(lead, { assignedById: '7' });
  assert.equal(f.TITLE, 'Промавтоматика: Промышленная автоматизация — Модернизация работающей системы');
  assert.deepEqual(f.PHONE, [{ VALUE: '+375291234567', VALUE_TYPE: 'WORK' }]);
  assert.equal(f.UTM_SOURCE, 'yandex');
  assert.equal(f.ORIGIN_ID, lead.id);
  assert.equal(f.ASSIGNED_BY_ID, '7');
  assert.match(f.COMMENTS, /Связь: Telegram/);
  assert.match(f.COMMENTS, /Насосная, 3 насоса/);
  assert.equal(f.OPPORTUNITY, undefined);
  assert.equal(f.EMAIL, undefined);

  const multi = leadToBitrix({ id: 'y', type: 'consultation', contacts: ['telegram', 'email'], telegram: '@ivan_p', email: 'i@a.by' });
  assert.equal(multi.PHONE, undefined);
  assert.deepEqual(multi.EMAIL, [{ VALUE: 'i@a.by', VALUE_TYPE: 'WORK' }]);
  assert.deepEqual(multi.IM, [{ VALUE: 'ivan_p', VALUE_TYPE: 'TELEGRAM' }]);
  assert.match(multi.COMMENTS, /Связь: Telegram, e-mail/);

  const conf = leadToBitrix({
    id: 'x', type: 'configurator', phone: '+1', contact: 'call',
    configurator: { quote: { total: 2120.4, currency: 'BYN', sections: [] } },
  });
  assert.equal(conf.TITLE, 'Умный дом: Конфигуратор');
  assert.equal(conf.OPPORTUNITY, 2120);
  assert.equal(conf.CURRENCY_ID, 'BYN');
});

test('без вебхука или с неверным вебхуком CRM выключена', () => {
  assert.equal(createBitrixNotifier({ webhook: '' }), null);
  const logs = [];
  assert.equal(createBitrixNotifier({ webhook: 'https://example.com/x', log: (m) => logs.push(m) }), null);
  assert.match(logs[0], /задан неверно/);
});

test('создаёт лид с первой попытки', async () => {
  const fetchImpl = fakeFetch({ 'crm.lead.add': () => ({ result: 42 }) });
  const crm = createBitrixNotifier({ webhook: WH, fetchImpl });
  assert.equal(await crm(lead), 42);
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].body.fields.ORIGIN_ID, lead.id);
});

test('при ошибке повторяет и не создаёт дубль, если лид уже появился', async () => {
  const fetchImpl = fakeFetch({
    'crm.lead.add': () => ({ error: 'INTERNAL', error_description: 'временная ошибка' }),
    'crm.lead.list': (body) => (body.filter.ORIGIN_ID === lead.id ? { result: [{ ID: '77' }] } : { result: [] }),
  });
  const crm = createBitrixNotifier({ webhook: WH, fetchImpl, retryDelays: [1, 1], setTimer: (fn) => fn() });
  assert.equal(await crm(lead), '77');
  assert.deepEqual(fetchImpl.calls.map((c) => c.method), ['crm.lead.add', 'crm.lead.list']);
});

test('после всех повторов — ошибка в лог, исключение наружу', async () => {
  const logs = [];
  const fetchImpl = fakeFetch({
    'crm.lead.add': () => ({ error: 'insufficient_scope', error_description: 'нет прав' }),
    'crm.lead.list': () => ({ result: [] }),
  });
  const crm = createBitrixNotifier({ webhook: WH, fetchImpl, retryDelays: [1, 1], setTimer: (fn) => fn(), log: (m) => logs.push(m) });
  await assert.rejects(crm(lead), /нет прав/);
  assert.equal(fetchImpl.calls.filter((c) => c.method === 'crm.lead.add').length, 3);
  assert.match(logs.at(-1), /не передана в Битрикс24 после 3 попыток/);
});
