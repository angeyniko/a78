<script setup>
// Двухцветные иконки проблем: мягкая заливка + контур.
// ВРЕМЕННО: вариант оформления выбирается в адресе — /prom/?icons=1|2|3 (после выбора оставить один).
const ICONS = {
  plc: {
    fill: 'M4 6h16v12H4z',
    stroke: 'M4 6h16v12H4zM7 6V3.5M10 6V3.5M14 6V3.5M17 6V3.5M7 18v2.5M10 18v2.5M14 18v2.5M17 18v2.5M11 9h6v4h-6zM7.5 9.5h.01M7.5 12.5h.01M7 15.5h10',
    badge: 'M7 7l10 10M17 7 7 17',
  },
  doc: {
    fill: 'M6 3h8l4 4v14H6z',
    stroke: 'M6 3h8l4 4v14H6zM14 3v4h4M10 11.5a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M12 17.5h.01',
    badge: 'M8.5 8.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.5h.01',
  },
  alarm: {
    fill: 'M12 3.5 2.5 20h19z',
    stroke: 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.2h.01M4.5 4.5l1.6 1.6M19.5 4.5l-1.6 1.6M12 1v.01',
    badge: 'M12 5v9M12 19h.01',
  },
  gauge: {
    fill: 'M3 17a9 9 0 0 1 18 0z',
    stroke: 'M3 17a9 9 0 0 1 18 0M3 17h18M12 8v1.8M7.2 10.2l1.3 1.3M16.8 10.2l-1.3 1.3M5 14h1.6M17.4 14H19M12 17l-3.2-4.2M13.2 17a1.2 1.2 0 1 1-2.4 0',
    badge: 'M4 12c2.5-5 5.5 5 8 0s5.5 5 8 0',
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

const variant = ['1', '2', '3'].includes(new URLSearchParams(location.search).get('icons'))
  ? new URLSearchParams(location.search).get('icons')
  : '1';
</script>

<template>
  <section id="signs" class="section section--alt" :class="'v' + variant">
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
            <span class="item__badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8"
                stroke-linecap="round" stroke-linejoin="round"><path :d="ICONS[it.icon].badge" /></svg>
            </span>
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
}

.duo {
  fill: currentColor;
  stroke: none;
  opacity: 0.18;
}

.item__badge {
  display: none;
}

/* Вариант 1: мягкая оранжевая плитка, двухцветная иконка */
.v1 .item__icon {
  background: rgba(255, 181, 71, 0.14);
}

.v1 .item:hover .item__icon {
  background: rgba(255, 181, 71, 0.22);
}

/* Вариант 2: градиентная плитка, как знак в логотипе */
.v2 .item__icon {
  background: var(--accent-grad);
  color: var(--on-accent);
  box-shadow: 0 8px 24px rgba(255, 150, 60, 0.28);
}

.v2 .duo {
  opacity: 0.22;
}

/* Вариант 3: контурная плитка и значок-«индикатор» неисправности в углу */
.v3 .item__icon {
  background: var(--fill);
  border: 1px solid rgba(255, 181, 71, 0.45);
}

.v3 .item__badge {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--accent-grad);
  color: var(--on-accent);
  box-shadow: 0 0 0 3px var(--surface);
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
