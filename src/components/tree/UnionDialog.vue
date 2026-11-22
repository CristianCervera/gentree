<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { fullName } from '@/utils/names.js';
import BaseModal from '@/components/BaseModal.vue';
import UnionFields from './UnionFields.vue';

/** Edita una relación de pareja: pareja o expareja, y fechas de boda y divorcio. */
const props = defineProps({
  treeId: { type: String, required: true },
  union: { type: Object, required: true }, // relación (id, status, marriageDate, divorceDate)
  a: { type: Object, required: true },
  b: { type: Object, required: true },
});
const emit = defineEmits(['close', 'saved']);
const { t } = useI18n();
const form = ref({
  status: props.union.status || 'current',
  marriageDate: props.union.marriageDate || '',
  divorceDate: props.union.divorceDate || '',
});
const saving = ref(false);
const error = ref('');

async function submit() {
  saving.value = true;
  error.value = '';
  try {
    const { relationship } = await treesApi.updateRelationship(props.treeId, props.union.id, {
      unionStatus: form.value.status,
      marriageDate: form.value.marriageDate,
      divorceDate: form.value.status === 'ex' ? form.value.divorceDate : '',
    });
    emit('saved', relationship);
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="t('union.title')" width="460px" @close="emit('close')">
    <form id="union-form" @submit.prevent="submit">
      <p class="who">{{ fullName(a) }} <span aria-hidden="true">·</span> {{ fullName(b) }}</p>
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <UnionFields v-model="form" id-prefix="edit-union" />
      <p class="hint-text">{{ t('union.hint') }}</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="union-form" :disabled="saving">{{ t('common.save') }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.who {
  margin: 0 0 16px;
  font-weight: 600;
  text-align: center;
}
.hint-text {
  margin: 4px 0 0;
  color: var(--c-muted);
  font-size: 0.8125rem;
}
</style>
