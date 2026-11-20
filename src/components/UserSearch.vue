<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { usersApi } from '@/api/index.js';
import UserAvatar from './UserAvatar.vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  placeholder: { type: String, default: '' },
  exclude: { type: Array, default: () => [] },
});
const emit = defineEmits(['select']);

const { t } = useI18n();
const q = ref('');
const results = ref([]);
const loading = ref(false);
let timer = null;

watch(q, (value) => {
  clearTimeout(timer);
  if (value.trim().length < 2) {
    results.value = [];
    return;
  }
  timer = setTimeout(async () => {
    loading.value = true;
    try {
      const { users } = await usersApi.search(value.trim());
      results.value = users.filter((u) => !props.exclude.includes(u.id));
    } finally {
      loading.value = false;
    }
  }, 250);
});

function pick(user) {
  emit('select', user);
  q.value = '';
  results.value = [];
}
</script>

<template>
  <div class="search">
    <div class="search__field">
      <AppIcon name="search" :size="17" class="search__icon" />
      <input
        v-model="q"
        class="search__input"
        type="search"
        :placeholder="placeholder || t('users.searchPlaceholder')"
        :aria-label="placeholder || t('users.searchPlaceholder')"
        autocomplete="off"
        enterkeyhint="search"
      />
      <span v-if="loading" class="spinner search__spinner" aria-hidden="true" />
    </div>
    <ul v-if="results.length || (q.trim().length >= 2 && !loading)" class="search__results card" role="listbox">
      <li v-for="u in results" :key="u.id" role="option">
        <button type="button" class="row-item search__item" @click="pick(u)">
          <UserAvatar :name="u.displayName" :src="u.avatarUrl" :size="36" />
          <span class="row-item__body">
            <span class="row-item__title">{{ u.displayName }}</span>
            <span class="row-item__subtitle">{{ '@' + u.username }}</span>
          </span>
        </button>
      </li>
      <li v-if="!results.length" class="search__empty muted">{{ t('users.notFound') }}</li>
    </ul>
  </div>
</template>

<style scoped>
.search {
  position: relative;
}
.search__field {
  position: relative;
  display: flex;
  align-items: center;
}
.search__icon {
  position: absolute;
  left: 11px;
  color: var(--c-label-3);
  pointer-events: none;
}
.search__input {
  width: 100%;
  min-height: 38px;
  padding: 8px 34px 8px 34px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--c-fill);
  color: var(--c-text);
  font: inherit;
  font-size: 0.9375rem;
  -webkit-appearance: none;
}
.search__input::placeholder {
  color: var(--c-label-3);
}
.search__input:focus {
  outline: none;
  box-shadow: 0 0 0 3px var(--c-primary-soft);
}
.search__spinner {
  position: absolute;
  right: 10px;
  width: 16px;
  height: 16px;
}
.search__results {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 6px);
  z-index: 40;
  max-height: 300px;
  margin: 0;
  padding: 6px 0;
  overflow-y: auto;
  list-style: none;
  border-radius: var(--radius);
  box-shadow: var(--shadow-lg);
  --sep-inset: 64px;
}
.search__item {
  min-height: 52px;
}
.search__empty {
  padding: 12px 16px;
  font-size: 0.9rem;
}
@media (max-width: 767px) {
  .search__input {
    font-size: 17px;
    min-height: 40px;
  }
}
</style>
