<script setup>
import { useI18n } from 'vue-i18n';
import { useToastStore } from '@/stores/toast.js';
import AppIcon from './AppIcon.vue';

const { t: tr } = useI18n();
const toast = useToastStore();
const ICON = { success: 'check', error: 'close', info: 'chat' };

function run(t) {
  t.action.run();
  toast.dismiss(t.id);
}
</script>

<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toast.items" :key="t.id" class="toast" :class="`toast--${t.type}`" role="status">
        <span class="toast__icon"><AppIcon :name="t.icon || ICON[t.type]" :size="16" :stroke="2.4" /></span>
        <span class="toast__msg">{{ t.message }}</span>
        <button v-if="t.action" class="toast__action" @click="run(t)">{{ t.action.label }}</button>
        <button class="toast__close" :aria-label="tr('common.close')" @click="toast.dismiss(t.id)">
          <AppIcon name="close" :size="14" :stroke="2.4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  left: 50%;
  bottom: calc(24px + var(--tabbar-h));
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: min(440px, calc(100vw - 24px));
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 10px 10px 12px;
  border-radius: 18px;
  background: var(--c-toast);
  -webkit-backdrop-filter: var(--blur);
  backdrop-filter: var(--blur);
  color: #fff;
  box-shadow: var(--shadow-lg);
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.35;
}
.toast__icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.18);
}
.toast--success .toast__icon {
  background: #30d158;
  color: #00230b;
}
.toast--error .toast__icon {
  background: #ff453a;
}
.toast__msg {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.toast__action {
  flex-shrink: 0;
  min-height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.toast__close {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: rgba(255, 255, 255, 0.6);
  cursor: pointer;
}
.toast__close:hover {
  background: rgba(255, 255, 255, 0.12);
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.25s, transform 0.35s var(--ease);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.96);
}
</style>
