<script setup>
import { computed, onMounted, ref, watch, nextTick } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import ConfHeader from './components/ConfHeader.vue';
import StepNav from './components/StepNav.vue';
import PackageStep from './components/PackageStep.vue';
import DeviceStep from './components/DeviceStep.vue';
import FunctionsStep from './components/FunctionsStep.vue';
import SpecStep from './components/SpecStep.vue';
import ContactStep from './components/ContactStep.vue';
import SummaryPanel from './components/SummaryPanel.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';
import { state, steps, init, goStep } from './store.js';

onMounted(init);

const step = computed(() => steps.value[state.step]);

// «Подтолкнуть» к кнопке «Далее» после выбора пакета: прокрутить к ней, поставить фокус, включить пульсацию.
const nextBtn = ref(null);
const pulse = ref(false);
watch(() => state.nudge, async () => {
  await nextTick();
  const el = nextBtn.value;
  if (!el) return;
  pulse.value = false;
  requestAnimationFrame(() => { pulse.value = true; }); // перезапуск анимации при повторном выборе
  const r = el.getBoundingClientRect();
  if (r.top < 90 || r.bottom > window.innerHeight - 90) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  }
  el.focus({ preventScroll: true });
});
watch(() => state.step, () => { pulse.value = false; });
const isLast = computed(() => state.step === steps.value.length - 1);
const nextLabel = computed(() => {
  const next = steps.value[state.step + 1];
  if (!next) return '';
  if (next.id === 'spec') return 'Показать спецификацию';
  if (next.id === 'contact') return 'Получить расчёт';
  return `Далее: ${next.title}`;
});
</script>

<template>
  <ConfHeader />
  <main class="conf">
    <div class="container">
      <div v-if="state.loadError" class="state card">
        <AppIcon name="info" :size="32" />
        <p>{{ state.loadError }}</p>
        <a class="btn btn--primary" href="/home/">На главную</a>
      </div>

      <div v-else-if="!state.catalog" class="state">
        <span class="loader" aria-hidden="true" />
        <p>Загружаем конфигуратор…</p>
      </div>

      <template v-else>
        <div class="intro">
          <h1>Конфигуратор умного дома</h1>
          <p>Соберите систему под себя — стоимость пересчитывается сразу. Выбор сохраняется, можно вернуться в любой момент.</p>
        </div>

        <StepNav />

        <div class="layout">
          <section class="panel card" :aria-label="step.title">
            <Transition name="fade" mode="out-in">
              <PackageStep v-if="step.id === 'package'" key="package" />
              <DeviceStep v-else-if="step.kind === 'devices'" :key="step.id" :step="step" />
              <FunctionsStep v-else-if="step.id === 'functions'" key="functions" />
              <SpecStep v-else-if="step.id === 'spec'" key="spec" />
              <ContactStep v-else key="contact" />
            </Transition>

            <div class="panel__nav">
              <button v-if="state.step > 0" class="btn btn--ghost" @click="goStep(state.step - 1)">
                <AppIcon name="back" :size="18" :stroke="2.2" />Назад
              </button>
              <button v-if="!isLast" ref="nextBtn" class="btn btn--primary btn--next" :class="{ pulse }" @click="goStep(state.step + 1)">
                {{ nextLabel }}<AppIcon name="arrow" :size="18" :stroke="2.2" />
              </button>
            </div>
          </section>

          <SummaryPanel />
        </div>
      </template>
    </div>
  </main>
  <ConfirmDialog />
</template>

<style scoped>
.conf {
  padding: 100px 0 80px;
  min-height: 100vh;
}

.intro {
  margin-bottom: 24px;
}

h1 {
  font-size: clamp(28px, 4vw, 40px);
  letter-spacing: -0.02em;
  line-height: 1.15;
  margin: 0 0 8px;
}

.intro p {
  margin: 0;
  color: var(--muted);
  max-width: 720px;
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 24px;
  align-items: start;
}

.panel {
  padding: 32px;
  min-height: 480px;
  display: flex;
  flex-direction: column;
}

.panel > :first-child {
  flex: 1;
}

.panel__nav {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid var(--line);
}

.panel__nav .btn--primary {
  margin-left: auto;
}

/* призыв к действию после выбора пакета */
.btn--next.pulse {
  animation: next-pulse 1.6s ease-in-out infinite;
}

.btn--next.pulse svg {
  animation: next-arrow 1.6s ease-in-out infinite;
}

@keyframes next-pulse {
  0% {
    transform: scale(1);
    box-shadow: var(--glow), 0 0 0 0 rgba(255, 150, 60, 0.6);
  }
  40% {
    transform: scale(1.045);
  }
  70% {
    box-shadow: var(--glow), 0 0 0 14px rgba(255, 150, 60, 0);
  }
  80%,
  100% {
    transform: scale(1);
    box-shadow: var(--glow), 0 0 0 14px rgba(255, 150, 60, 0);
  }
}

@keyframes next-arrow {
  0%,
  100% {
    transform: translateX(0);
  }
  50% {
    transform: translateX(5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .btn--next.pulse,
  .btn--next.pulse svg {
    animation: none;
  }

  .btn--next.pulse {
    box-shadow: var(--glow), 0 0 0 3px rgba(255, 150, 60, 0.45);
  }
}

.state {
  min-height: 50vh;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 16px;
  text-align: center;
  color: var(--muted);
  padding: 40px 20px;
}

.state svg {
  color: var(--accent);
}

.loader {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 3px solid var(--line-2);
  border-top-color: var(--accent);
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s, transform 0.18s;
}

.fade-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1024px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .conf {
    padding: 84px 0 140px;
  }

  .panel {
    padding: 20px 16px;
    min-height: 0;
  }

  .panel__nav {
    flex-direction: column-reverse;
  }

  .panel__nav .btn {
    width: 100%;
  }
}
</style>
