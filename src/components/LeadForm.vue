<script setup>
import { reactive, ref, computed } from 'vue';
import AppIcon from './AppIcon.vue';
import { formatPhone, isValidPhone } from '../utils/phone.js';
import { contactErrors } from '../utils/contact.js';
import { sendLead } from '../composables/useLead.js';
import { site } from '../config.js';

const props = defineProps({
  type: { type: String, default: 'consultation' },
  extra: { type: Object, default: () => ({}) },
  submitLabel: { type: String, default: 'Получить консультацию' },
  showComment: { type: Boolean, default: true },
  commentPlaceholder: { type: String, default: 'Опишите задачу или проблему: что есть сейчас и что нужно получить' },
  source: { type: String, default: '' },
  // true — родитель сам показывает экран «спасибо» (получает ответ сервера в событии success)
  hideSuccess: { type: Boolean, default: false },
});
const emit = defineEmits(['success']);

const uid = Math.random().toString(36).slice(2, 8);
const form = reactive({ name: '', phone: '', email: '', telegram: '', contacts: ['call'], comment: '', website: '' });
const submitted = ref(false);
const sending = ref(false);
const done = ref(false);
const serverError = ref('');
const serverFields = ref({});

const methods = [
  { id: 'call', label: 'Звонок' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'email', label: 'E-mail' },
];
const has = (m) => form.contacts.includes(m);

// Поля по выбранным способам: телефон — для звонка и Telegram (можно вместо логина), e-mail — для почты.
const showPhone = computed(() => has('call') || has('telegram'));
const phoneRequired = computed(() => has('call'));

// Telegram и телефон дополняют друг друга: номер из поля Telegram попадает в пустой «Телефон»,
// а телефон — в пустое поле Telegram (при отправке).
const looksLikePhone = (v) => /^[\d\s()+-]+$/.test(v) && isValidPhone(v);
const phoneEmpty = () => form.phone.replace(/\D/g, '').length <= 3;

function syncTelegramPhone() {
  if (!has('telegram')) return;
  const tg = form.telegram.trim();
  if (looksLikePhone(tg)) {
    form.telegram = formatPhone(tg);
    if (phoneEmpty()) form.phone = form.telegram;
  } else if (!tg && !phoneEmpty() && isValidPhone(form.phone)) {
    form.telegram = form.phone;
  }
}

function onTelegramBlur() {
  const tg = form.telegram.trim();
  if (looksLikePhone(tg)) {
    form.telegram = formatPhone(tg);
    if (phoneEmpty()) form.phone = form.telegram;
  }
}

const errors = computed(() => {
  const e = contactErrors({
    contacts: form.contacts,
    phone: showPhone.value ? form.phone : '',
    email: has('email') ? form.email : '',
    telegram: has('telegram') ? form.telegram : '',
  });
  return { ...serverFields.value, ...e };
});
const err = (f) => (submitted.value ? errors.value[f] || '' : '');

function toggle(m) {
  form.contacts = has(m) ? form.contacts.filter((c) => c !== m) : [...form.contacts, m];
  serverFields.value = {};
}

function onPhoneInput(e) {
  form.phone = formatPhone(e.target.value);
  e.target.value = form.phone;
}

function onPhoneFocus() {
  if (!form.phone) form.phone = '+375 (';
}

// Пустую заготовку «+375 (» убираем, чтобы она не считалась номером.
function onPhoneBlur() {
  if (form.phone.replace(/\D/g, '').length <= 3) form.phone = '';
}

