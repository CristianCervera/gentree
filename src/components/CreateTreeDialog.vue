<script setup>
import DateOrYearInput from '@/components/DateOrYearInput.vue';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import { useI18n } from 'vue-i18n';
import BaseModal from './BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';
import { splitFullName } from '@/utils/names.js';

const emit = defineEmits(['close', 'created']);
const { t, locale } = useI18n();
const auth = useAuthStore();

const form = reactive({
  name: '',
  description: '',
  startFrom: 'self',
  person: { name: '', firstSurname: '', secondSurname: '', sex: '', birthDate: '', description: '' },
});
const SEXES = [
  { value: 'male', label: 'person.sex.male' },
  { value: 'female', label: 'person.sex.female' },
];
const error = ref('');
const saving = ref(false);

/* Árbol combinado: incluye otros árboles (propios o compartidos contigo) y se actualiza solo */
const combine = computed(() => form.startFrom === 'combine');
const available = ref([]);
const sources = ref([]);
onMounted(async () => {
  try {
    const { owned, shared } = await treesApi.list();
    available.value = [...owned, ...shared];
  } catch {
    available.value = [];
  }
});

// "Desde mí" rellena nombre y apellidos a partir del nombre de la cuenta (se pueden corregir)
watch(
  () => form.startFrom,
  (from) => {
    if (from === 'combine') return;
    const p = from === 'self' ? splitFullName(auth.user.displayName) : { name: '', firstSurname: '', secondSurname: '' };
    Object.assign(form.person, p, { sex: '', birthDate: '' });
  },
  { immediate: true },
);

/* Campos obligatorios: tras intentar crear el árbol se señalan los que faltan */
const triedSubmit = ref(false);
const missing = computed(() =>
  [
    !form.name.trim() && { key: 'treeName', id: 'tname', label: t('person.form.missingTreeName') },
    combine.value && !sources.value.length && { key: 'sources', id: 'src-first', label: t('combine.missing') },
    !combine.value && !form.person.name.trim() && { key: 'name', id: 'rname', label: t('person.form.missingName') },
    !combine.value && !form.person.sex && { key: 'sex', id: 'rsex-first', label: t('person.form.missingSex') },
  ].filter(Boolean),
);
const isMissing = (key) => triedSubmit.value && missing.value.some((m) => m.key === key);
const missingText = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(missing.value.map((m) => m.label)));

