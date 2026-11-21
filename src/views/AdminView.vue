<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import AdminOverview from '@/components/admin/AdminOverview.vue';
import AdminUsers from '@/components/admin/AdminUsers.vue';
import AdminTrees from '@/components/admin/AdminTrees.vue';
import AdminActivity from '@/components/admin/AdminActivity.vue';

const { t } = useI18n();
const route = useRoute();
const auth = useAuthStore();

const SECTIONS = [
  { key: 'overview', to: '/admin', component: AdminOverview },
  { key: 'users', to: '/admin/users', component: AdminUsers },
  { key: 'trees', to: '/admin/trees', component: AdminTrees },
  { key: 'activity', to: '/admin/activity', component: AdminActivity },
];
const current = computed(() => SECTIONS.find((s) => s.key === (route.params.section || 'overview')) || SECTIONS[0]);
</script>

<template>
  <div class="page admin">
    <header class="page-header">
      <div>
        <h1>{{ t('admin.title') }}</h1>
        <p class="muted">{{ t('admin.subtitle', { role: t(`admin.roles.${auth.user.role}`) }) }}</p>
      </div>
    </header>

    <nav class="admin-tabs segmented" :aria-label="t('admin.sections')">
      <RouterLink
        v-for="s in SECTIONS"
        :key="s.key"
        :to="s.to"
        class="admin-tab"
        :class="{ active: current.key === s.key }"
        :aria-current="current.key === s.key ? 'page' : undefined"
      >{{ t(`admin.tabs.${s.key}`) }}</RouterLink>
    </nav>

    <KeepAlive>
      <component :is="current.component" :key="current.key" />
    </KeepAlive>
  </div>
</template>

<style scoped>
.muted {
  color: var(--c-muted);
}
.admin-tabs {
  display: flex;
  margin-bottom: 20px;
  max-width: 560px;
}
.admin-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 10px;
  border-radius: 7px;
  color: var(--c-text);
  font-size: 0.875rem;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}
.admin-tab.active {
  background: var(--c-surface);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
  font-weight: 600;
}
:root[data-theme='dark'] .admin-tab.active {
  background: #636366;
}
</style>
