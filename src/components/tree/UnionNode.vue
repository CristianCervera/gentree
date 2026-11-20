<script setup>
import { Handle, Position } from '@vue-flow/core';
import { useI18n } from 'vue-i18n';

defineProps({ data: { type: Object, required: true } });
const { t } = useI18n();
</script>

<template>
  <div class="union" :class="{ 'union--couple': data.couple }" :title="data.couple ? t('editor.couple') : ''">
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
  box-shadow: 0 0 0 3px var(--c-bg);
}
.union--couple {
  background: var(--c-couple);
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
