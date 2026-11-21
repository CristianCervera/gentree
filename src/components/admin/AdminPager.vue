<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ page: { type: Number, required: true }, total: Number, limit: Number });
const emit = defineEmits(['update:page']);
const { t } = useI18n();
const pages = computed(() => Math.max(1, Math.ceil((props.total || 0) / props.limit)));
</script>

<template>
  <nav v-if="pages > 1" class="pager" :aria-label="t('admin.pagination')">
    <button class="btn btn-sm" :disabled="page <= 1" :aria-label="t('admin.prev')" @click="emit('update:page', page - 1)">
      <AppIcon name="chevronLeft" :size="16" :stroke="2.4" />
    </button>
    <span class="pager__label">{{ t('admin.pageOf', { page, pages }) }}</span>
    <button class="btn btn-sm" :disabled="page >= pages" :aria-label="t('admin.next')" @click="emit('update:page', page + 1)">
      <AppIcon name="chevronRight" :size="16" :stroke="2.4" />
    </button>
  </nav>
</template>

<style scoped>
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 16px;
}
.pager__label {
  color: var(--c-muted);
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}
</style>
