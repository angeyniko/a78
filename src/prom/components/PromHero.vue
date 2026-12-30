<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import AppIcon from '../../components/AppIcon.vue';
import { site } from '../../config.js';
import { openLead } from '../../store.js';
import { promLead } from '../leads.js';

const notes = [
  { icon: 'activity', text: 'Давление в коллекторе 4,2 бар — в норме', tone: 'ok' },
  { icon: 'alert', text: 'Н-2: перегрев двигателя. Автоматический переход на резервный насос', tone: 'danger' },
  { icon: 'chip', text: 'ПЛК: связь с преобразователем частоты восстановлена', tone: 'cool' },
  { icon: 'doc', text: 'Отчёт за смену сформирован и отправлен', tone: 'warm' },
];
const idx = ref(0);
let timer;
onMounted(() => { timer = setInterval(() => { idx.value = (idx.value + 1) % notes.length; }, 3200); });
onBeforeUnmount(() => clearInterval(timer));

const trend = [52, 55, 50, 58, 62, 60, 57, 63, 61, 66, 64, 60, 62, 65, 63, 67];
const points = trend.map((v, i) => `${(i / (trend.length - 1)) * 300},${100 - v}`).join(' ');

const discuss = () => openLead(promLead('', { title: 'Обсудить задачу с инженером', source: 'первый экран' }));
const repair = () => openLead(promLead('repair', {
  title: 'Диагностика неисправной системы',
  subtitle: 'Опишите, что случилось с оборудованием, — подскажем, как быстрее вернуть его в работу',
  source: 'первый экран: неисправность',
}));
</script>

<template>
  <section id="top" class="hero">
    <div class="hero__bg" aria-hidden="true" />
    <div class="container hero__in">
      <div class="hero__text">
        <div class="badge">
          <span class="pulse-dot" />
          Промышленная автоматизация · {{ site.city }}
        </div>
        <h1>
          Системы управления <span class="grad-text">промышленным оборудованием</span> под&nbsp;ключ
        </h1>
        <p class="hero__sub">
          Проектируем и внедряем новые системы управления, модернизируем устаревшие
          и восстанавливаем неисправные — даже без документации и исходной программы.
        </p>

        <div class="hero__cta">
          <button class="btn btn--primary btn--lg" @click="discuss">
            Обсудить задачу
            <AppIcon name="arrow" :size="20" :stroke="2.2" />
          </button>
          <button class="btn btn--ghost btn--lg" @click="repair">
            <AppIcon name="alert" :size="20" />
            Оборудование стоит
          </button>
        </div>

        <ul class="hero__trust">
          <li><AppIcon name="cabinet" :size="20" />Шкафы управления</li>
          <li><AppIcon name="chip" :size="20" />ПЛК, HMI, SCADA</li>
          <li><AppIcon name="refresh" :size="20" />Модернизация и ремонт</li>
        </ul>
      </div>

      <div class="hero__visual" aria-hidden="true">
        <div class="panel">
          <div class="panel__top">
            <div>
              <div class="panel__title">Насосная станция</div>
              <div class="panel__status"><span class="pulse-dot" />Автоматический режим</div>
            </div>
            <div class="panel__temp">4.2<small>бар</small></div>
          </div>

          <div class="tiles">
            <div class="tile tile--on"><AppIcon name="fan" /><b>Насос Н-1</b><small>Работа · 48 Гц</small></div>
            <div class="tile tile--res"><AppIcon name="fan" /><b>Насос Н-2</b><small>Резерв</small></div>
            <div class="tile tile--ok"><AppIcon name="valve" /><b>Задвижка</b><small>Открыта · 65%</small></div>
            <div class="tile"><AppIcon name="chip" /><b>ПЛК</b><small>Связь · OK</small></div>
          </div>

          <div class="trend">
            <span class="trend__label">Давление, бар · 1 ч</span>
            <svg viewBox="0 0 300 100" preserveAspectRatio="none">
              <polyline class="trend__sp" points="0,38 300,38" />
              <polyline class="trend__fill" :points="`0,100 ${points} 300,100`" />
              <polyline class="trend__line" :points="points" />
            </svg>
          </div>

          <div class="energy">
            <span>Наработка по сменам</span>
            <div class="bars">
              <i v-for="(h, i) in [70, 85, 60, 90, 75, 80, 95, 65, 85, 70, 88, 78]" :key="i" :style="{ height: h + '%' }" />
            </div>
          </div>
        </div>

        <Transition name="note" mode="out-in">
          <div :key="idx" class="note" :class="'note--' + notes[idx].tone">
            <span class="note__icon"><AppIcon :name="notes[idx].icon" :size="20" /></span>
            <div>
              <small>Панель оператора · сейчас</small>
              <p>{{ notes[idx].text }}</p>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  padding: 150px 0 100px;
  overflow: hidden;
}

.hero__bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(600px 400px at 78% 30%, rgba(255, 150, 60, 0.18), transparent 70%),
    radial-gradient(500px 400px at 10% 80%, rgba(79, 209, 197, 0.1), transparent 70%),
    linear-gradient(var(--grid) 1px, transparent 1px) 0 0 / 56px 56px,
    linear-gradient(90deg, var(--grid) 1px, transparent 1px) 0 0 / 56px 56px;
  mask-image: linear-gradient(to bottom, #000 60%, transparent);
}