async function submit() {
  syncTelegramPhone();
  submitted.value = true;
  serverError.value = '';
  serverFields.value = {};
  if (Object.keys(errors.value).length) return;
  sending.value = true;
  try {
    const data = await sendLead({
      type: props.type,
      name: form.name,
      phone: showPhone.value ? form.phone : '',
      email: has('email') ? form.email : '',
      telegram: has('telegram') ? form.telegram : '',
      contacts: form.contacts,
      comment: [props.source && `Источник: ${props.source}`, form.comment].filter(Boolean).join('. '),
      website: form.website,
      consent: true,
      ...props.extra,
    });
    done.value = true;
    emit('success', data);
  } catch (e) {
    serverError.value = e.message;
    serverFields.value = e.fields || {};
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="lead-form">
    <div v-if="done && !hideSuccess" class="done" role="status">
      <div class="done__icon"><AppIcon name="check" :size="34" :stroke="2.4" /></div>
      <h3>Заявка принята!</h3>
      <p>
        Инженер свяжется с вами выбранным способом в рабочее время ({{ site.workHours }}).
        Не хотите ждать — позвоните:
        <a :href="site.phoneHref">{{ site.phone }}</a>
      </p>
    </div>

    <form v-else-if="!done" novalidate @submit.prevent="submit">
      <div class="field">
        <label :for="`n-${uid}`">Как к вам обращаться</label>
        <input :id="`n-${uid}`" v-model="form.name" type="text" autocomplete="name" placeholder="Имя" maxlength="80" />
      </div>

      <fieldset class="field" :class="{ 'has-error': err('contacts') }">
        <legend>Как удобнее связаться <small>можно несколько</small></legend>
        <div class="chips">
          <label v-for="m in methods" :key="m.id" class="chip" :class="{ active: has(m.id) }">
            <input type="checkbox" class="sr-only" :checked="has(m.id)" @change="toggle(m.id)" />
            <AppIcon v-if="has(m.id)" name="check" :size="16" :stroke="2.6" />
            {{ m.label }}
          </label>
        </div>
        <span v-if="err('contacts')" class="err">{{ err('contacts') }}</span>
      </fieldset>

      <div v-if="showPhone" class="field" :class="{ 'has-error': err('phone') }">
        <label :for="`p-${uid}`">Телефон <span v-if="phoneRequired" class="req">*</span></label>
        <input
          :id="`p-${uid}`"
          :value="form.phone"
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          placeholder="+375 (29) 123-45-67"
          :aria-invalid="!!err('phone')"
          @input="onPhoneInput"
          @focus="onPhoneFocus"
          @blur="onPhoneBlur"
        />
        <span v-if="err('phone')" class="err">{{ err('phone') }}</span>
      </div>

      <div v-if="has('telegram')" class="field" :class="{ 'has-error': err('telegram') }">
        <label :for="`t-${uid}`">Логин в Telegram или номер <span class="req">*</span></label>
        <input
          :id="`t-${uid}`"
          v-model.trim="form.telegram"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="@username или +375 (29) 123-45-67"
          maxlength="80"
          :aria-invalid="!!err('telegram')"
          @blur="onTelegramBlur"
        />
        <span v-if="err('telegram')" class="err">{{ err('telegram') }}</span>
        <span v-else-if="!form.telegram && isValidPhone(form.phone)" class="hint">Оставьте пустым — подставим телефон, указанный выше</span>
      </div>

      <div v-if="has('email')" class="field" :class="{ 'has-error': err('email') }">
        <label :for="`e-${uid}`">E-mail <span class="req">*</span></label>
        <input
          :id="`e-${uid}`"
          v-model.trim="form.email"
          type="email"
          inputmode="email"
          autocomplete="email"
          placeholder="name@company.by"
          maxlength="120"
          :aria-invalid="!!err('email')"
        />
        <span v-if="err('email')" class="err">{{ err('email') }}</span>
      </div>

      <div v-if="showComment" class="field">
        <label :for="`c-${uid}`">Запрос</label>
        <textarea
          :id="`c-${uid}`"
          v-model="form.comment"
          rows="3"
          maxlength="1000"
          :placeholder="commentPlaceholder"
        />
      </div>

      <!-- ловушка для ботов -->
      <input v-model="form.website" class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />

      <button class="btn btn--primary btn--lg btn--block" type="submit" :disabled="sending">
        <span v-if="sending" class="spinner" aria-hidden="true" />
        {{ sending ? 'Отправляем…' : submitLabel }}
        <AppIcon v-if="!sending" name="arrow" :size="20" :stroke="2.2" />
      </button>

      <p v-if="serverError" class="server-err" role="alert">{{ serverError }}</p>

      <p class="note">
        <AppIcon name="shield" :size="16" />
        <span>
          Нажимая кнопку, вы соглашаетесь с <a href="/privacy.html" target="_blank">политикой обработки данных</a>.
        </span>
      </p>
    </form>
  </div>
</template>

<style scoped>
form {
  display: grid;
  gap: 16px;
}

.field {
  display: grid;
  gap: 6px;
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}

label,
legend {
  font-size: 14px;
  font-weight: 600;
  color: var(--muted);
  padding: 0;
}

.req {
  color: var(--accent);
}

input,
textarea {
  width: 100%;
  padding: 15px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--line-2);
  background: var(--fill);
  font-size: 17px;
  transition: border-color 0.2s, background 0.2s;
  resize: vertical;
}

input::placeholder,
textarea::placeholder {
  color: var(--dim);
}

input:focus,
textarea:focus {
  outline: none;
  border-color: var(--accent);
  background: rgba(255, 181, 71, 0.06);
}

.has-error input {
  border-color: var(--danger);
}

.hint {
  font-size: 13px;
  color: var(--dim);
}

legend small {
  font-weight: 500;
  color: var(--dim);
  margin-left: 6px;
}

.err,
.server-err {
  color: var(--danger);
  font-size: 14px;
  margin: 0;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid var(--line-2);
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}

.chip:hover {
  border-color: var(--line-3);
}

.chip.active {
  border-color: var(--accent);
  background: rgba(255, 181, 71, 0.12);
  color: var(--accent);
}

.chip:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.hp {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.note {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dim);
  margin: 0;
}

.note svg {
  flex: none;
  margin-top: 2px;
  color: var(--ok);
}

.note a {
  text-decoration: underline;
}

.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(0, 0, 0, 0.25);
  border-top-color: var(--on-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.done {
  text-align: center;
  padding: 24px 8px;
}

.done__icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 18px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(94, 224, 143, 0.14);
  color: var(--ok);
}

.done h3 {
  font-size: 26px;
  margin: 0 0 10px;
}

.done p {
  color: var(--muted);
  margin: 0;
}

.done a {
  color: var(--accent);
  font-weight: 700;
  white-space: nowrap;
}
</style>
