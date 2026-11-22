<script setup>
/** Camino de parentesco resaltado: una ruta con el color de acento que une las tarjetas del camino. */
defineProps({ data: { type: Object, required: true } });
</script>

<template>
  <path :d="data.d" class="kin-path" fill="none" />
</template>

<style>
.kin-path {
  stroke: var(--c-primary);
  stroke-width: 6;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.45;
}
</style>
