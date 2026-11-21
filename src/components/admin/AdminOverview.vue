<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import BarChart from './BarChart.vue';
import AppIcon from '@/components/AppIcon.vue';

const { t, locale } = useI18n();
const stats = ref(null);
const error = ref('');

async function load() {
  error.value = '';
  try {
    stats.value = await adminApi.stats();
  } catch (e) {
    error.value = errorMessage(e);
  }
}
onMounted(load);

const n = (v) => Number(v || 0).toLocaleString(locale.value);
const tiles = computed(() => {
  const s = stats.value?.totals;
  if (!s) return [];
  return [
    { key: 'users', icon: 'people', value: s.users, sub: t('admin.newIn30', { n: n(s.new30) }) },
    { key: 'active7', icon: 'person', value: s.active7, sub: t('admin.ofUsers', { pct: s.users ? Math.round((s.active7 / s.users) * 100) : 0 }) },
    { key: 'trees', icon: 'tree', value: s.trees, sub: t('admin.sharesN', { n: n(s.shares) }) },
    { key: 'persons', icon: 'parent', value: s.persons, sub: s.trees ? t('admin.perTree', { n: (s.persons / s.trees).toLocaleString(locale.value, { maximumFractionDigits: 1 }) }) : '' },
    { key: 'messages', icon: 'chat', value: s.messages, sub: t('admin.last7', { n: n(s.messages7) }) },
    { key: 'admins', icon: 'shield', value: s.admins, sub: t('admin.disabledN', { n: n(s.disabled) }) },
  ];
});
</script>

<template>
  <div v-if="error" class="empty">
    <p>{{ error }}</p>
    <button class="btn btn-tinted" @click="load">{{ t('admin.retry') }}</button>
  </div>
  <div v-else-if="!stats" class="overview">
    <div class="tiles"><div v-for="i in 6" :key="i" class="skeleton tile-skel" /></div>
    <div class="charts"><div class="skeleton chart-skel" /><div class="skeleton chart-skel" /></div>
  </div>
  <div v-else class="overview">
    <div class="tiles">
      <div v-for="tile in tiles" :key="tile.key" class="tile card">
        <span class="tile__label"><AppIcon :name="tile.icon" :size="15" :stroke="2" />{{ t(`admin.kpi.${tile.key}`) }}</span>
        <span class="tile__value">{{ n(tile.value) }}</span>
        <span class="tile__sub">{{ tile.sub }}</span>
      </div>
    </div>

    <div class="charts">
      <BarChart :title="t('admin.signups30')" :data="stats.signups" :unit="t('admin.unitUsers')" />
      <BarChart :title="t('admin.persons30')" :data="stats.newPersons" :unit="t('admin.unitPersons')" />
    </div>

    <section class="group">
      <h3 class="group__header">{{ t('admin.topTrees') }}</h3>
      <div class="group__body">
        <p v-if="!stats.topTrees.length" class="row-item muted">{{ t('admin.noTrees') }}</p>
        <RouterLink v-for="(tr, i) in stats.topTrees" :key="tr.id" :to="`/trees/${tr.id}`" class="row-item">
          <span class="rank">{{ i + 1 }}</span>
          <span class="row-item__body">
            <span class="row-item__title">{{ tr.name }}</span>
            <span class="row-item__subtitle">{{ tr.owner }}</span>
          </span>
          <span class="muted num">{{ t('admin.personsN', { n: n(tr.persons) }) }}</span>
          <AppIcon name="chevronRight" :size="16" :stroke="2.4" class="row-item__chevron" />
        </RouterLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.tile {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 16px;
}
.tile__label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--c-muted);
  font-size: 0.8125rem;
  font-weight: 500;
}
.tile__value {
  font-size: 1.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.tile__sub {
  color: var(--c-muted);
  font-size: 0.8125rem;
  min-height: 1.2em;
}
@media (max-width: 640px) {
  .tiles {
    grid-template-columns: repeat(2, 1fr);
  }
  .tile__value {
    font-size: 1.5rem;
  }
}
.tile-skel {
  height: 96px;
}
.charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: 12px;
  margin-bottom: 28px;
}
.chart-skel {
  height: 250px;
}
.rank {
  width: 24px;
  color: var(--c-muted);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.muted {
  color: var(--c-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  font-size: 0.9375rem;
  white-space: nowrap;
}
</style>
