<script setup>
import { useI18n } from 'vue-i18n';
import { useToastStore } from '@/stores/toast.js';

const { t: tr } = useI18n();

const toast = useToastStore();

function run(t) {
  t.action.run();
  toast.dismiss(t.id);
}
</script>

<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toast.items" :key="t.id" class="toast" :class="`toast--${t.type}`" role="status">
        <span class="toast__msg">{{ t.message }}</span>
        <button v-if="t.action" class="toast__action" @click="run(t)">{{ t.action.label }}</button>
        <button class="toast__close" :aria-label="tr('common.close')" @click="toast.dismiss(t.id)">✕</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  bottom: calc(20px + var(--tabbar-h));
  right: 20px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: min(420px, calc(100vw - 40px));
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--radius);
  background: var(--c-toast);
  color: #fff;
  box-shadow: var(--shadow-lg);
  font-size: 0.92rem;
}
.toast--success {
  background: var(--c-primary);
  color: var(--c-on-primary);
}
.toast--error {
  background: var(--c-danger);
  color: var(--c-on-primary);
}
.toast__msg {
  flex: 1;
}
.toast__action {
  background: rgba(127, 127, 127, 0.25);
  color: inherit;
  border: none;
  border-radius: 6px;
  padding: 4px 10px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.toast__close {
  background: none;
  border: none;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
}
.toast-enter-active,
.toast-leave-active {
  transition: all 0.2s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
@media (max-width: 640px) {
  .toasts {
    left: 12px;
    right: 12px;
    bottom: calc(12px + var(--tabbar-h));
    max-width: none;
  }
}
</style>
