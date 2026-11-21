<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import UserAvatar from '@/components/UserAvatar.vue';
import AppIcon from '@/components/AppIcon.vue';
import AdminUserSheet from './AdminUserSheet.vue';
import AdminPager from './AdminPager.vue';
import { debounce, relativeTime } from './adminFormat.js';

const { t, locale } = useI18n();
const filters = reactive({ q: '', role: '', status: '', page: 1 });
const LIMIT = 25;
const list = ref({ users: [], total: 0 });
const loading = ref(true);
const error = ref('');
const selected = ref(null);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const params = { page: filters.page, limit: LIMIT };
    if (filters.q.trim()) params.q = filters.q.trim();
    if (filters.role) params.role = filters.role;
    if (filters.status) params.status = filters.status;
    list.value = await adminApi.users(params);
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    loading.value = false;
  }
}
const search = debounce(() => {
  filters.page = 1;
  load();
});
watch(() => filters.q, search);
watch(
  () => [filters.role, filters.status],
  () => {
    filters.page = 1;
    load();
  },
);
watch(() => filters.page, load);
onMounted(load);

function onChanged(user) {
  const i = list.value.users.findIndex((u) => u.id === user.id);
  if (i >= 0) list.value.users[i] = { ...list.value.users[i], ...user };
}
function onDeleted(id) {
  selected.value = null;
  list.value.users = list.value.users.filter((u) => u.id !== id);
  list.value.total -= 1;
}
</script>

<template>
  <div>
    <div class="toolbar">
      <label class="searchbox">
        <AppIcon name="search" :size="16" :stroke="2.2" />
        <input v-model="filters.q" type="search" :placeholder="t('admin.searchUsers')" :aria-label="t('admin.searchUsers')" />
      </label>
      <select v-model="filters.role" class="select" :aria-label="t('admin.role')">
        <option value="">{{ t('admin.allRoles') }}</option>
        <option value="user">{{ t('admin.roles.user') }}</option>
        <option value="admin">{{ t('admin.roles.admin') }}</option>
        <option value="superadmin">{{ t('admin.roles.superadmin') }}</option>
      </select>
      <select v-model="filters.status" class="select" :aria-label="t('admin.status')">
        <option value="">{{ t('admin.allStatus') }}</option>
        <option value="active">{{ t('admin.active') }}</option>
        <option value="disabled">{{ t('admin.disabled') }}</option>
      </select>
    </div>

    <p class="count" aria-live="polite">{{ t('admin.usersFound', { n: list.total }, list.total) }}</p>

    <div v-if="error" class="empty">
      <p>{{ error }}</p>
      <button class="btn btn-tinted" @click="load">{{ t('admin.retry') }}</button>
    </div>
    <div v-else class="group__body" :class="{ loading }" style="--sep-inset: 64px">
      <p v-if="!loading && !list.users.length" class="empty">{{ t('users.notFound') }}</p>
      <button v-for="u in list.users" :key="u.id" class="row-item user-row" @click="selected = u.id">
        <UserAvatar :name="u.displayName" :src="u.avatarUrl" :size="40" />
        <span class="row-item__body">
          <span class="row-item__title user-row__title">
            <span class="ellipsis">{{ u.displayName }}</span>
            <span v-if="u.role !== 'user'" class="badge badge-primary">{{ t(`admin.roles.${u.role}`) }}</span>
            <span v-if="u.disabled" class="badge badge-danger">{{ t('admin.disabled') }}</span>
          </span>
          <span class="row-item__subtitle ellipsis">@{{ u.username }}<template v-if="u.email"> · {{ u.email }}</template></span>
        </span>
        <span class="user-row__meta">
          <span>{{ t('admin.treesShort', { n: u.trees }) }} · {{ t('admin.personsShort', { n: u.persons }) }}</span>
          <span class="muted">{{ relativeTime(u.lastLoginAt, locale, t) }}</span>
        </span>
        <AppIcon name="chevronRight" :size="16" :stroke="2.4" class="row-item__chevron" />
      </button>
    </div>

    <AdminPager v-model:page="filters.page" :total="list.total" :limit="LIMIT" />

    <AdminUserSheet v-if="selected" :user-id="selected" @close="selected = null" @changed="onChanged" @deleted="onDeleted" />
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.searchbox {
  flex: 1 1 240px;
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
.select {
  flex: 0 1 auto;
  min-height: 40px;
  padding: 0 32px 0 12px;
  border: none;
  border-radius: 10px;
  background: var(--c-fill) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%238e8e93' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='m3 4.5 3 3 3-3'/%3E%3C/svg%3E") no-repeat right 12px center;
  color: var(--c-text);
  font: inherit;
  appearance: none;
}
.count {
  margin: 0 0 8px 4px;
  color: var(--c-muted);
  font-size: 0.8125rem;
}
.loading {
  opacity: 0.6;
  transition: opacity 0.2s;
}
.user-row {
  width: 100%;
  border: none;
  font: inherit;
  text-align: left;
  color: inherit;
  cursor: pointer;
}
.user-row__title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.ellipsis {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-row__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 0.8125rem;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--c-muted);
}
@media (max-width: 560px) {
  .user-row__meta {
    display: none;
  }
  .select {
    flex: 1 1 0;
  }
}
</style>
