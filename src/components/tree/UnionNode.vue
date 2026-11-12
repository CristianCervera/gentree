<script setup>
import { Handle, Position } from '@vue-flow/core';

defineProps({ data: { type: Object, required: true } });
</script>

<template>
  <div class="union" :class="{ 'union--couple': data.couple }" :title="data.couple ? 'Pareja' : ''">
    <Handle type="target" :position="Position.Top" class="union__handle" :connectable="false" />
    <Handle type="source" :position="Position.Bottom" class="union__handle" :connectable="false" />
  </div>
</template>

<style scoped>
.union {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--c-edge);
}
.union--couple {
  background: var(--c-couple);
  box-shadow: 0 0 0 3px var(--c-accent-soft);
}
.union__handle {
  opacity: 0;
  pointer-events: none;
  min-width: 0;
  min-height: 0;
  width: 1px;
  height: 1px;
}
</style>
