import { site } from '../config.js';

// Заявки со страницы промышленной автоматизации: тип 'industrial', задача — в поле task
// (варианты — INDUSTRIAL_TASKS в server/validate.js).
export const TASKS = [
  { id: 'new', label: 'Новая система' },
  { id: 'modernize', label: 'Модернизация' },
  { id: 'repair', label: 'Ремонт / восстановление' },
  { id: 'service', label: 'Сервис' },
];

const COMMENT = 'Например: насосная станция, 3 насоса, контроллер снят с производства, нет программы';

export function promLead(task, { title, subtitle, source }) {
  return {
    type: 'industrial',
    title,
    subtitle: subtitle || `Инженер перезвонит за ${site.responseTime} и уточнит детали по оборудованию`,
    source,
    extra: task ? { task } : {},
    submitLabel: 'Обсудить задачу',
    showComment: true,
    commentPlaceholder: COMMENT,
  };
}

export const promCommentPlaceholder = COMMENT;
