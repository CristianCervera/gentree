<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AppIcon from './AppIcon.vue';

/**
 * Hoja modal.
 * - Escritorio: tarjeta centrada con los botones abajo.
 * - Móvil: hoja de altura completa al estilo iOS, con «Cancelar» y la acción principal en
 *   la barra superior. Así el teclado nunca tapa los botones: solo cubre parte del contenido,
 *   que se puede desplazar.
 */
defineProps({
  title: { type: String, required: true },
  width: { type: String, default: '500px' },
});
const emit = defineEmits(['close']);
const { t } = useI18n();
const sheet = ref(null);
let lastFocus = null;

// Hojas abiertas a la vez (p. ej. una sobre otra): el bloqueo de scroll se quita con la última
const openSheets = () => Number(document.documentElement.dataset.openSheets || 0);
const setOpenSheets = (n) => {
  document.documentElement.dataset.openSheets = String(n);
  document.documentElement.classList.toggle('modal-open', n > 0);
};

/*
 * Con el teclado abierto, parte del contenido queda debajo. Reservamos ese espacio al final
 * del contenido (--kb) para poder desplazar cualquier campo por encima del teclado.
 * No se cambia el tamaño de la hoja: solo se añade margen de desplazamiento.
 */
const vv = window.visualViewport;
function updateKeyboardSpace() {
  if (!vv || !sheet.value) return;
  const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  sheet.value.style.setProperty('--kb', `${Math.round(kb)}px`);
}
function onFocusIn(e) {
  if (!e.target.matches?.('input:not([type="file"]), textarea, select')) return;
  setTimeout(() => {
    updateKeyboardSpace();
    e.target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 350);
}

const onKey = (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  e.preventDefault(); // que la misma tecla no la procese también la vista de debajo
  emit('close');
};
onMounted(async () => {
  lastFocus = document.activeElement;
  document.addEventListener('keydown', onKey);
  vv?.addEventListener('resize', updateKeyboardSpace);
  setOpenSheets(openSheets() + 1);
  await nextTick();
  if (!sheet.value?.contains(document.activeElement)) sheet.value?.focus();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey);
  vv?.removeEventListener('resize', updateKeyboardSpace);
  setOpenSheets(Math.max(0, openSheets() - 1));
  lastFocus?.focus?.();
});
</script>

<template>
  <Teleport to="body">
    <div class="sheet-backdrop" @mousedown.self="emit('close')">
      <div
        ref="sheet"
        class="sheet"
        :class="{ 'sheet--actions': $slots.footer }"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
        :style="{ maxWidth: width }"
        @focusin="onFocusIn"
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
  max-height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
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

/* ---------- Móvil: hoja de altura completa con barra de acciones arriba (estilo iOS) ---------- */
@media (max-width: 767px) {
  .sheet-backdrop {
    place-items: end stretch;
    padding: calc(10px + var(--safe-top)) 0 0;
  }
  .sheet {
    max-width: none !important;
    height: 100%;
    max-height: none;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    border-radius: 12px 12px 0 0;
    animation: sheet-up 0.4s var(--ease);
  }
  /* Tirador */
  .sheet::before {
    content: '';
    grid-row: 1;
    grid-column: 2;
    align-self: start;
    width: 36px;
    height: 5px;
    margin-top: 6px;
    border-radius: 3px;
    background: var(--c-fill-2);
  }
  /* El título y el botón de cerrar pasan a ser celdas de la cuadrícula */
  .sheet__header {
    display: contents;
  }
  .sheet__title {
    grid-row: 2;
    grid-column: 1 / -1;
    padding: 4px 20px 10px;
    font-size: 1.0625rem;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .sheet__close {
    position: static;
    grid-row: 1;
    grid-column: 3;
    justify-self: end;
    margin: 12px 12px 0;
  }
  /* Con acciones propias, «Cancelar» sustituye al botón de cerrar */
  .sheet--actions .sheet__close {
    display: none;
  }
  .sheet__body {
    grid-row: 3;
    grid-column: 1 / -1;
    padding: 4px 16px calc(24px + var(--safe-bottom));
    border-top: 1px solid var(--c-border);
  }
  /* Espacio extra para poder desplazar cualquier campo por encima del teclado */
  .sheet__body::after {
    content: '';
    display: block;
    height: var(--kb, 0px);
  }
  /* Los botones del pie se colocan en la barra superior: Cancelar a la izquierda, acción a la derecha */
  .sheet__footer {
    display: contents;
  }
  .sheet__footer :deep(.spacer) {
    display: none;
  }
  .sheet__footer :deep(.btn) {
    grid-row: 1;
    align-self: center;
    min-height: 44px;
    margin: 8px 8px 0;
    padding: 0 10px;
    background: transparent;
    color: var(--c-primary);
    font-size: 1.0625rem;
    font-weight: 400;
    border-radius: var(--radius-sm);
  }
  .sheet__footer :deep(.btn:not(.btn-primary):not(.btn-danger)) {
    grid-column: 1;
    justify-self: start;
  }
  .sheet__footer :deep(.btn-primary) {
    grid-column: 3;
    justify-self: end;
    font-weight: 600;
  }
  .sheet__footer :deep(.btn-primary:disabled) {
    color: var(--c-label-3);
    opacity: 1;
  }
  .sheet__footer :deep(.btn:active:not(:disabled)) {
    background: var(--c-fill);
    transform: none;
  }
  /* Acciones destructivas (p. ej. «Eliminar árbol»): abajo, separadas y a todo el ancho */
  .sheet__footer :deep(.btn-danger) {
    grid-row: 4;
    grid-column: 1 / -1;
    justify-self: stretch;
    margin: 0 16px calc(12px + var(--safe-bottom));
    min-height: 50px;
    background: var(--c-danger-soft);
    color: var(--c-danger);
    font-weight: 600;
    border-radius: var(--radius);
  }
}
</style>
