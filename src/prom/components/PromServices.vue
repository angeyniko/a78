<script setup>
import AppIcon from '../../components/AppIcon.vue';
import { openLead } from '../../store.js';
import { promLead } from '../leads.js';

const services = [
  {
    task: 'new',
    icon: 'cabinet',
    tag: 'С нуля',
    title: 'Новая система управления',
    text: 'Для нового оборудования, линии или объекта: от технического задания до пусконаладки и обучения персонала.',
    items: [
      'Обследование объекта и техническое задание',
      'Проект: схемы, спецификации, алгоритмы',
      'Сборка и испытание шкафов управления',
      'Программирование ПЛК, панелей оператора, SCADA',
      'Монтаж, пусконаладка, обучение персонала',
    ],
    cta: 'Обсудить новый проект',
  },
  {
    task: 'modernize',
    icon: 'refresh',
    tag: 'Работающая система',
    title: 'Модернизация',
    text: 'Устаревший контроллер, нет запчастей, ручное управление или нет данных о работе — обновляем систему по частям или целиком.',
    items: [
      'Замена снятых с производства ПЛК и панелей',
      'Перенос и доработка программы под новое железо',
      'Частотное регулирование и энергосбережение',
      'Диспетчеризация, архивы, удалённый мониторинг',
      'Работы поэтапно, в плановые остановки',
    ],
    cta: 'Обсудить модернизацию',
    featured: true,
  },
  {
    task: 'repair',
    icon: 'tool',
    tag: 'Неисправная система',
    title: 'Восстановление и ремонт',
    text: 'Оборудование стоит или работает с ошибками, а разработчика системы уже не найти. Разберёмся и вернём в работу.',
    items: [
      'Выездная диагностика и поиск неисправности',
      'Восстановление схем и программы без документации',
      'Замена вышедших из строя модулей и приводов',
      'Временное решение, чтобы быстрее запустить линию',
      'Документация по итогам работ',
    ],
    cta: 'Нужен ремонт',
  },
];

const ask = (s) => openLead(promLead(s.task, { title: s.title, source: `услуги: ${s.title}` }));
</script>

<template>
  <section id="services" class="section">
    <div class="container">
      <div v-reveal class="section-head section-head--center">
        <div class="eyebrow">Услуги</div>
        <h2 class="h2">Берём на себя систему управления целиком</h2>
        <p class="lead">Новый объект, устаревшая автоматика или неисправность — одна команда отвечает за результат от обследования до запуска.</p>
      </div>

      <div class="grid">
        <article v-for="(s, i) in services" :key="s.task" v-reveal="i * 90" class="srv" :class="{ 'srv--featured': s.featured }">
          <div class="srv__head">
            <span class="srv__icon"><AppIcon :name="s.icon" :size="30" /></span>
            <span class="srv__tag">{{ s.tag }}</span>
          </div>
          <h3>{{ s.title }}</h3>
          <p class="srv__text">{{ s.text }}</p>
          <ul>
            <li v-for="it in s.items" :key="it"><AppIcon name="check" :size="18" :stroke="2.6" />{{ it }}</li>
          </ul>
          <button class="btn btn--block btn--ghost"  @click="ask(s)">
            {{ s.cta }}
            <AppIcon name="arrow" :size="20" :stroke="2.2" />
          </button>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  align-items: stretch;
}

.srv {
  display: flex;
  flex-direction: column;
  padding: 32px 28px 28px;
  border-radius: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  transition: transform 0.25s, border-color 0.25s, box-shadow 0.25s;
}

.srv:hover {
  transform: translateY(-4px);
  border-color: var(--hover-line);
  box-shadow: var(--hover-ring);
}

.srv--featured {
  background: var(--card-grad);
  border-color: rgba(255, 181, 71, 0.45);
  box-shadow: var(--shadow);
}

.srv--featured:hover {
  box-shadow: var(--shadow), var(--hover-ring);
}

.srv__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 22px;
}

.srv__icon {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 181, 71, 0.4);
  color: var(--accent);
  transition: border-color 0.25s;
}

.srv:hover .srv__icon {
  border-color: rgba(255, 181, 71, 0.7);
}

.srv__tag {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--line-2);
}

h3 {
  font-size: 24px;
  line-height: 1.2;
  margin: 0 0 10px;
}

.srv__text {
  color: var(--muted);
  font-size: 15px;
  margin: 0 0 22px;
}

ul {
  list-style: none;
  padding: 22px 0 0;
  margin: 0 0 28px;
  border-top: 1px dashed var(--line-2);
  display: grid;
  gap: 10px;
  font-size: 15px;
  font-weight: 600;
}

li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  line-height: 1.4;
}

li svg {
  flex: none;
  color: var(--ok);
  margin-top: 1px;
}

.btn {
  margin-top: auto;
}

@media (max-width: 1024px) {
  .grid {
    grid-template-columns: 1fr;
    max-width: 640px;
    margin: 0 auto;
  }
}

@media (max-width: 560px) {
  .srv {
    padding: 26px 18px 20px;
  }
}
</style>
