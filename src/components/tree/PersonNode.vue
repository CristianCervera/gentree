<script setup>
import { computed } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { useI18n } from 'vue-i18n';
import { assetUrl } from '@/api/http.js';
import { fullName, lifeLabel, personInitials } from '@/utils/names.js';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ data: { type: Object, required: true } });
const { t } = useI18n();
const person = computed(() => props.data.person);
const photo = computed(() => assetUrl(person.value.photoUrl));
const surnames = computed(() => [person.value.firstSurname, person.value.secondSurname].filter(Boolean).join(' '));
const full = computed(() => fullName(person.value));
// Línea inferior: año de nacimiento y descripción («1990 · Arquitecta»)
// Edad si vive; periodo de vida («1920 – 1998») si ha fallecido, con los años vividos al pasar el ratón
const life = computed(() => {
  const l = lifeLabel(person.value);
  if (!l) return null;
  // Edad aproximada (solo se conoce el año de nacimiento): «~36 años»
  const n = (x) => ({ n: l.approx ? `~${x}` : x });
  if (l.kind === 'age') return { text: t('person.age', n(l.n), l.n), title: l.approx ? t('person.approxAge') : '' };
  return { text: l.text, title: l.n !== undefined ? t('person.lived', n(l.n), l.n) : '' };
});

/* Menú contextual: clic derecho o pulsación larga (táctil) */
const openMenu = (x, y) => props.data.onMenu?.(person.value.id, x, y);
let timer = null;
let start = null;
function onPointerDown(e) {
  if (e.pointerType !== 'touch') return;
  start = { x: e.clientX, y: e.clientY };
  timer = setTimeout(() => {
    navigator.vibrate?.(10);
    openMenu(start.x, start.y);
    timer = null;
  }, 480);
}
function onPointerMove(e) {
  if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
}
function cancel() {
  clearTimeout(timer);
  timer = null;
}
</script>

<template>
  <div
    class="pnode"
    :class="{ 'pnode--root': data.isRoot, 'pnode--selected': data.isSelected, 'pnode--deceased': person.deceased, 'pnode--dim': data.dimmed }"
    @contextmenu.prevent.stop="openMenu($event.clientX, $event.clientY)"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="cancel"
    @pointercancel="cancel"
    @pointerleave="cancel"
  >
    <Handle type="target" :position="Position.Top" class="pnode__handle" :connectable="false" />
    <span v-if="data.isRoot" class="pnode__root" :title="t('editor.rootPerson')">
      <AppIcon name="starFill" :size="13" />
      <span class="sr-only">{{ t('editor.rootPerson') }}</span>
    </span>
    <span v-if="data.sourceName" class="pnode__source" :title="t('combine.fromTreePlain', { tree: data.sourceName })">
      <AppIcon name="link" :size="13" :stroke="2.4" />
      <span class="sr-only">{{ t('combine.fromTreePlain', { tree: data.sourceName }) }}</span>
    </span>
    <div class="pnode__photo" :class="{ 'pnode__photo--photo': photo }">
      <img v-if="photo" :src="photo" :alt="full" draggable="false" loading="lazy" />
      <span v-else>{{ personInitials(person) }}</span>
    </div>
    <div class="pnode__label">
      <div class="pnode__name" :title="full">{{ person.name }}</div>
      <div v-if="surnames" class="pnode__surnames" :title="full">{{ surnames }}</div>
      <div v-if="life" class="pnode__life" :class="{ 'pnode__life--dead': person.deceased }" :title="life.title">{{ life.text }}</div>
      <div v-if="person.description" class="pnode__desc" :title="person.description">{{ person.description }}</div>
    </div>
    <Handle type="source" :position="Position.Bottom" class="pnode__handle" :connectable="false" />
  </div>
</template>

<style scoped>
/*
 * Persona del árbol con estilo de cristal (iOS 27): avatar redondo de cristal y, debajo, una tarjeta de
 * cristal con el nombre. El tamaño total (180 × 196) no cambia, porque lo usa la colocación del árbol.
 * Sin desenfoque de fondo: con muchas personas sería costoso y el fondo del lienzo es uniforme.
 */
.pnode--dim {
  opacity: 0.3;
  transition: opacity 0.2s;
}
.pnode {
  position: relative;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
  width: 180px;
  height: 196px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
  cursor: pointer;
  transition: transform 0.3s var(--ease);
}
.pnode:hover {
  transform: translateY(-2px);
}
.pnode__photo {
  position: relative;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-size: 1.875rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--c-text);
  background: var(--glass-strong);
  box-shadow: var(--glass-ring), var(--glass-lift);
  transition: box-shadow 0.25s var(--ease);
}
/* La persona principal del árbol, en el color de acento (como «tú» en el diseño) */
.pnode--root .pnode__photo:not(.pnode__photo--photo) {
  background: var(--c-primary);
  color: var(--c-on-primary);
  box-shadow: 0 0 0 0.5px var(--glass-edge), inset 0 0 0 1px rgba(255, 255, 255, 0.35), inset 0 2px 0 rgba(255, 255, 255, 0.45),
    var(--glass-lift);
}
.pnode__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pnode__label {
  flex: 1;
  width: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  border-radius: 20px;
  background: var(--glass-strong);
  box-shadow: var(--glass-ring), var(--glass-lift);
  transition: box-shadow 0.25s var(--ease);
}
.pnode:hover .pnode__label,
.pnode:hover .pnode__photo {
  box-shadow: var(--glass-ring), 0 14px 34px rgba(40, 50, 90, 0.18);
}
.pnode--selected .pnode__photo,
.pnode--selected .pnode__label,
.pnode--selected:hover .pnode__photo,
.pnode--selected:hover .pnode__label {
  box-shadow: 0 0 0 3px var(--c-primary), var(--glass-lift);
}
.pnode__root {
  position: absolute;
  top: 0;
  left: calc(50% + 30px);
  z-index: 1;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--glass-strong);
  box-shadow: var(--glass-ring);
  color: var(--c-star);
}
/* Persona que viene de un árbol combinado: marca con un eslabón (al pasar el ratón, de qué árbol) */
.pnode__source {
  position: absolute;
  top: 0;
  right: calc(50% + 30px);
  z-index: 1;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--glass-strong);
  box-shadow: var(--glass-ring);
  color: var(--c-primary);
}
.pnode__name {
  max-width: 100%;
  font-size: 0.9375rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pnode__surnames {
  max-width: 100%;
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.25;
  color: var(--c-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pnode__life {
  margin-top: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  color: var(--c-primary);
  font-size: 0.6875rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}
.pnode__life--dead {
  background: var(--c-fill);
  color: var(--c-muted);
}
.pnode__desc {
  margin-top: 3px;
  max-width: 100%;
  font-size: 0.75rem;
  line-height: 1.35;
  color: var(--c-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pnode--deceased .pnode__photo img {
  filter: grayscale(0.85);
}
.pnode__handle {
  opacity: 0;
  pointer-events: none;
}
</style>
