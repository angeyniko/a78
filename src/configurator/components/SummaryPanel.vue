<script setup>
import { ref, computed } from 'vue';
import AppIcon from '../../components/AppIcon.vue';
import { state, currentPackage, counts, limit, choosePackage, goStep, steps, resetConfig } from '../store.js';
import { formatMoney, convert, CURRENCIES } from '../money.js';

const open = ref(false); // раскрытая панель на телефоне
const q = computed(() => state.quote);
const base = computed(() => state.catalog.currency.base);
// Крупная сумма: по нажатию на подпись — по кругу система → устройства → оборудование → итого.
const VIEWS = ['system', 'devices', 'equipment', 'total'];
const view = ref('system');
const nextView = () => { view.value = VIEWS[(VIEWS.indexOf(view.value) + 1) % VIEWS.length]; };
const shown = computed(() => {
  if (!q.value) return null;
  const part = q.value.parts.find((p) => p.id === view.value);
  const from = q.value.isFrom && (view.value === 'total' || view.value === 'system');
  return {
    label: (part ? part.name : 'Итого') + (from ? ', от' : ''),
    value: part ? part.total : q.value.total,
  };
});
const money = (v) => {
  const c = convert(v, state.currency, state.catalog.currency);
  return c == null ? formatMoney(v, base.value) : formatMoney(c, state.currency);
};
const shownTotal = computed(() => (shown.value ? money(shown.value.value) : null));
const usedGroups = computed(() => state.catalog.groups.filter((g) => counts.value[g.id] > 0 || (limit(g.id) > 0 && limit(g.id) !== Infinity)));
const pct = (g) => {
  const l = limit(g.id);
  if (l === Infinity) return 8;
  return l ? Math.min(100, (counts.value[g.id] / l) * 100) : 100;
};
const toContact = () => { open.value = false; goStep(steps.value.length - 1); };

function onPackage(e) {
  const v = e.target.value;
  choosePackage(v === 'auto' ? null : v);
  e.target.value = state.config.package || 'auto';
}

function reset() {
  if (window.confirm('Очистить конфигурацию и начать заново?')) resetConfig();
}
</script>

<template>
  <aside class="summary" :class="{ open }">
    <div class="bar">
      <button class="bar__toggle" :aria-expanded="open" @click="open = !open">
        <span>
          <small>{{ currentPackage.name }} · {{ shown ? shown.label.toLowerCase() : 'итого' }}</small>
          <b :class="{ busy: state.quoting }">{{ shownTotal || '—' }}</b>
        </span>
        <AppIcon :name="open ? 'close' : 'layers'" :size="20" />
      </button>
      <button class="btn btn--primary bar__cta" @click="toContact">Получить расчёт</button>
    </div>

    <div class="body card">
      <label class="pkg">
        <span>Пакет</span>
        <select :value="state.config.package || 'auto'" @change="onPackage">
          <option value="auto">{{ state.config.package ? 'Подобрать автоматически' : `Автоматически: ${currentPackage.name}` }}</option>
          <option v-for="p in state.catalog.packages" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </label>

      <div v-if="usedGroups.length" class="meters">
        <div v-for="g in usedGroups" :key="g.id" class="meter">
          <div class="meter__top">
            <span>{{ g.name }}</span>
            <span>{{ counts[g.id] }} / {{ limit(g.id) === Infinity ? '∞' : limit(g.id) }}</span>
          </div>
          <div class="meter__bar"><i :style="{ width: pct(g) + '%' }" :class="{ full: pct(g) >= 100 }" /></div>
        </div>
      </div>

      <ul v-if="q" class="sections" :class="{ busy: state.quoting }">
        <li v-for="p in q.parts" :key="p.id">
          <span>{{ p.name }}<small>{{ p.hint }}</small></span>
          <b :class="{ zero: !p.total }">{{ p.total ? formatMoney(p.total, base) : '—' }}</b>
        </li>
      </ul>
      <p v-if="q?.empty" class="empty">
        <AppIcon name="info" :size="16" />
        Выберите пакет или добавьте устройства — стоимость появится здесь и будет расти по мере выбора.
      </p>

      <div class="total">
        <div class="total__row">
          <button class="view" type="button" title="Переключить: система → устройства → оборудование → итого" @click="nextView">
            {{ shown ? shown.label : 'Стоимость системы' }}
            <AppIcon name="refresh" :size="15" :stroke="2.2" />
          </button>
          <select v-model="state.currency" aria-label="Валюта">
            <option v-for="c in CURRENCIES" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <b :class="{ busy: state.quoting }" aria-live="polite">{{ shownTotal || '—' }}</b>
        <small v-if="state.currency !== base && q">{{ formatMoney(shown.value, base) }} · курс на {{ new Date(state.catalog.currency.ratesDate).toLocaleDateString('ru-RU') }}</small>
        <small>Предварительный расчёт</small>
        <small v-if="state.quoteError" class="err">{{ state.quoteError }}</small>
      </div>

      <div v-if="q?.subscriptions?.length" class="subs">
        <div class="subs__head">Подписка <small>отдельно от итога</small></div>
        <div v-for="x in q.subscriptions" :key="x.id" class="subs__row">
          <span>{{ x.name }}</span>
          <b>{{ money(x.price) }} / {{ x.period }}</b>
        </div>
      </div>

      <div v-if="q?.cheaper" class="cheaper">
        <AppIcon name="wallet" :size="20" />
        <div>
          Ваша конфигурация укладывается в пакет <b>«{{ q.cheaper.name }}»</b> — дешевле на
          <b>{{ formatMoney(q.cheaper.saving, base) }}</b>.
          <button @click="choosePackage(q.cheaper.package)">Перейти на «{{ q.cheaper.name }}»</button>
        </div>
      </div>

      <button class="btn btn--primary btn--block" @click="toContact">Получить подробный расчёт</button>
      <button class="reset" @click="reset">Начать заново</button>
    </div>
  </aside>