async function submit() {
  if (missing.value.length) {
    triedSubmit.value = true;
    document.getElementById(missing.value[0].id)?.focus();
    return;
  }
  error.value = '';
  saving.value = true;
  try {
    const { tree } = await treesApi.create(
      combine.value
        ? { name: form.name, description: form.description, sources: sources.value }
        : { name: form.name, description: form.description, startFrom: form.startFrom, rootPerson: { ...form.person } },
    );
    emit('created', tree);
  } catch (e) {
    error.value = errorMessage(e, t('trees.create.failed'));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="t('trees.create.title')" @close="emit('close')">
    <form id="create-tree" novalidate @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <p v-if="triedSubmit && missing.length" class="missing-summary" role="alert">
        <AppIcon name="close" :size="16" :stroke="2.4" />
        <span>{{ t('person.form.missingSummary', { list: missingText }) }}</span>
      </p>
      <p v-else class="required-note">
        <i18n-t keypath="person.form.requiredNote"><template #mark><span class="req" aria-hidden="true">*</span></template></i18n-t>
      </p>
      <div class="field" :class="{ 'field--invalid': isMissing('treeName') }">
        <label for="tname">{{ t('trees.create.name') }}<span class="req" aria-hidden="true">*</span></label>
        <input id="tname" v-model="form.name" aria-required="true" maxlength="120" :placeholder="t('trees.create.namePlaceholder')" autofocus />
        <p v-if="isMissing('treeName')" class="field-error">{{ t('person.form.errorTreeName') }}</p>
      </div>
      <div class="field">
        <label for="tdesc">{{ t('trees.create.description') }} <span class="hint">({{ t('common.optional') }})</span></label>
        <textarea id="tdesc" v-model="form.description" maxlength="2000" rows="2" />
      </div>

      <div class="field">
        <span class="label">{{ t('trees.create.startFrom') }}</span>
        <div class="segmented">
          <label><input v-model="form.startFrom" type="radio" value="self" />{{ t('trees.create.fromMe') }}</label>
          <label><input v-model="form.startFrom" type="radio" value="other" />{{ t('trees.create.fromOther') }}</label>
          <label><input v-model="form.startFrom" type="radio" value="combine" />{{ t('combine.option') }}</label>
        </div>
      </div>

      <div v-if="combine" class="field sources" :class="{ 'field--invalid': isMissing('sources') }" role="group" aria-labelledby="src-title">
        <span id="src-title" class="label">{{ t('combine.choose') }}<span class="req" aria-hidden="true">*</span></span>
        <p class="hint">{{ t('combine.chooseHint') }}</p>
        <div v-if="available.length" class="group__body">
          <label v-for="(tr, i) in available" :key="tr.id" class="row-item source-row">
            <input :id="i === 0 ? 'src-first' : undefined" v-model="sources" type="checkbox" :value="tr.id" />
            <span class="row-item__body">
              <span class="row-item__title">{{ tr.name }}</span>
              <span class="row-item__subtitle">
                {{ t('common.persons', tr.personCount) }}<template v-if="tr.role !== 'owner'"> · {{ t('editor.ownedBy', { name: tr.owner.displayName }) }}</template>
              </span>
            </span>
          </label>
        </div>
        <p v-else class="hint">{{ t('combine.none') }}</p>
        <p v-if="isMissing('sources')" class="field-error">{{ t('combine.error') }}</p>
      </div>

      <div v-else class="person" role="group" aria-labelledby="person-title">
        <p id="person-title" class="label person__title">
          {{ form.startFrom === 'self' ? t('trees.create.aboutMeTitle') : t('trees.create.aboutOtherTitle') }}
        </p>
        <div class="field" :class="{ 'field--invalid': isMissing('name') }">
          <label for="rname">{{ t('person.form.name') }}<span class="req" aria-hidden="true">*</span></label>
          <input id="rname" v-model="form.person.name" aria-required="true" maxlength="120" :placeholder="t('trees.create.personPlaceholder')" />
          <p v-if="isMissing('name')" class="field-error">{{ t('person.form.errorName') }}</p>
        </div>
        <div class="row-2">
          <div class="field">
            <label for="rs1">{{ t('person.form.firstSurname') }} <span class="hint">({{ t('common.optional') }})</span></label>
            <input id="rs1" v-model="form.person.firstSurname" maxlength="80" />
          </div>
          <div class="field">
            <label for="rs2">{{ t('person.form.secondSurname') }} <span class="hint">({{ t('common.optional') }})</span></label>
            <input id="rs2" v-model="form.person.secondSurname" maxlength="80" />
          </div>
        </div>
        <div class="field" :class="{ 'field--invalid': isMissing('sex') }">
          <span id="rsex-label" class="label">{{ t('person.form.sex') }}<span class="req" aria-hidden="true">*</span></span>
          <div class="segmented segmented--fit" role="radiogroup" aria-labelledby="rsex-label" aria-required="true">
            <label v-for="(s, i) in SEXES" :key="s.value">
              <input :id="i === 0 ? 'rsex-first' : undefined" v-model="form.person.sex" type="radio" name="rsex" :value="s.value" />{{ t(s.label) }}
            </label>
          </div>
          <p v-if="isMissing('sex')" class="field-error">{{ t('person.form.errorSex') }}</p>
        </div>
        <div class="field">
          <label for="rbirth">{{ t('person.form.birthDate') }} <span class="hint">({{ t('common.optional') }})</span></label>
          <DateOrYearInput id="rbirth" v-model="form.person.birthDate" />
        </div>
        <div class="field">
          <label for="rdesc">{{ t('person.form.description') }} <span class="hint">({{ t('common.optional') }})</span></label>
          <textarea id="rdesc" v-model="form.person.description" maxlength="2000" rows="2" :placeholder="t('person.form.descriptionPlaceholder')" />
        </div>
      </div>
      <p class="hint">{{ combine ? t('combine.createHint') : t('trees.create.hint') }}</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="create-tree" :disabled="saving">
        {{ t('trees.create.submit') }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.person {
  margin: 4px 0 8px;
  padding: 12px 14px 0;
  border-radius: var(--radius);
  background: var(--c-fill);
}
.person__title {
  margin: 0 0 10px;
  font-weight: 600;
}
.person .segmented {
  background: var(--c-fill-2);
}
.person .field input:not([type='radio']),
.person .field textarea {
  background: var(--c-surface);
}
.row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
@media (max-width: 420px) {
  .row-2 {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
.source-row {
  cursor: pointer;
}
.source-row input {
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--c-primary);
  flex-shrink: 0;
}
.sources .hint {
  margin: 0 0 4px;
}
</style>