.hero__in {
  position: relative;
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 64px;
  align-items: center;
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid var(--line-2);
  background: var(--fill);
  font-size: 14px;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: 26px;
}

h1 {
  font-size: clamp(36px, 5vw, 62px);
  line-height: 1.05;
  letter-spacing: -0.03em;
  font-weight: 800;
  margin: 0 0 24px;
  text-wrap: balance;
}

.hero__sub {
  font-size: clamp(17px, 1.7vw, 20px);
  color: var(--muted);
  margin: 0 0 36px;
  max-width: 580px;
}

.hero__cta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 36px;
}

.hero__cta .btn--ghost svg {
  color: var(--danger);
}

.hero__trust {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 28px;
  color: var(--muted);
  font-size: 15px;
  font-weight: 600;
}

.hero__trust li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero__trust svg {
  color: var(--accent);
}

/* --- визуал: панель оператора --- */
.hero__visual {
  position: relative;
}

.panel {
  position: relative;
  padding: 24px;
  border-radius: 28px;
  background: var(--card-grad);
  border: 1px solid var(--line-2);
  box-shadow: var(--shadow), inset 0 1px 0 var(--fill-2);
  transform: perspective(1400px) rotateY(-8deg) rotateX(3deg);
  animation: float 7s ease-in-out infinite;
}

@keyframes float {
  50% { transform: perspective(1400px) rotateY(-6deg) rotateX(2deg) translateY(-10px); }
}

.panel__top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}

.panel__title {
  font-size: 20px;
  font-weight: 800;
}

.panel__status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--ok);
}

.panel__temp {
  font-size: 40px;
  font-weight: 300;
  letter-spacing: -0.03em;
  line-height: 1.1;
}

.panel__temp small {
  font-size: 15px;
  font-weight: 600;
  color: var(--muted);
  margin-left: 4px;
  letter-spacing: 0;
}

.tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 14px;
}

.tile {
  padding: 14px;
  border-radius: 16px;
  background: var(--fill);
  border: 1px solid var(--line);
  display: grid;
  gap: 2px;
  color: var(--muted);
}

.tile b {
  color: var(--text);
  font-size: 15px;
  margin-top: 8px;
}

.tile small {
  font-size: 13px;
}

.tile--on {
  background: rgba(255, 181, 71, 0.1);
  border-color: rgba(255, 181, 71, 0.3);
}

.tile--on svg {
  color: var(--accent);
  filter: drop-shadow(0 0 8px rgba(255, 181, 71, 0.6));
  animation: spin 3s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.tile--res svg {
  color: var(--cool);
}

.tile--ok svg {
  color: var(--ok);
}

.trend {
  position: relative;
  height: 130px;
  border-radius: 16px;
  overflow: hidden;
  margin-bottom: 14px;
  padding: 34px 0 0;
  background:
    linear-gradient(var(--grid) 1px, transparent 1px) 0 0 / 100% 24px,
    var(--fill);
  border: 1px solid var(--line);
}

.trend svg {
  width: 100%;
  height: 100%;
}

.trend__label {
  position: absolute;
  top: 10px;
  left: 12px;
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}

.trend__line {
  fill: none;
  stroke: var(--cool);
  stroke-width: 2.5;
  vector-effect: non-scaling-stroke;
}

.trend__fill {
  fill: rgba(79, 209, 197, 0.12);
  stroke: none;
}

.trend__sp {
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.5;
  stroke-dasharray: 6 5;
  vector-effect: non-scaling-stroke;
}

.energy {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
  color: var(--muted);
}

.bars {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 36px;
}

.bars i {
  width: 8px;
  border-radius: 3px;
  background: linear-gradient(to top, rgba(255, 181, 71, 0.35), var(--accent));
}

.note {
  position: absolute;
  left: -40px;
  bottom: -34px;
  width: min(340px, 90%);
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px 16px;
  border-radius: 18px;
  background: var(--surface);
  border: 1px solid var(--line-2);
  box-shadow: var(--shadow);
  backdrop-filter: blur(10px);
}

.note small {
  display: block;
  font-size: 12px;
  color: var(--dim);
}

.note p {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
}

.note__icon {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
}

.note--ok .note__icon { background: rgba(94, 224, 143, 0.15); color: var(--ok); }
.note--danger .note__icon { background: rgba(255, 93, 108, 0.15); color: var(--danger); }
.note--warm .note__icon { background: rgba(255, 181, 71, 0.15); color: var(--accent); }
.note--cool .note__icon { background: rgba(79, 209, 197, 0.15); color: var(--cool); }

.note-enter-active,
.note-leave-active {
  transition: opacity 0.35s, transform 0.35s;
}

.note-enter-from {
  opacity: 0;
  transform: translateY(12px);
}

.note-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 960px) {
  .hero {
    padding: 112px 0 90px;
  }

  .hero__in {
    grid-template-columns: 1fr;
    gap: 56px;
  }

  .panel {
    transform: none;
    animation: none;
    max-width: 480px;
    margin: 0 auto;
  }

  .note {
    left: 50%;
    transform: translateX(-50%);
    bottom: -40px;
  }

  .note-enter-from,
  .note-leave-to {
    transform: translateX(-50%);
  }
}

@media (max-width: 560px) {
  .hero__cta .btn {
    width: 100%;
  }

  .panel {
    padding: 18px;
  }
}
</style>
