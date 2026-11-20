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
const backdrop = ref(null);
let lastFocus = null;

/*
 * iOS: el teclado no cambia el tamaño de la ventana, solo el del «visual viewport».
 * Ajustamos el fondo de la hoja a la zona visible para que el formulario quepa encima
 * del teclado y se pueda desplazar.
 */
const vv = window.visualViewport;
// Hojas abiertas a la vez (p. ej. una sobre otra): el bloqueo de scroll se quita con la última
const openSheets = () => Number(document.documentElement.dataset.openSheets || 0);
const setOpenSheets = (n) => {
  document.documentElement.dataset.openSheets = String(n);
  document.documentElement.classList.toggle('modal-open', n > 0);
};
function fitToVisualViewport() {
  if (!vv || !backdrop.value) return;
  backdrop.value.style.height = `${vv.height}px`;
  backdrop.value.style.top = `${vv.offsetTop}px`;
}
// Mantiene el campo enfocado a la vista cuando aparece el teclado
function onFocusIn(e) {
  if (e.target.matches?.('input, textarea, select')) setTimeout(() => e.target.scrollIntoView({ block: 'nearest' }), 300);
}

const onKey = (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  e.preventDefault(); // que la misma tecla no la procese también la vista de debajo
  emit('close');
};
onMounted(async () => {
  lastFocus = document.activeElement;
  document.addEventListener('keydown', onKey);
  vv?.addEventListener('resize', fitToVisualViewport);
  vv?.addEventListener('scroll', fitToVisualViewport);
  setOpenSheets(openSheets() + 1);
  await nextTick();
  fitToVisualViewport();
  if (!sheet.value?.contains(document.activeElement)) sheet.value?.focus();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey);
  vv?.removeEventListener('resize', fitToVisualViewport);
  vv?.removeEventListener('scroll', fitToVisualViewport);
  setOpenSheets(Math.max(0, openSheets() - 1));
  lastFocus?.focus?.();
});
</script>

<template>
  <Teleport to="body">
    <div ref="backdrop" class="sheet-backdrop" @mousedown.self="emit('close')" @focusin="onFocusIn">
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
  top: 0;
  left: 0;
  right: 0;
  height: 100%;
  z-index: 500;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--c-overlay);
  animation: fade-in 0.2s ease-out;
}
.sheet {
  width: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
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
  flex-shrink: 0;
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
  /* min-height: 0 permite que el contenido se encoja dentro de la hoja y se desplace */
  flex: 1 1 auto;
  min-height: 0;
  padding: 10px 24px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.sheet__footer {
  flex-shrink: 0;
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
