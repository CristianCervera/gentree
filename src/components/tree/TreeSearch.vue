<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { fullName, normalize } from '@/utils/names.js';
import UserAvatar from '@/components/UserAvatar.vue';
import AppIcon from '@/components/AppIcon.vue';

/** Buscador de personas dentro del árbol (sin distinguir tildes ni mayúsculas). */
const props = defineProps({ persons: { type: Array, required: true } });
const emit = defineEmits(['select', 'close']);
const { t } = useI18n();

const q = ref('');
const active = ref(0);
const input = ref(null);
const list = ref(null);

const results = computed(() => {
  const terms = normalize(q.value).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return props.persons
    .map((p) => ({ p, hay: normalize(`${fullName(p)} ${p.description || ''} ${p.birthDate || ''} ${p.deathDate || ''}`), name: normalize(fullName(p)) }))
    .filter((r) => terms.every((term) => r.hay.includes(term)))
    // Primero quien coincide en el nombre, luego en la descripción
    .sort((a, b) => Number(!terms.every((x) => a.name.includes(x))) - Number(!terms.every((x) => b.name.includes(x))))
    .slice(0, 30)
    .map((r) => r.p);
});

watch(q, () => (active.value = 0));

function onKey(e) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    active.value = Math.min(active.value + 1, results.value.length - 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    active.value = Math.max(active.value - 1, 0);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const r = results.value[active.value];
    if (r) emit('select', r.id);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  } else return;
  nextTick(() => list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }));
}

onMounted(() => input.value?.focus());
</script>

<template>
  <div class="tsearch material" role="search" @keydown="onKey">
    <div class="tsearch__field">
      <AppIcon name="search" :size="18" class="tsearch__icon" />
      <input
        ref="input"
        v-model="q"
        type="search"
        class="tsearch__input"
        :placeholder="t('search.placeholder')"
        :aria-label="t('search.placeholder')"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="results.length > 0"
        aria-controls="tsearch-results"
        :aria-activedescendant="results[active] ? `tsr-${results[active].id}` : undefined"
        autocomplete="off"
        enterkeyhint="search"
      />
      <button class="tsearch__cancel btn-plain" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
    </div>
    <ul v-if="results.length" id="tsearch-results" ref="list" class="tsearch__results" role="listbox">
      <li
        v-for="(p, i) in results"
        :id="`tsr-${p.id}`"
        :key="p.id"
        role="option"
        :aria-selected="i === active"
        class="tsearch__item"
        :class="{ 'tsearch__item--active': i === active }"
        @mouseenter="active = i"
        @click="emit('select', p.id)"
      >
        <UserAvatar :name="fullName(p)" :src="p.photoUrl" :size="34" />
        <span class="row-item__body">
          <span class="row-item__title">{{ fullName(p) }}</span>
          <span v-if="p.description" class="row-item__subtitle">{{ p.description }}</span>
        </span>
      </li>
    </ul>
    <p v-else-if="q.trim()" class="tsearch__empty">{{ t('search.noResults', { q: q.trim() }) }}</p>
    <p v-else class="tsearch__empty">{{ t('search.hint', { n: persons.length }) }}</p>
  </div>
</template>

<style scoped>
.tsearch {
  width: min(420px, calc(100vw - 24px));
  border-radius: 26px;
  box-shadow: var(--glass-ring), var(--shadow-lg);
  background: var(--glass-strong);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
  overflow: hidden;
}
.tsearch__field {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
}
.tsearch__icon {
  position: absolute;
  left: 22px;
  color: var(--c-label-3);
  pointer-events: none;
}
.tsearch__input {
  flex: 1;
  min-width: 0;
  min-height: 38px;
  padding: 8px 12px 8px 36px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--c-fill);
  color: var(--c-text);
  font: inherit;
  -webkit-appearance: none;
}
.tsearch__input:focus {
  outline: none;
  box-shadow: 0 0 0 3px var(--c-primary-soft);
}
.tsearch__cancel {
  border: none;
  background: none;
  color: var(--c-primary);
  font: inherit;
  cursor: pointer;
  padding: 6px;
}
.tsearch__results {
  max-height: min(360px, 55dvh);
  margin: 0;
  padding: 0 6px 6px;
  overflow-y: auto;
  list-style: none;
}
.tsearch__item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.tsearch__item--active {
  background: var(--c-primary-soft);
}
.tsearch__empty {
  margin: 0;
  padding: 4px 16px 16px;
  font-size: 0.875rem;
  color: var(--c-muted);
}
@media (max-width: 767px) {
  .tsearch__input {
    font-size: 17px;
  }
}
</style>
