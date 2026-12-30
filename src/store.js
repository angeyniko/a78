import { reactive } from 'vue';

export const leadModal = reactive({
  open: false, type: 'consultation', title: '', subtitle: '', source: '', extra: {},
  submitLabel: '', showComment: false, commentPlaceholder: '',
});

export function openLead({
  type = 'consultation', title = 'Бесплатная консультация', subtitle = '', source = '', extra = {},
  submitLabel = '', showComment = false, commentPlaceholder = '',
} = {}) {
  Object.assign(leadModal, { open: true, type, title, subtitle, source, extra, submitLabel, showComment, commentPlaceholder });
}

export function closeLead() {
  leadModal.open = false;
}
