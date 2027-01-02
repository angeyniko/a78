<script setup>
// Двухцветные иконки проблем: мягкая заливка + контур.
const ICONS = {
  plc: {
    fill: 'M4 6h16v12H4z',
    stroke: 'M4 6h16v12H4zM7 6V3.5M10 6V3.5M14 6V3.5M17 6V3.5M7 18v2.5M10 18v2.5M14 18v2.5M17 18v2.5M11 9h6v4h-6zM7.5 9.5h.01M7.5 12.5h.01M7 15.5h10',
  },
  doc: {
    fill: 'M6 3h8l4 4v14H6z',
    stroke: 'M6 3h8l4 4v14H6zM14 3v4h4M10 11.5a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M12 17.5h.01',
  },
  alarm: {
    fill: 'M12 3.5 2.5 20h19z',
    stroke: 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.2h.01M4.5 4.5l1.6 1.6M19.5 4.5l-1.6 1.6M12 1v.01',
  },
  gauge: {
    fill: 'M3 17a9 9 0 0 1 18 0z',
    stroke: 'M3 17a9 9 0 0 1 18 0M3 17h18M12 8v1.8M7.2 10.2l1.3 1.3M16.8 10.2l-1.3 1.3M5 14h1.6M17.4 14H19M12 17l-3.2-4.2M13.2 17a1.2 1.2 0 1 1-2.4 0',
  },
};

const items = [
  {
    icon: 'plc',
    pain: 'Контроллер снят с производства, запчасти не найти',
    fix: 'Переносим логику на современный ПЛК, сохраняя привычную работу оборудования.',
  },
  {
    icon: 'doc',
    pain: 'Нет схем и программы, разработчик системы недоступен',
    fix: 'Восстанавливаем схемы и алгоритм по месту и передаём полный комплект документации.',
  },
  {
    icon: 'alarm',
    pain: 'Частые остановы и аварии без понятной причины',
    fix: 'Диагностика, журнал аварий и защиты — видно, что, где и почему остановилось.',
  },
  {
    icon: 'gauge',
    pain: 'Ручное управление и «на глаз», нет данных о работе',
    fix: 'Автоматические режимы, регулирование, архивы и мониторинг с компьютера или телефона.',
  },
];
</script>

<template>
  <section id="signs" class="section section--alt">
    <div class="container">
      <div v-reveal class="section-head section-head--center">
        <div class="eyebrow">Знакомо?</div>
        <h2 class="h2">Когда пора модернизировать систему управления</h2>
        <p class="lead">Устаревшая автоматика — это простои, риски и зависимость от одного человека. Вот что меняется после наших работ.</p>
      </div>

      <div class="grid">
        <article v-for="(it, i) in items" :key="it.pain" v-reveal="i * 80" class="card item">
          <div class="item__icon">
            <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path class="duo" :d="ICONS[it.icon].fill" />
              <path :d="ICONS[it.icon].stroke" />
            </svg>
          </div>
          <p class="item__pain">{{ it.pain }}</p>
          <div class="item__fix">
            <span class="item__tag">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              Решение
            </span>
            <p>{{ it.fix }}</p>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.item {
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  transition: transform 0.25s, border-color 0.25s;
}

.item:hover {
  transform: translateY(-4px);
  border-color: rgba(255, 181, 71, 0.35);
}

.item__icon {
  position: relative;
  width: 68px;
  height: 68px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  margin-bottom: 22px;
  color: var(--accent);
  border: 1px solid rgba(255, 181, 71, 0.4);
  transition: border-color 0.25s;
}

.item:hover .item__icon {
  border-color: rgba(255, 181, 71, 0.7);
}

.duo {
  fill: currentColor;
  stroke: none;
  opacity: 0.18;
}

.item__pain {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  margin: 0 0 20px;
  min-height: calc(1.35em * 3); /* пунктир и «Решение» — на одной линии во всех карточках */
}

.item__fix {
  padding-top: 18px;
  border-top: 1px dashed var(--line-2);
}

.item__tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: var(--ok);
  margin-bottom: 6px;
}

.item__fix p {
  margin: 0;
  color: var(--muted);
  font-size: 15px;
}

@media (max-width: 1024px) {
  .grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
