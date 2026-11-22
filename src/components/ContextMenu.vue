<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import AppIcon from './AppIcon.vue';

/**
 * Menú contextual. En escritorio flota junto al puntero; en pantallas estrechas se muestra
 * como hoja de acciones inferior (más fácil de alcanzar con el pulgar).
 * items: [{ id, label, icon?, danger?, disabled?, hint? } | { divider: true }]
 */
const props = defineProps({
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  title: { type: String, default: '' },
  items: { type: Array, required: true },
  // El menú se alinea por su borde derecho con `x` (p. ej. bajo un botón en la esquina)
  alignRight: Boolean,
});
const emit = defineEmits(['select', 'close']);

const el = ref(null);
const pos = ref({ left: props.x, top: props.y });
const narrow = window.matchMedia('(max-width: 767px)').matches;
const actionable = computed(() => props.items.filter((i) => !i.divider && !i.disabled));

function focusItem(delta) {
  const buttons = [...el.value.querySelectorAll('button[role="menuitem"]:not(:disabled)')];
  const i = buttons.indexOf(document.activeElement);
  buttons[(i + delta + buttons.length) % buttons.length]?.focus();
}

function onKey(e) {
  if (e.key === 'Escape') emit('close');
  else if (e.key === 'ArrowDown') focusItem(1);
  else if (e.key === 'ArrowUp') focusItem(-1);
  else return;
  e.preventDefault();
}

const onOutside = (e) => {
  if (el.value && !el.value.contains(e.target)) emit('close');
};

onMounted(async () => {
  await nextTick();
  if (!narrow && el.value) {
    // Mantiene el menú dentro de la ventana
    const r = el.value.getBoundingClientRect();
    const left = props.alignRight ? props.x - r.width : props.x;
    pos.value = {
      left: Math.max(8, Math.min(left, innerWidth - r.width - 8)),
      top: Math.max(8, Math.min(props.y, innerHeight - r.height - 8)),
    };
  }
  // En la hoja táctil no enfocamos (se vería como una opción ya elegida); con ratón/teclado sí
  if (!narrow) el.value?.querySelector('button[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  else el.value?.focus({ preventScroll: true });
  setTimeout(() => document.addEventListener('pointerdown', onOutside, true));
  window.addEventListener('resize', close);
  window.addEventListener('blur', close);
});
const close = () => emit('close');
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutside, true);
  window.removeEventListener('resize', close);
  window.removeEventListener('blur', close);
});
</script>

<template>
  <Teleport to="body">
    <div v-if="narrow" class="cm-backdrop" @click="emit('close')" />
    <div
      ref="el"
      class="cm"
      :class="{ 'cm--sheet': narrow }"
      role="menu"
      tabindex="-1"
      :aria-label="title"
      :style="narrow ? null : { left: `${pos.left}px`, top: `${pos.top}px` }"
      @keydown="onKey"
      @contextmenu.prevent
    >
      <div v-if="title" class="cm__title">{{ title }}</div>
      <template v-for="(item, i) in items" :key="item.id || `d${i}`">
        <div v-if="item.divider" class="cm__divider" role="separator" />
        <button
          v-else
          role="menuitem"
          class="cm__item"
          :class="{ 'cm__item--danger': item.danger }"
          :disabled="item.disabled"
          :title="item.disabled ? item.hint : ''"
          @click="emit('select', item.id)"
        >
          <span class="cm__label">{{ item.label }}</span>
          <AppIcon v-if="item.icon" :name="item.icon" :size="18" />
        </button>
      </template>
      <span v-if="!actionable.length" class="sr-only">—</span>
    </div>
  </Teleport>
</template>

<style scoped>
.cm {
  position: fixed;
  z-index: 800;
  min-width: 240px;
  max-width: 300px;
  padding: 5px;
  border-radius: 14px;
  border: 1px solid var(--c-border);
  background: color-mix(in srgb, var(--c-surface) 97%, transparent);
  -webkit-backdrop-filter: var(--blur);
  backdrop-filter: var(--blur);
  box-shadow: var(--shadow-lg);
  outline: none;
  animation: cm-in 0.16s var(--ease);
  transform-origin: top left;
}
.cm__title {
  padding: 6px 10px 6px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--c-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cm__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 34px;
  padding: 6px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--c-text);
  font: inherit;
  font-size: 0.9375rem;
  text-align: left;
  cursor: pointer;
}
.cm__item .icon {
  color: var(--c-muted);
}
.cm__label {
  flex: 1;
}
.cm__item:hover:not(:disabled),
.cm__item:focus-visible {
  outline: none;
  background: var(--c-primary);
  color: var(--c-on-primary);
}
.cm__item:hover:not(:disabled) .icon,
.cm__item:focus-visible .icon {
  color: inherit;
}
.cm__item:disabled {
  opacity: 0.4;
  cursor: default;
}
.cm__item--danger,
.cm__item--danger .icon {
  color: var(--c-danger);
}
.cm__item--danger:hover:not(:disabled),
.cm__item--danger:focus-visible {
  background: var(--c-danger);
  color: #fff;
}
.cm__divider {
  height: 1px;
  margin: 5px 10px;
  background: var(--c-border);
}
@keyframes cm-in {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
}

/* Hoja de acciones en móvil */
.cm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 799;
  background: var(--c-overlay);
  animation: fade 0.2s;
}
.cm--sheet {
  left: 8px;
  right: 8px;
  bottom: calc(8px + var(--safe-bottom));
  top: auto;
  min-width: 0;
  max-width: none;
  max-height: 80dvh;
  overflow-y: auto;
  padding: 6px;
  border-radius: var(--radius-lg);
  animation: cm-up 0.32s var(--ease);
}
.cm--sheet .cm__title {
  padding: 8px 12px;
  text-align: center;
  font-size: 0.8125rem;
}
.cm--sheet .cm__item {
  min-height: 50px;
  padding: 10px 14px;
  font-size: 1.0625rem;
}
@keyframes cm-up {
  from {
    transform: translateY(110%);
  }
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
</style>
