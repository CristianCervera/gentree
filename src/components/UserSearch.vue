<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { usersApi } from '@/api/index.js';
import UserAvatar from './UserAvatar.vue';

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
    <input v-model="q" class="input" type="search" :placeholder="placeholder || t('users.searchPlaceholder')" autocomplete="off" />
    <ul v-if="results.length || (q.trim().length >= 2 && !loading)" class="search__results card">
      <li v-for="u in results" :key="u.id">
        <button type="button" class="search__item" @click="pick(u)">
          <UserAvatar :name="u.displayName" :src="u.avatarUrl" :size="30" />
          <span class="search__text">
            <strong>{{ u.displayName }}</strong>
            <span class="muted">{{ '@' + u.username }}</span>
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
.search__results {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 4px);
  list-style: none;
  margin: 0;
  padding: 4px;
  z-index: 30;
  max-height: 260px;
  overflow-y: auto;
}
.search__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border: none;
  background: none;
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
  color: inherit;
  text-align: left;
}
.search__item:hover {
  background: var(--c-surface-2);
}
.search__text {
  display: flex;
  flex-direction: column;
  font-size: 0.9rem;
  line-height: 1.25;
}
.search__empty {
  padding: 10px;
  font-size: 0.9rem;
}
</style>
