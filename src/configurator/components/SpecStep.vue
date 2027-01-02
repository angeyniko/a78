<script setup>
import { computed } from 'vue';
import AppIcon from '../../components/AppIcon.vue';
import { state, goStep, steps } from '../store.js';
import { formatMoney } from '../money.js';

const q = computed(() => state.quote);
const base = computed(() => state.catalog.currency.base);
const ratesDate = computed(() => new Date(state.catalog.currency.ratesDate).toLocaleDateString('ru-RU'));
const stepIndex = (id) => steps.value.findIndex((s) => s.id === id);
function editStep(s) {
  if (s.id === 'equipment') return 0;
  if (s.id === 'setup') return 1;
  if (s.id === 'functions' || s.id === 'addons' || s.id === 'custom') return stepIndex('functions');
  return stepIndex(s.id);
}
const sectionsOf = (partId) => q.value.sections.filter((s) => s.part === partId);
const EMPTY = {
  system: 'Появится после выбора устройств',
  devices: 'Устройства ещё не выбраны',
  equipment: 'Появится после выбора пакета или устройств',
};
</script>

<template>
  <div>
    <h2>Спецификация системы</h2>
    <p class="sub">Проверьте состав. Подробную спецификацию с ценами по каждой позиции мы подготовим и пришлём вам.</p>

    <div v-if="!q" class="loading">Считаем…</div>
    <template v-else>
      <div class="pkg-line">
        <AppIcon name="layers" :size="20" />
        <span>Пакет <b>«{{ q.packageName }}»</b>, уровень системы {{ q.level }}</span>
        <span v-if="q.auto" class="tag">подобран автоматически</span>
      </div>

      <div class="table" :class="{ busy: state.quoting }">
        <div v-for="p in q.parts" :key="p.id" class="part">
          <header class="part__head">
            <div>
              <h3>{{ p.name }}</h3>
              <small>{{ p.hint }}</small>
            </div>
            <span class="sum">{{ p.total ? formatMoney(p.total, base) : '—' }}</span>
          </header>

          <p v-if="!sectionsOf(p.id).length" class="empty">{{ EMPTY[p.id] }}</p>

          <section v-for="s in sectionsOf(p.id)" :key="s.id" class="sec">
            <header>
              <h4>{{ s.name }}</h4>
              <span class="sec__sum">{{ s.id === 'custom' ? 'по запросу' : formatMoney(s.total, base) }}</span>
              <button v-if="editStep(s) >= 0" class="edit" :aria-label="`Изменить: ${s.name}`" @click="goStep(editStep(s))">Изменить</button>
            </header>
            <ul>
              <li v-for="(it, i) in s.items" :key="it.id || i">
                <span>{{ it.name }}<em v-if="it.free" class="free">в паре, бесплатно</em></span>
                <span class="qty">{{
                  it.onRequest ? 'по запросу'
                  : it.price != null ? formatMoney(it.price, base)
                  : s.id === 'functions' ? 'вкл.'
                  : it.total != null ? `× ${it.qty} / ${formatMoney(it.total, base)}`
                  : `× ${it.qty}`
                }}</span>
              </li>
            </ul>
          </section>
        </div>

        <div class="total">
          <span>Итого{{ q.isFrom ? ', от' : '' }}</span>
          <b>{{ formatMoney(q.total, base) }}</b>
        </div>
        <p v-if="state.currency !== base && q.totals[state.currency] != null" class="conv">
          ≈ {{ formatMoney(q.totals[state.currency], state.currency) }} по курсу на {{ ratesDate }}
        </p>
      </div>

      <div v-if="q.subscriptions?.length" class="subs">
        <header>
          <div>
            <h3>Подписка</h3>
            <small>Регулярный платёж — в итог не входит</small>
          </div>
          <button class="edit" @click="goStep(stepIndex('functions'))">Изменить</button>
        </header>
        <ul>
          <li v-for="x in q.subscriptions" :key="x.id">
            <span>{{ x.name }}</span>
            <b>{{ formatMoney(x.price, base) }} / {{ x.period }}</b>
          </li>
        </ul>
      </div>

      <p class="note">
        <AppIcon name="info" :size="16" />
        Предварительный расчёт. Стоимость системы — подключение и настройка устройств и функции, стоимость устройств —
        сами датчики, выключатели, камеры и т. д., оборудование — общее управление системой.
        Окончательная цена — после осмотра объекта инженером.
      </p>
    </template>
  </div>
</template>

<style scoped>
h2 {
  margin: 0 0 8px;
  font-size: 26px;
  letter-spacing: -0.01em;
}

.sub {
  margin: 0 0 20px;
  color: var(--muted);
}

.pkg-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(255, 181, 71, 0.1);
  margin-bottom: 16px;
}

.pkg-line svg {
  color: var(--accent);
}

.tag {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--fill-2);
  font-size: 13px;
  color: var(--muted);
}

.table {
  border: 1px solid var(--line);
  border-radius: 16px;
  overflow: hidden;
  transition: opacity 0.2s;
}

.table.busy {
  opacity: 0.6;
}

.part {
  border-bottom: 1px solid var(--line);
}

.part__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  background: rgba(255, 181, 71, 0.08);
}

.part__head small {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.empty {
  margin: 0;
  padding: 12px 18px 14px;
  color: var(--dim);
  font-size: 14px;
}

.sec {
  padding: 14px 18px;
}

.sec + .sec {
  border-top: 1px dashed var(--line-2);
}

h4 {
  margin: 0;
  font-size: 15px;
  flex: 1;
}

.sec__sum {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.sec header {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

h3 {
  margin: 0;
  font-size: 17px;
  flex: 1;
}

.sum {
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.edit {
  border: 0;
  background: none;
  color: var(--accent);
  font-size: 13px;
  font-weight: 700;
  padding: 0;
}

ul {
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
  display: grid;
  gap: 4px;
}

li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 15px;
  color: var(--muted);
}

.qty {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.total {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 18px;
  background: var(--fill-2);
}

.total span {
  font-weight: 700;
}

.total b {
  font-size: 28px;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.conv {
  margin: 0;
  padding: 0 18px 16px;
  background: var(--fill-2);
  text-align: right;
  color: var(--muted);
  font-size: 14px;
}

.note {
  display: flex;
  gap: 8px;
  margin: 16px 0 0;
  font-size: 14px;
  color: var(--muted);
}

.note svg {
  flex: none;
  margin-top: 3px;
  color: var(--accent);
}

.loading {
  color: var(--muted);
}

@media (max-width: 640px) {
  h2 {
    font-size: 22px;
  }

  .sec {
    padding: 14px;
  }

  .total b {
    font-size: 24px;
  }
}
.free {
  margin-left: 8px;
  font-style: normal;
  font-size: 12px;
  font-weight: 700;
  color: var(--ok);
}
.subs {
  margin-top: 16px;
  padding: 14px 18px;
  border-radius: 16px;
  border: 1px dashed var(--line-2);
}

.subs header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.subs h3 {
  margin: 0;
  font-size: 17px;
}

.subs small {
  color: var(--muted);
  font-size: 13px;
}

.subs ul {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
}

.subs li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
}

.subs li b {
  white-space: nowrap;
}
</style>
