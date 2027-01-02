<script setup>
import AppIcon from '../../components/AppIcon.vue';

const objects = [
  { icon: 'drop', title: 'Насосные станции', text: 'Водоснабжение, повышение давления, КНС, каскадное управление насосами.' },
  { icon: 'flame', title: 'Котельные и тепловые пункты', text: 'Регулирование температуры, защиты, погодозависимое управление.' },
  { icon: 'fan', title: 'Вентиляция и климат', text: 'Приточно-вытяжные установки, цеха, склады, чистые помещения.' },
  { icon: 'flow', title: 'Конвейеры и линии', text: 'Транспортёры, фасовка, дозирование, взаимные блокировки узлов.' },
  { icon: 'gear', title: 'Станки и установки', text: 'Прессы, печи, сушилки, мешалки, компрессорные и другое оборудование.' },
  { icon: 'activity', title: 'Диспетчеризация', text: 'Сбор данных, архивы, тревоги и удалённый мониторинг объектов.' },
];

const stack = [
  { icon: 'cabinet', label: 'Шкафы управления и силовые щиты' },
  { icon: 'chip', label: 'Программируемые контроллеры (ПЛК)' },
  { icon: 'monitor', label: 'Панели оператора и SCADA' },
  { icon: 'bolt', label: 'Частотные преобразователи и УПП' },
  { icon: 'gauge', label: 'Датчики, КИП и исполнительные механизмы' },
  { icon: 'doc', label: 'Проектная и исполнительная документация' },
];
</script>

<template>
  <section id="scope" class="section">
    <div class="container">
      <div v-reveal class="section-head section-head--center">
        <div class="eyebrow">Что автоматизируем</div>
        <h2 class="h2">Оборудование и объекты, с которыми работаем</h2>
        <p class="lead">Если вашего оборудования нет в списке — расскажите о нём: оценим задачу бесплатно.</p>
      </div>

      <div class="objects">
        <article v-for="(o, i) in objects" :key="o.title" v-reveal="(i % 3) * 80" class="card obj">
          <span class="obj__icon"><AppIcon :name="o.icon" :size="26" /></span>
          <div>
            <h3>{{ o.title }}</h3>
            <p>{{ o.text }}</p>
          </div>
        </article>
      </div>

      <div v-reveal class="stack card">
        <div class="stack__title">
          <div class="eyebrow">Из чего состоит система</div>
          <p>Подбираем оборудование под задачу и бюджет, в том числе с учётом доступности запчастей.</p>
        </div>
        <ul>
          <li v-for="s in stack" :key="s.label"><span><AppIcon :name="s.icon" :size="20" /></span>{{ s.label }}</li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.objects {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}

.obj {
  display: flex;
  gap: 18px;
  padding: 26px 24px;
  transition: transform 0.25s, border-color 0.25s, background-color 0.25s;
}

.obj:hover {
  transform: translateY(-4px);
  border-color: rgba(255, 181, 71, 0.35);
  background-color: var(--hover-tint);
}

.obj__icon {
  flex: none;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: rgba(255, 181, 71, 0.12);
  color: var(--accent);
}

.obj h3 {
  font-size: 18px;
  margin: 2px 0 6px;
}

.obj p {
  margin: 0;
  font-size: 15px;
  color: var(--muted);
}

.stack {
  margin-top: 28px;
  padding: 32px;
  display: grid;
  grid-template-columns: 0.8fr 1.6fr;
  gap: 32px;
  align-items: center;
  background: var(--card-grad);
  border-color: var(--line-2);
}

.stack__title .eyebrow {
  margin-bottom: 10px;
}

.stack__title p {
  margin: 0;
  color: var(--muted);
  font-size: 15px;
}

.stack ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 24px;
  font-weight: 600;
  font-size: 15px;
}

.stack li {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stack li span {
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: rgba(79, 209, 197, 0.12);
  color: var(--cool);
}

@media (max-width: 1024px) {
  .objects {
    grid-template-columns: repeat(2, 1fr);
  }

  .stack {
    grid-template-columns: 1fr;
    gap: 22px;
  }
}

@media (max-width: 600px) {
  .objects {
    grid-template-columns: 1fr;
  }

  .stack {
    padding: 24px 18px;
  }

  .stack ul {
    grid-template-columns: 1fr;
  }
}
</style>
