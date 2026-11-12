<script setup>
import { onBeforeUnmount, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps({
  title: { type: String, required: true },
  width: { type: String, default: '480px' },
});
const emit = defineEmits(['close']);
const { t } = useI18n();

const onKey = (e) => e.key === 'Escape' && emit('close');
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" @mousedown.self="emit('close')">
      <div class="modal card" role="dialog" aria-modal="true" :aria-label="title" :style="{ maxWidth: width }">
        <header class="modal__header">
          <h2>{{ title }}</h2>
          <button class="icon-btn" :aria-label="t('common.close')" @click="emit('close')">✕</button>
        </header>
        <div class="modal__body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="modal__footer">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--c-overlay);
  display: grid;
  place-items: center;
  padding: 16px;
  z-index: 500;
}
.modal {
  width: 100%;
  max-height: calc(100dvh - 32px);
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-lg);
}
.modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 8px;
}
.modal__header h2 {
  margin: 0;
}
.modal__body {
  padding: 8px 20px 16px;
  overflow-y: auto;
}
.modal__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--c-border);
}
/* En móvil los diálogos se muestran como hoja inferior */
@media (max-width: 640px) {
  .modal-backdrop {
    place-items: end stretch;
    padding: 0;
  }
  .modal {
    max-width: none !important;
    max-height: 92dvh;
    border-radius: 18px 18px 0 0;
    border-bottom: none;
    animation: sheet-up 0.22s ease-out;
  }
  .modal__header {
    padding-top: 20px;
    position: relative;
  }
  .modal__header::before {
    content: '';
    position: absolute;
    top: 7px;
    left: 50%;
    transform: translateX(-50%);
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: var(--c-border);
  }
  .modal__footer {
    padding-bottom: calc(16px + var(--safe-bottom));
  }
  .modal__footer :deep(.btn) {
    flex: 1;
  }
}
@keyframes sheet-up {
  from {
    transform: translateY(40px);
    opacity: 0;
  }
}
</style>
