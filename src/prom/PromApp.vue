<script setup>
import { ref, computed } from 'vue';
import TheHeader from '../components/TheHeader.vue';
import StepsSection from '../components/StepsSection.vue';
import FaqSection from '../components/FaqSection.vue';
import FinalCta from '../components/FinalCta.vue';
import TheFooter from '../components/TheFooter.vue';
import LeadModal from '../components/LeadModal.vue';
import MobileBar from '../components/MobileBar.vue';
import ExitIntent from '../components/ExitIntent.vue';
import PromHero from './components/PromHero.vue';
import PromServices from './components/PromServices.vue';
import PromSigns from './components/PromSigns.vue';
import PromScope from './components/PromScope.vue';
import TaskPicker from './components/TaskPicker.vue';
import { site } from '../config.js';
import { promLead, promCommentPlaceholder } from './leads.js';

const links = [
  { href: '#services', label: 'Услуги' },
  { href: '#signs', label: 'Модернизация' },
  { href: '#scope', label: 'Объекты' },
  { href: '#steps', label: 'Как работаем' },
  { href: '#faq', label: 'Вопросы' },
];

const steps = [
  { icon: 'chat', title: 'Заявка и разговор с инженером', text: `Перезваниваем за ${site.responseTime}, выясняем, что за оборудование и какая задача. Бесплатно.` },
  { icon: 'ruler', title: 'Обследование объекта', text: 'Инженер выезжает на объект, изучает оборудование и существующую автоматику, фиксирует требования.' },
  { icon: 'clipboard', title: 'Проект и смета', text: 'Предлагаем техническое решение, сроки и прозрачную смету. Согласуем график работ под ваше производство.' },
  { icon: 'cabinet', title: 'Сборка и программирование', text: 'Собираем шкафы, пишем программы ПЛК и панели оператора, проверяем всё на стенде до выезда.' },
  { icon: 'tool', title: 'Монтаж и пусконаладка', text: 'Подключаем, запускаем, настраиваем режимы на работающем оборудовании, обучаем персонал.' },
  { icon: 'doc', title: 'Документация и сервис', text: 'Передаём схемы, программы и инструкции. Даём гарантию и остаёмся на связи для сопровождения.' },
];

const faq = [
  {
    q: 'Можно ли модернизировать систему без долгой остановки производства?',
    a: 'Да. Новый шкаф и программу собираем и проверяем заранее, а переключение проводим в плановую остановку или выходные. Если нужно, модернизируем по частям — узел за узлом.',
  },
  {
    q: 'Документации и программы нет, разработчик недоступен. Возьмётесь?',
    a: 'Да, это частая ситуация. Восстанавливаем схемы и алгоритм работы по месту, при возможности считываем программу из контроллера. По итогам передаём полный комплект документации.',
  },
  {
    q: 'Оборудование импортное, запчастей больше нет. Что делать?',
    a: 'Подберём доступные аналоги контроллеров, панелей и приводов и перенесём на них логику работы. Оборудование будет работать как прежде, а запчасти можно будет купить.',
  },
  {
    q: 'Сколько стоит и от чего зависит цена?',
    a: 'Зависит от объёма: количества сигналов и узлов, нужен ли новый шкаф, есть ли документация. После обследования даём смету с вариантами — например, частичная модернизация или полная замена.',
  },
  {
    q: 'Даёте ли гарантию и документацию?',
    a: 'Да. На выполненные работы даём гарантию, передаём электрические схемы, программы контроллеров и панелей, инструкцию для персонала.',
  },
  {
    q: 'Можно ли следить за оборудованием удалённо?',
    a: 'Да. Настраиваем диспетчеризацию: состояние, аварии и архивы на компьютере в диспетчерской или на телефоне, с уведомлениями. Удалённый доступ делаем защищённым и только по согласованию со службой безопасности.',
  },
];

const task = ref('');
const formExtra = computed(() => (task.value ? { task: task.value } : {}));

const headerLead = promLead('', { title: 'Обсудить задачу с инженером', source: 'шапка' });
const stepsLead = promLead('', { title: 'Заявка на обследование', subtitle: 'Согласуем удобное время выезда инженера на объект', source: 'как работаем' });
const faqLead = promLead('', { title: 'Задать вопрос инженеру', subtitle: 'Ответим на вопросы по вашему оборудованию', source: 'FAQ' });
const barLead = promLead('', { title: 'Обсудить задачу с инженером', source: 'мобильная плашка' });
const exitLead = promLead('', {
  title: 'Остались вопросы?',
  subtitle: 'Оставьте номер — инженер перезвонит и бесплатно подскажет, с чего начать модернизацию или ремонт.',
  source: 'окно при уходе',
});
</script>

<template>
  <TheHeader :links="links" tagline="промавтоматика" icon="factory" cta-label="Обсудить задачу" :cta-lead="headerLead" />
  <main>
    <PromHero />
    <PromServices />
    <PromSigns />
    <PromScope />
    <StepsSection
      :steps="steps"
      title="От заявки до работающей системы"
      lead="Ведём проект целиком: одна команда отвечает за проект, сборку, программу и запуск."
      cta-label="Заказать обследование объекта"
      :cta-lead="stepsLead"
    />
    <FaqSection :items="faq" lead="Не нашли ответ? Инженер проконсультирует бесплатно." :ask-lead="faqLead" />
    <FinalCta
      title="Расскажите о&nbsp;задаче — предложим решение и&nbsp;смету"
      :lead="`Перезвоним за ${site.responseTime}, зададим вопросы по оборудованию и предложим, как решить задачу быстрее и дешевле.`"
      :perks="['Консультация ни к чему не обязывает', 'Выезд инженера и обследование объекта', 'Смета с вариантами: частичная или полная модернизация']"
      form-type="industrial"
      :form-extra="formExtra"
      submit-label="Обсудить задачу"
      :comment-placeholder="promCommentPlaceholder"
    >
      <template #before-form><TaskPicker v-model="task" /></template>
    </FinalCta>
  </main>
  <TheFooter title="промышленная автоматизация" icon="factory" />
  <LeadModal />
  <MobileBar label="Обсудить задачу" :lead="barLead" />
  <ExitIntent :lead="exitLead" />
</template>
