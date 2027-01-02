<script setup>
import { ref } from 'vue';
import AppIcon from './AppIcon.vue';
import { formatMoney } from '../configurator/money.js';

// Рекомендуемое оборудование пакета (общее управление): итог, по нажатию — состав с ценами.
defineProps({
  items: { type: Array, required: true },
  total: { type: Number, required: true },
  currency: { type: String, default: 'BYN' },
});

const open = ref(false);
const uid = Math.random().toString(36).slice(2, 8);
</script>

<template>
  <div class="eq" :class="{ open }">
    <button
      type="button"
      class="eq__toggle"
      :aria-expanded="open"
      :aria-controls="`eq-${uid}`"
      @click.stop="open = !open"
    >
      <span class="eq__label">
        <small>Рекомендуемое оборудование</small>
        <b>{{ formatMoney(total, currency) }}</b>
      </span>
      <AppIcon name="plus" :size="18" :stroke="2.2" class="eq__icon" />
    </button>
    <div :id="`eq-${uid}`" class="eq__body">
      <div>
        <ul>
          <li v-for="it in items" :key="it.id || it.name">
            <span>{{ it.name }}</span>
            <b>{{ formatMoney(it.price, currency) }}</b>
          </li>
        </ul>
        <p>Общее управление системой. Добавляется к стоимости системы и устройств.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.eq {
  border-top: 1px dashed var(--line-2);
  margin-top: auto;
  padding-top: 12px;
}

.eq__toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border: 0;
  background: none;
  text-align: left;
}

.eq__label small {
  display: block;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}

.eq__label b {
  font-size: 18px;
  color: var(--accent);
}

.eq__icon {
  flex: none;
  color: var(--muted);
  transition: transform 0.25s;
}

.open .eq__icon {
  transform: rotate(45deg);
  color: var(--accent);
}

.eq__body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.25s ease;
}

.open .eq__body {
  grid-template-rows: 1fr;
}

.eq__body > div {
  overflow: hidden;
}

ul {
  list-style: none;
  padding: 6px 0 0;
  margin: 0;
  display: grid;
  gap: 6px;
  font-size: 14px;
}

li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--muted);
}

li b {
  flex: none;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

p {
  margin: 8px 0 2px;
  font-size: 12.5px;
  color: var(--dim);
}
</style>
