<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import AppIcon from '@/components/AppIcon.vue';
import { fullName } from '@/utils/names.js';
import { computeKinship, describeKinship, stepRelation } from '@/utils/kinship.js';

/** Elige dos personas y muestra su parentesco, el grado y el camino que las une. */
const props = defineProps({
  persons: { type: Array, required: true },
  relationships: { type: Array, required: true },
  initialA: { type: String, default: '' },
});
const emit = defineEmits(['close', 'show']);
const { t, locale } = useI18n();

const sorted = computed(() => [...props.persons].sort((x, y) => fullName(x).localeCompare(fullName(y), locale.value)));
const aId = ref(props.initialA || '');
const bId = ref('');
const byId = computed(() => new Map(props.persons.map((p) => [p.id, p])));
const a = computed(() => byId.value.get(aId.value));
const b = computed(() => byId.value.get(bId.value));
const swap = () => ([aId.value, bId.value] = [bId.value, aId.value]);

const result = computed(() => (a.value && b.value ? computeKinship(a.value.id, b.value.id, props.persons, props.relationships) : null));
const reverse = computed(() => (a.value && b.value ? computeKinship(b.value.id, a.value.id, props.persons, props.relationships) : null));
const term = computed(() => result.value && describeKinship(result.value, b.value.sex, locale.value));
const reverseTerm = computed(() => reverse.value && describeKinship(reverse.value, a.value.sex, locale.value));

/** «3.er grado», «2.º grado» */
function ordinal(n) {
  if (locale.value.startsWith('en')) return n;
  return `${n}.${n === 1 || n === 3 ? 'er' : 'º'}`;
}
const degreeText = computed(() => {
  const r = result.value;
  if (!r || !['blood', 'affinity'].includes(r.kind)) return '';
  return t(r.kind === 'blood' ? 'kinship.bloodDegree' : 'kinship.affinityDegree', { n: ordinal(r.degree) });
});

/** Camino paso a paso: «Laura → padre: Pedro → padre: Juan → hijo: Luis». */
const steps = computed(() => {
  const path = result.value?.path || [];
  return path.map((id, i) => {
    const p = byId.value.get(id);
    if (!i) return { id, name: fullName(p) };
    const step = stepRelation(path[i - 1], id, props.relationships);
    const r = step.type === 'partner' ? { kind: 'partner', ...step } : { kind: 'blood', ...step };
    return { id, name: fullName(p), rel: describeKinship(r, p.sex, locale.value) };
  });
});
</script>

<template>
  <BaseModal :title="t('kinship.title')" width="520px" @close="emit('close')">
    <div class="pickers">
      <div class="field">
        <label for="kin-a">{{ t('kinship.person') }}</label>
        <select id="kin-a" v-model="aId">
          <option value="" disabled>{{ t('kinship.choose') }}</option>
          <option v-for="p in sorted" :key="p.id" :value="p.id">{{ fullName(p) }}</option>
        </select>
      </div>
      <button type="button" class="icon-btn icon-btn--sm swap" :aria-label="t('kinship.swap')" :title="t('kinship.swap')" @click="swap">
        <AppIcon name="swap" :size="16" :stroke="2.2" />
      </button>
      <div class="field">
        <label for="kin-b">{{ t('kinship.with') }}</label>
        <select id="kin-b" v-model="bId">
          <option value="" disabled>{{ t('kinship.choose') }}</option>
          <option v-for="p in sorted" :key="p.id" :value="p.id">{{ fullName(p) }}</option>
        </select>
      </div>
    </div>

    <div v-if="result" class="result" aria-live="polite">
      <template v-if="result.kind === 'self'">
        <p class="result__main">{{ t('kinship.self') }}</p>
      </template>
      <template v-else-if="result.kind === 'none'">
        <p class="result__main result__main--none">{{ t('kinship.none', { a: fullName(a), b: fullName(b) }) }}</p>
        <p class="result__sub">{{ t('kinship.noneHint') }}</p>
      </template>
      <template v-else>
        <p class="result__main">
          <i18n-t keypath="kinship.sentence" tag="span">
            <template #b><strong>{{ fullName(b) }}</strong></template>
            <template #term><span class="term">{{ term }}</span></template>
            <template #a><strong>{{ fullName(a) }}</strong></template>
          </i18n-t>
        </p>
        <p v-if="reverseTerm" class="result__sub">{{ t('kinship.sentencePlain', { b: fullName(a), term: reverseTerm, a: fullName(b) }) }}</p>
        <p v-if="degreeText" class="result__degree">{{ degreeText }}</p>

        <ol class="path" :aria-label="t('kinship.path')">
          <li v-for="s in steps" :key="s.id" class="path__step">
            <span v-if="s.rel" class="path__rel">{{ s.rel }}</span>
            <span class="path__name">{{ s.name }}</span>
          </li>
        </ol>
      </template>
    </div>
    <p v-else class="hint-text">{{ t('kinship.hint') }}</p>

    <template v-if="result && result.path.length > 1" #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.close') }}</button>
      <button class="btn btn-primary" type="button" @click="emit('show', result.path)">
        <AppIcon name="tree" :size="16" :stroke="2" />{{ t('kinship.showInTree') }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.pickers {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: end;
  gap: 8px;
}
.swap {
  margin-bottom: 18px;
}
.hint-text {
  margin: 4px 0 0;
  color: var(--c-muted);
  font-size: 0.875rem;
}
.result {
  margin-top: 8px;
  padding: 18px;
  border-radius: var(--radius-lg);
  background: var(--c-fill);
  text-align: center;
}
.result__main {
  margin: 0;
  font-size: 1.125rem;
  line-height: 1.4;
}
.result__main--none {
  font-size: 1rem;
}
.term {
  color: var(--c-primary);
  font-weight: 700;
}
.result__sub {
  margin: 6px 0 0;
  color: var(--c-muted);
  font-size: 0.875rem;
}
.result__degree {
  display: inline-block;
  margin: 10px 0 0;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  color: var(--c-primary);
  font-size: 0.8125rem;
  font-weight: 600;
}
.path {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 4px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
.path__step {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8125rem;
}
.path__step + .path__step::before {
  content: '→';
  color: var(--c-muted);
  margin-right: 2px;
}
.path__rel {
  color: var(--c-muted);
}
.path__rel::after {
  content: ':';
}
.path__name {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--c-surface);
  font-weight: 600;
}
@media (max-width: 480px) {
  .pickers {
    grid-template-columns: 1fr;
  }
  .swap {
    justify-self: center;
    margin: 0;
    transform: rotate(90deg);
  }
}
</style>
