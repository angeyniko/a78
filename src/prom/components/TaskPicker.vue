<script setup>
import { TASKS } from '../leads.js';

const model = defineModel({ type: String, default: '' });
</script>

<template>
  <fieldset class="tasks">
    <legend>Что нужно сделать</legend>
    <div class="chips">
      <label v-for="t in TASKS" :key="t.id" class="chip" :class="{ active: model === t.id }">
        <input v-model="model" type="radio" name="prom-task" :value="t.id" class="sr-only" />
        {{ t.label }}
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.tasks {
  border: 0;
  padding: 0;
  margin: 0 0 16px;
  min-width: 0;
  display: grid;
  gap: 6px;
}

legend {
  font-size: 14px;
  font-weight: 600;
  color: var(--muted);
  padding: 0;
  margin-bottom: 6px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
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
</style>
