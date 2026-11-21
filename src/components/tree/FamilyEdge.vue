<script setup>
/**
 * Líneas de una familia (ver familyEdges en utils/family.js): trazo de pareja,
 * bajada, línea de reparto y bajadas a cada hijo. Las coordenadas vienen ya calculadas.
 */
defineProps({
  data: { type: Object, required: true },
});
</script>

<template>
  <path v-if="data.children" :d="data.children" class="family-line" fill="none" />
  <path v-if="data.couple" :d="data.couple" class="family-line family-line--couple" fill="none" />
  <circle v-if="data.dot" :cx="data.dot.x" :cy="data.dot.y" r="4.5" class="family-dot" />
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
.family-dot {
  fill: var(--c-couple);
  stroke: var(--c-bg);
  stroke-width: 2;
}
</style>
