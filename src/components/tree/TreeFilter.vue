<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AppIcon from '@/components/AppIcon.vue';
import { fullName } from '@/utils/names.js';

/**
 * Filtro del árbol por grado de parentesco: muestra solo a los parientes de una persona
 * (la raíz o la que se elija) hasta el grado indicado. Por defecto, todo el árbol.
 */
const props = defineProps({
  persons: { type: Array, required: true },
  rootId: { type: String, default: '' },
  selectedId: { type: String, default: '' },
  centerId: { type: String, default: '' },
  degree: { type: Number, default: null }, // null = todo
  affinity: Boolean,
  shown: { type: Number, default: 0 },
});
const emit = defineEmits(['update', 'close']);
const { t, locale } = useI18n();

const DEGREES = [null, 1, 2, 3, 4, 5, 6];
const sorted = computed(() =>
  [...props.persons].sort((a, b) => (a.id === props.rootId ? -1 : b.id === props.rootId ? 1 : fullName(a).localeCompare(fullName(b), locale.value))),
);
const selected = computed(() => props.persons.find((p) => p.id === props.selectedId));
const set = (patch) => emit('update', patch);
</script>

<template>
  <div class="tfilter" role="dialog" :aria-label="t('filter.title')" @keydown.esc="emit('close')">
    <header class="tfilter__head">
      <h2>{{ t('filter.title') }}</h2>
      <button class="icon-btn icon-btn--filled icon-btn--sm" :aria-label="t('common.close')" @click="emit('close')">
        <AppIcon name="close" :size="15" :stroke="2.5" />
      </button>
    </header>

    <div class="field">
      <label for="filter-center">{{ t('filter.center') }}</label>
      <select id="filter-center" :value="centerId" @change="set({ centerId: $event.target.value })">
        <option v-for="p in sorted" :key="p.id" :value="p.id">
          {{ fullName(p) }}{{ p.id === rootId ? ` · ${t('editor.rootPerson')}` : '' }}
        </option>
      </select>
      <button
        v-if="selected && selected.id !== centerId"
        type="button"
        class="btn btn-sm btn-plain tfilter__use"
        @click="set({ centerId: selected.id })"
      >
        {{ t('filter.useSelected', { name: selected.name }) }}
      </button>
    </div>

    <div class="field">
      <span id="filter-degree" class="label">{{ t('filter.degree') }}</span>
      <div class="group__body" role="radiogroup" aria-labelledby="filter-degree">
        <label v-for="d in DEGREES" :key="String(d)" class="row-item tfilter__opt">
          <input type="radio" name="filter-degree" :checked="degree === d" @change="set({ degree: d })" />
          <span class="row-item__body">
            <span class="row-item__title">{{ d === null ? t('filter.all') : t('filter.upTo', { n: t(`filter.ord.${d}`) }) }}</span>
            <span class="row-item__subtitle">{{ t(`filter.examples.${d ?? 0}`) }}</span>
          </span>
        </label>
      </div>
    </div>

    <label class="switch-row">
      <span>
        {{ t('filter.affinity') }}
        <span class="tfilter__hint">{{ t('filter.affinityHint') }}</span>
      </span>
      <input type="checkbox" class="switch" :checked="affinity" :disabled="degree === null" @change="set({ affinity: $event.target.checked })" />
    </label>

    <p class="tfilter__count" aria-live="polite">{{ t('filter.count', { n: shown, total: persons.length }) }}</p>
  </div>
</template>

<style scoped>
.tfilter {
  width: min(360px, calc(100vw - 24px));
  max-height: calc(100dvh - 90px - var(--safe-top));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 16px 16px 12px;
  border-radius: 26px;
  background: var(--glass-strong);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
  box-shadow: var(--glass-ring), var(--shadow-lg);
}
.tfilter__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.tfilter__head h2 {
  margin: 0;
  font-size: 1.0625rem;
}
.field {
  margin-bottom: 14px;
}
.tfilter__use {
  align-self: flex-start;
  padding: 0 6px;
}
.tfilter__opt {
  min-height: 44px;
  padding-top: 6px;
  padding-bottom: 6px;
  cursor: pointer;
}
.tfilter__opt input {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--c-primary);
  flex-shrink: 0;
}
.tfilter__opt .row-item__subtitle {
  white-space: normal;
}
.tfilter__hint {
  display: block;
  font-size: 0.75rem;
  color: var(--c-muted);
}
.switch:disabled {
  opacity: 0.4;
}
.tfilter__count {
  margin: 8px 4px 0;
  font-size: 0.8125rem;
  color: var(--c-muted);
}
</style>
