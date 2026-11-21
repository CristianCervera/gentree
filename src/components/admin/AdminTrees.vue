<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useToastStore } from '@/stores/toast.js';
import { confirmDialog } from '@/services/confirm.js';
import AppIcon from '@/components/AppIcon.vue';
import AdminPager from './AdminPager.vue';
import { debounce, relativeTime } from './adminFormat.js';

const { t, locale } = useI18n();
const toast = useToastStore();
const filters = reactive({ q: '', page: 1 });
const LIMIT = 25;
const list = ref({ trees: [], total: 0 });
const loading = ref(true);
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const params = { page: filters.page, limit: LIMIT };
    if (filters.q.trim()) params.q = filters.q.trim();
    list.value = await adminApi.trees(params);
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    loading.value = false;
  }
}
watch(
  () => filters.q,
  debounce(() => {
    filters.page = 1;
    load();
  }),
);
watch(() => filters.page, load);
onMounted(load);

async function remove(tree) {
  const ok = await confirmDialog({
    title: t('admin.confirmDeleteTreeTitle', { name: tree.name }),
    message: t('admin.confirmDeleteTreeMsg', { owner: tree.owner?.displayName || '—', n: Number(tree.personCount) }),
    confirmLabel: t('common.delete'),
    destructive: true,
  });
  if (!ok) return;
  try {
    await adminApi.deleteTree(tree.id);
    list.value.trees = list.value.trees.filter((x) => x.id !== tree.id);
    list.value.total -= 1;
    toast.success(t('admin.treeDeleted'));
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
</script>

<template>
  <div>
    <div class="toolbar">
      <label class="searchbox">
        <AppIcon name="search" :size="16" :stroke="2.2" />
        <input v-model="filters.q" type="search" :placeholder="t('admin.searchTrees')" :aria-label="t('admin.searchTrees')" />
      </label>
    </div>
    <p class="count" aria-live="polite">{{ t('admin.treesFound', { n: list.total }, list.total) }}</p>

    <div v-if="error" class="empty">
      <p>{{ error }}</p>
      <button class="btn btn-tinted" @click="load">{{ t('admin.retry') }}</button>
    </div>
    <div v-else class="group__body" :class="{ loading }">
      <p v-if="!loading && !list.trees.length" class="empty">{{ t('admin.noTrees') }}</p>
      <div v-for="tr in list.trees" :key="tr.id" class="row-item tree-row">
        <RouterLink :to="`/trees/${tr.id}`" class="tree-row__main">
          <span class="row-item__icon" style="background: var(--c-primary)"><AppIcon name="tree" :size="18" :stroke="2" /></span>
          <span class="row-item__body">
            <span class="row-item__title ellipsis">{{ tr.name }}</span>
            <span class="row-item__subtitle ellipsis">
              {{ tr.owner?.displayName }} · @{{ tr.owner?.username }} · {{ relativeTime(tr.updatedAt, locale, t) }}
            </span>
          </span>
          <span class="tree-row__meta">
            <span>{{ t('common.persons', { n: Number(tr.personCount) }, Number(tr.personCount)) }}</span>
            <span v-if="tr.shareCount" class="muted"><AppIcon name="share" :size="12" :stroke="2.2" /> {{ tr.shareCount }}</span>
          </span>
        </RouterLink>
        <button class="icon-btn icon-btn--sm danger" :aria-label="t('admin.deleteTreeAria', { name: tr.name })" @click="remove(tr)">
          <AppIcon name="trash" :size="17" :stroke="2" />
        </button>
      </div>
    </div>

    <AdminPager v-model:page="filters.page" :total="list.total" :limit="LIMIT" />
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  margin-bottom: 12px;
}
.searchbox {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  min-height: 40px;
  border-radius: 10px;
  background: var(--c-fill);
  color: var(--c-muted);
}
.searchbox input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--c-text);
  font: inherit;
  min-height: 38px;
}
.searchbox input:focus {
  outline: none;
}
.count {
  margin: 0 0 8px 4px;
  color: var(--c-muted);
  font-size: 0.8125rem;
}
.loading {
  opacity: 0.6;
}
.tree-row {
  gap: 4px;
}
.tree-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  color: inherit;
  text-decoration: none;
}
.tree-row__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 0.8125rem;
  white-space: nowrap;
}
.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted {
  color: var(--c-muted);
}
.danger {
  color: var(--c-danger);
}
@media (max-width: 560px) {
  .tree-row__meta {
    display: none;
  }
}
</style>
