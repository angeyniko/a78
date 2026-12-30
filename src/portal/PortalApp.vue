<script setup>
import TheHeader from '../components/TheHeader.vue';
import TheFooter from '../components/TheFooter.vue';
import LeadModal from '../components/LeadModal.vue';
import AppIcon from '../components/AppIcon.vue';
import { site } from '../config.js';

const directions = [
  {
    href: '/prom/',
    tone: 'warm',
    icon: 'factory',
    eyebrow: 'Для предприятий',
    title: 'Промышленная автоматизация',
    text: 'Системы управления промышленным оборудованием под ключ. Модернизируем устаревшие системы и восстанавливаем неисправные.',
    points: ['Шкафы управления, ПЛК, панели оператора', 'Модернизация без долгой остановки', 'Восстановление систем без документации'],
  },
  {
    href: '/home/',
    tone: 'cool',
    icon: 'home',
    eyebrow: 'Для дома и квартиры',
    title: 'Домашняя автоматизация',
    text: 'Умный дом под ключ: свет, отопление, камеры, замок и защита от протечек в одном приложении и в Telegram.',
    points: ['Работает без интернета', 'Без абонентской платы', 'Расчёт стоимости за 1 минуту'],
  },
];
</script>

<template>
  <TheHeader
    :links="[]"
    tagline="автоматизация"
    icon="chip"
    :cta-lead="{ type: 'consultation', title: 'Бесплатная консультация', subtitle: 'Расскажите о задаче: дом или производство — подскажем, с чего начать', source: 'главная: выбор направления' }"
  />
  <main class="portal">
    <div class="portal__bg" aria-hidden="true" />
    <div class="container portal__in">
      <div class="portal__head">
        <div class="badge"><span class="pulse-dot" />{{ site.brand }} · {{ site.city }}</div>
        <h1>Автоматизация, которая <span class="grad-text">работает на&nbsp;вас</span></h1>
        <p class="portal__sub">Выберите направление: управление промышленным оборудованием или умный дом.</p>
      </div>

      <div class="dirs">
        <a v-for="(d, i) in directions" :key="d.href" v-reveal="i * 90" :href="d.href" class="dir" :class="'dir--' + d.tone">
          <span class="dir__glow" aria-hidden="true" />
          <span class="dir__icon"><AppIcon :name="d.icon" :size="34" :stroke="1.8" /></span>
          <span class="eyebrow">{{ d.eyebrow }}</span>
          <h2>{{ d.title }}</h2>
          <p>{{ d.text }}</p>
          <ul>
            <li v-for="pt in d.points" :key="pt"><AppIcon name="check" :size="18" :stroke="2.6" />{{ pt }}</li>
          </ul>
          <span class="dir__go">
            Перейти
            <AppIcon name="arrow" :size="20" :stroke="2.2" />
          </span>
        </a>
      </div>
    </div>
  </main>
  <TheFooter title="промышленная и домашняя автоматизация" icon="chip" />
  <LeadModal />
</template>

<style scoped>
.portal {
  position: relative;
  overflow: hidden;
  padding: 150px 0 110px;
  min-height: 100vh;
  min-height: 100svh;
}

.portal__bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(600px 420px at 25% 65%, rgba(255, 150, 60, 0.16), transparent 70%),
    radial-gradient(600px 420px at 80% 60%, rgba(79, 209, 197, 0.12), transparent 70%),
    linear-gradient(var(--grid) 1px, transparent 1px) 0 0 / 56px 56px,
    linear-gradient(90deg, var(--grid) 1px, transparent 1px) 0 0 / 56px 56px;
  mask-image: linear-gradient(to bottom, #000 70%, transparent);
}

.portal__in {
  position: relative;
}

.portal__head {
  text-align: center;
  margin-bottom: 56px;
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
  font-size: clamp(36px, 5.2vw, 64px);
  line-height: 1.05;
  letter-spacing: -0.03em;
  font-weight: 800;
  margin: 0 auto 20px;
  max-width: 900px;
  text-wrap: balance;
}

.portal__sub {
  font-size: clamp(17px, 1.7vw, 20px);
  color: var(--muted);
  margin: 0 auto;
  max-width: 620px;
}

.dirs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.dir {
  --tone: var(--accent);
  --tone-bg: rgba(255, 181, 71, 0.12);
  --tone-line: rgba(255, 181, 71, 0.45);
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 40px 36px 34px;
  border-radius: 28px;
  background: var(--card-grad);
  border: 1px solid var(--line-2);
  box-shadow: var(--shadow);
  transition: transform 0.25s, border-color 0.25s;
}

.dir--cool {
  --tone: var(--cool);
  --tone-bg: rgba(79, 209, 197, 0.12);
  --tone-line: rgba(79, 209, 197, 0.45);
}

.dir:hover {
  transform: translateY(-4px);
  border-color: var(--tone-line);
}

.dir__glow {
  position: absolute;
  top: -120px;
  right: -120px;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--tone-bg), transparent 70%);
  pointer-events: none;
}

.dir__icon {
  width: 68px;
  height: 68px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  background: var(--tone-bg);
  color: var(--tone);
  margin-bottom: 26px;
}

.dir--warm .dir__icon {
  background: var(--accent-grad);
  color: var(--on-accent);
}

.dir .eyebrow {
  color: var(--tone);
  margin-bottom: 10px;
}

.dir h2 {
  font-size: clamp(26px, 2.8vw, 34px);
  line-height: 1.15;
  letter-spacing: -0.02em;
  margin: 0 0 12px;
}

.dir p {
  color: var(--muted);
  margin: 0 0 22px;
}

.dir ul {
  list-style: none;
  padding: 0;
  margin: 0 0 30px;
  display: grid;
  gap: 10px;
  font-weight: 600;
  font-size: 15px;
}

.dir li {
  display: flex;
  align-items: center;
  gap: 10px;
}

.dir li svg {
  color: var(--ok);
  flex: none;
}

.dir__go {
  margin-top: auto;
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 54px;
  padding: 0 28px;
  border-radius: 14px;
  font-weight: 700;
  background: var(--fill);
  border: 1px solid var(--line-2);
  transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
}

.dir--warm .dir__go {
  background: var(--accent-grad);
  color: var(--on-accent);
  border-color: transparent;
  box-shadow: var(--glow);
}

.dir--cool:hover .dir__go {
  border-color: var(--tone-line);
  color: var(--tone);
}

.dir__go svg {
  transition: transform 0.2s;
}

.dir:hover .dir__go svg {
  transform: translateX(4px);
}

@media (max-width: 900px) {
  .portal {
    padding: 112px 0 80px;
  }

  .dirs {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .dir {
    padding: 30px 20px 24px;
  }

  .dir__go {
    align-self: stretch;
    justify-content: center;
  }
}
</style>
