<script setup>
import { useI18n } from 'vue-i18n';

/**
 * Líneas de una familia (ver familyEdges en utils/family.js): trazo de pareja,
 * bajada, línea de reparto y bajadas a cada hijo. Las coordenadas vienen ya calculadas.
 * Exparejas: trazo discontinuo con la marca «//». Si hay fechas, los años de boda y divorcio.
 * Hijos fuera del matrimonio: su línea va punteada.
 */
defineProps({
  data: { type: Object, required: true },
});
const { t } = useI18n();
</script>

<template>
  <path v-if="data.children" :d="data.children" class="family-line" fill="none" />
  <path v-if="data.childrenEx" :d="data.childrenEx" class="family-line family-line--extramarital" fill="none" />
  <path
    v-if="data.couple"
    :d="data.couple"
    class="family-line family-line--couple"
    :class="{ 'family-line--ex': data.ex, 'family-line--informal': data.informal }"
    fill="none"
  />
  <path v-if="data.slashes" :d="data.slashes" class="family-slashes" fill="none" />
  <circle
    v-if="data.dot"
    :cx="data.dot.x"
    :cy="data.dot.y"
    r="4.5"
    class="family-dot"
    :class="{ 'family-dot--ex': data.ex || data.informal }"
  />
  <text v-if="data.label" :x="data.label.x" :y="data.label.y" class="family-label" text-anchor="middle">
    <tspan v-if="data.label.marriage" :x="data.label.x" :dy="data.label.divorce ? '-1.2em' : 0">
      {{ t('union.marriedShort', { year: data.label.marriage }) }}
    </tspan>
    <tspan v-if="data.label.divorce" :x="data.label.x" :dy="data.label.marriage ? '1.2em' : 0">
      {{ t('union.divorcedShort', { year: data.label.divorce }) }}
    </tspan>
  </text>
</template>

<style>
.family-line {
  stroke: var(--c-edge);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.family-line--couple {
  stroke: var(--c-couple);
  stroke-width: 2.5;
}
.family-line--ex {
  stroke: var(--c-edge);
  stroke-dasharray: 6 5;
  stroke-linecap: butt;
}
.family-line--extramarital,
.family-line--informal {
  stroke: var(--c-edge);
  stroke-width: 2.5;
  stroke-dasharray: 0.1 6;
  stroke-linecap: round;
}
.family-slashes {
  stroke: var(--c-muted);
  stroke-width: 2;
  stroke-linecap: round;
}
.family-dot {
  fill: var(--c-couple);
  stroke: var(--c-bg);
  stroke-width: 2;
}
.family-dot--ex {
  fill: var(--c-edge);
}
.family-label {
  fill: var(--c-muted);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  paint-order: stroke;
  stroke: var(--c-bg);
  stroke-width: 4px;
  stroke-linejoin: round;
}
</style>
