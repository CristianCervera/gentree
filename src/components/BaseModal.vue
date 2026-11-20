<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AppIcon from './AppIcon.vue';

/** Hoja modal: centrada en escritorio y anclada abajo (con tirador) en móvil, como las sheets de iOS. */
defineProps({
  title: { type: String, required: true },
  width: { type: String, default: '500px' },
});
const emit = defineEmits(['close']);
const { t } = useI18n();
const sheet = ref(null);
let lastFocus = null;

const onKey = (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  e.preventDefault(); // que la misma tecla no la procese también la vista de debajo
  emit('close');
};
onMounted(async () => {
  lastFocus = document.activeElement;
  document.addEventListener('keydown', onKey);
  await nextTick();
  if (!sheet.value?.contains(document.activeElement)) sheet.value?.focus();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey);
  lastFocus?.focus?.();
});
</script>

<template>
  <Teleport to="body">
    <div class="sheet-backdrop" @mousedown.self="emit('close')">
      <div
        ref="sheet"
        class="sheet"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
        :style="{ maxWidth: width }"
      >
        <header class="sheet__header">
          <h2 class="sheet__title">{{ title }}</h2>
          <button class="icon-btn icon-btn--filled icon-btn--sm sheet__close" :aria-label="t('common.close')" @click="emit('close')">
            <AppIcon name="close" :size="16" :stroke="2.4" />
          </button>
        </header>
        <div class="sheet__body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="sheet__footer">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 500;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--c-overlay);
  animation: fade-in 0.2s ease-out;
}
.sheet {
  width: 100%;
  max-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-xl);
  background: var(--c-surface);
  box-shadow: var(--shadow-lg);
  outline: none;
  animation: sheet-in 0.32s var(--ease);
}
:root[data-theme='dark'] .sheet {
  background: #1c1c1e;
  box-shadow: var(--shadow-lg), inset 0 0 0 1px rgba(255, 255, 255, 0.06);
}
.sheet__header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60px;
  padding: 14px 56px 6px;
}
.sheet__title {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 600;
  text-align: center;
  line-height: 1.3;
}
.sheet__close {
  position: absolute;
  top: 14px;
  right: 14px;
}
.sheet__body {
  padding: 10px 24px 20px;
  overflow-y: auto;
}
.sheet__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 24px 22px;
}
@keyframes fade-in {
  from {
    opacity: 0;
  }
}
@keyframes sheet-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
}
@keyframes sheet-up {
  from {
    transform: translateY(100%);
  }
}

@media (max-width: 767px) {
  .sheet-backdrop {
    place-items: end stretch;
    padding: calc(12px + var(--safe-top)) 0 0;
  }
  .sheet {
    max-width: none !important;
    max-height: 100%;
    border-radius: 14px 14px 0 0;
    animation: sheet-up 0.38s var(--ease);
  }
  .sheet__header::before {
    content: '';
    position: absolute;
    top: 6px;
    left: 50%;
    width: 36px;
    height: 5px;
    border-radius: 3px;
    transform: translateX(-50%);
    background: var(--c-fill-2);
  }
  .sheet__body {
    padding: 8px 16px 16px;
  }
  .sheet__footer {
    padding: 12px 16px calc(14px + var(--safe-bottom));
  }
  .sheet__footer :deep(.btn) {
    flex: 1;
    min-height: 50px;
    border-radius: var(--radius);
    font-size: 1.0625rem;
  }
}
</style>
