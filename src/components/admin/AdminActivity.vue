<script setup>
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import AppIcon from '@/components/AppIcon.vue';
import AdminPager from './AdminPager.vue';
import { formatDateTime } from './adminFormat.js';

const { t, te, locale } = useI18n();
const page = ref(1);
const LIMIT = 30;
const list = ref({ entries: [], total: 0 });
const loading = ref(true);
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    list.value = await adminApi.audit({ page: page.value, limit: LIMIT });
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    loading.value = false;
  }
}
watch(page, load);
onMounted(load);

const ICONS = {
  'user.role': ['shield', '#5e5ce6'],
  'user.disable': ['close', '#8e8e93'],
  'user.enable': ['check', '#30d158'],
  'user.rename': ['pencil', '#0a84ff'],
  'user.reset_password': ['lock', '#ff9f0a'],
  'user.delete': ['trash', '#ff3b30'],
  'tree.delete': ['trash', '#ff3b30'],
};
const icon = (a) => ICONS[a] || ['doc', '#8e8e93'];
const roleName = (r) => (r && te(`admin.roles.${r}`) ? t(`admin.roles.${r}`) : r);

function describe(e) {
  const key = `admin.actions.${e.action.replace('.', '_')}`;
  const d = e.details || {};
  return te(key)
    ? t(key, { target: e.targetLabel || '—', from: roleName(d.from) ?? '', to: roleName(d.to) ?? '' })
    : `${e.action} · ${e.targetLabel || ''}`;
}
</script>

<template>
  <div>
    <p class="intro">{{ t('admin.activityIntro') }}</p>
    <div v-if="error" class="empty">
      <p>{{ error }}</p>
      <button class="btn btn-tinted" @click="load">{{ t('admin.retry') }}</button>
    </div>
    <div v-else class="group__body" :class="{ loading }" style="--sep-inset: 58px">
      <p v-if="!loading && !list.entries.length" class="empty">{{ t('admin.noActivity') }}</p>
      <div v-for="e in list.entries" :key="e.id" class="row-item">
        <span class="row-item__icon" :style="{ background: icon(e.action)[1] }">
          <AppIcon :name="icon(e.action)[0]" :size="17" :stroke="2.2" />
        </span>
        <span class="row-item__body">
          <span class="row-item__title">{{ describe(e) }}</span>
          <span class="row-item__subtitle">
            {{ e.actor || t('admin.deletedActor') }} · {{ formatDateTime(e.createdAt, locale) }}
          </span>
        </span>
      </div>
    </div>
    <AdminPager v-model:page="page" :total="list.total" :limit="LIMIT" />
  </div>
</template>

<style scoped>
.intro {
  margin: 0 0 12px 4px;
  color: var(--c-muted);
  font-size: 0.875rem;
}
.loading {
  opacity: 0.6;
}
</style>