</template>

<style scoped>
.summary {
  position: sticky;
  top: 88px;
}

.bar {
  display: none;
}

.body {
  padding: 22px;
  display: grid;
  gap: 18px;
  background: var(--card-grad);
  box-shadow: var(--shadow);
}

.pkg {
  display: grid;
  gap: 6px;
}

.pkg span {
  font-size: 13px;
  font-weight: 700;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

select {
  width: 100%;
  padding: 11px 12px;
  border-radius: 12px;
  border: 1px solid var(--line-2);
  background: var(--surface);
  font-weight: 700;
}

.meters {
  display: grid;
  gap: 10px;
}

.meter__top {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 4px;
}

.meter__top span:last-child {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: var(--text);
}

.meter__bar {
  height: 6px;
  border-radius: 6px;
  background: var(--fill-2);
  overflow: hidden;
}

.meter__bar i {
  display: block;
  height: 100%;
  border-radius: 6px;
  background: var(--cool);
  transition: width 0.3s;
}

.meter__bar i.full {
  background: var(--accent-2);
}

.sections {
  list-style: none;
  padding: 14px 0 0;
  margin: 0;
  border-top: 1px solid var(--line);
  display: grid;
  gap: 8px;
  font-size: 14px;
  transition: opacity 0.2s;
}

.sections li {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: var(--muted);
}

.sections small {
  display: block;
  font-size: 12px;
  color: var(--dim);
  line-height: 1.35;
}

.sections b.zero {
  color: var(--dim);
  font-weight: 600;
}

.empty {
  display: flex;
  gap: 8px;
  margin: -6px 0 0;
  font-size: 13px;
  color: var(--muted);
}

.empty svg {
  flex: none;
  margin-top: 2px;
  color: var(--accent);
}

.sections b {
  color: var(--text);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.busy {
  opacity: 0.55;
}

.total {
  display: grid;
  gap: 2px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.total__row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 700;
}

.total__row select {
  width: auto;
  padding: 5px 8px;
  font-size: 14px;
}

.total > b {
  font-size: 32px;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  transition: opacity 0.2s;
}

.total small {
  color: var(--muted);
  font-size: 13px;
}

.total .err {
  color: var(--danger);
}

.cheaper {
  display: flex;
  gap: 10px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(94, 224, 143, 0.12);
  font-size: 14px;
}

.cheaper svg {
  flex: none;
  color: var(--ok);
}

.cheaper button {
  display: block;
  margin-top: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ok);
  font-weight: 800;
  text-decoration: underline;
}

.reset {
  border: 0;
  background: none;
  color: var(--dim);
  font-size: 14px;
  justify-self: center;
}

.reset:hover {
  color: var(--danger);
}

@media (max-width: 1024px) {
  .summary {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    top: auto;
    z-index: 45;
  }

  .bar {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
    background: var(--header-bg);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-top: 1px solid var(--line);
  }

  .bar__toggle {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 12px;
    border-radius: 12px;
    border: 1px solid var(--line-2);
    background: transparent;
    text-align: left;
    min-width: 0;
  }

  .bar__toggle small {
    display: block;
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .bar__toggle b {
    font-size: 18px;
    font-variant-numeric: tabular-nums;
  }

  .bar__cta {
    min-height: 50px;
    padding: 0 18px;
  }

  .body {
    display: none;
    max-height: 70vh;
    overflow-y: auto;
    border-radius: 20px 20px 0 0;
  }

  .open .body {
    display: grid;
    position: absolute;
    left: 0;
    right: 0;
    bottom: 100%;
  }
}

@media (max-width: 420px) {
  .bar__cta {
    padding: 0 12px;
    font-size: 14px;
  }
}
.view {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}

.view svg {
  color: var(--accent);
  flex: none;
  transition: transform 0.3s ease;
}

.view:hover svg {
  transform: rotate(90deg);
}

.view:hover {
  color: var(--accent);
}
.subs {
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px dashed var(--line-2);
  font-size: 14px;
}

.subs__head {
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.subs__head small {
  margin-left: 6px;
  text-transform: none;
  letter-spacing: 0;
  font-weight: 500;
  color: var(--dim);
}

.subs__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.subs__row b {
  white-space: nowrap;
}
</style>
