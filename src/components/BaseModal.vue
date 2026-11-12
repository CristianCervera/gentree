<script setup>
import { onBeforeUnmount, onMounted } from 'vue';

defineProps({
  title: { type: String, required: true },
  width: { type: String, default: '480px' },
});
const emit = defineEmits(['close']);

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
          <button class="icon-btn" aria-label="Cerrar" @click="emit('close')">✕</button>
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
  background: rgba(35, 38, 31, 0.45);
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
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--c-border);
}
</style>
