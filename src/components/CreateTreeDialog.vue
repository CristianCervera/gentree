<script setup>
import DateOrYearInput from '@/components/DateOrYearInput.vue';
import { reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from './BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';
import { splitFullName } from '@/utils/names.js';

const emit = defineEmits(['close', 'created']);
const { t } = useI18n();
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
const today = new Date().toISOString().slice(0, 10);
const error = ref('');
const saving = ref(false);

// "Desde mí" rellena nombre y apellidos a partir del nombre de la cuenta (se pueden corregir)
watch(
  () => form.startFrom,
  (from) => {
    const p = from === 'self' ? splitFullName(auth.user.displayName) : { name: '', firstSurname: '', secondSurname: '' };
    Object.assign(form.person, p, { sex: '', birthDate: '' });
  },
  { immediate: true },
);

async function submit() {
  error.value = '';
  saving.value = true;
  try {
    const { tree } = await treesApi.create({
      name: form.name,
      description: form.description,
      startFrom: form.startFrom,
      rootPerson: { ...form.person },
    });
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
    <form id="create-tree" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <div class="field">
        <label for="tname">{{ t('trees.create.name') }}</label>
        <input id="tname" v-model="form.name" required maxlength="120" :placeholder="t('trees.create.namePlaceholder')" autofocus />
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
        </div>
      </div>

      <div class="person" role="group" aria-labelledby="person-title">
        <p id="person-title" class="label person__title">
          {{ form.startFrom === 'self' ? t('trees.create.aboutMeTitle') : t('trees.create.aboutOtherTitle') }}
        </p>
        <div class="field">
          <label for="rname">{{ t('person.form.name') }} *</label>
          <input id="rname" v-model="form.person.name" required maxlength="120" :placeholder="t('trees.create.personPlaceholder')" />
        </div>
        <div class="row-2">
          <div class="field">
            <label for="rs1">{{ t('person.form.firstSurname') }}</label>
            <input id="rs1" v-model="form.person.firstSurname" maxlength="80" />
          </div>
          <div class="field">
            <label for="rs2">{{ t('person.form.secondSurname') }}</label>
            <input id="rs2" v-model="form.person.secondSurname" maxlength="80" />
          </div>
        </div>
        <div class="field">
          <span id="rsex-label" class="label">{{ t('person.form.sex') }} *</span>
          <div class="segmented segmented--fit" role="radiogroup" aria-labelledby="rsex-label" aria-required="true">
            <label v-for="s in SEXES" :key="s.value">
              <input v-model="form.person.sex" type="radio" name="rsex" :value="s.value" required />{{ t(s.label) }}
            </label>
          </div>
        </div>
        <div class="field">
          <label for="rbirth">{{ t('person.form.birthDate') }} *</label>
          <DateOrYearInput id="rbirth" v-model="form.person.birthDate" required />
        </div>
        <div class="field">
          <label for="rdesc">{{ t('person.form.description') }} <span class="hint">({{ t('common.optional') }})</span></label>
          <textarea id="rdesc" v-model="form.person.description" maxlength="2000" rows="2" :placeholder="t('person.form.descriptionPlaceholder')" />
        </div>
      </div>
      <p class="hint">{{ t('trees.create.hint') }}</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="create-tree" :disabled="saving || !form.name.trim() || !form.person.name.trim() || !form.person.sex || !form.person.birthDate">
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
</style>
