<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import { confirmDialog } from '@/services/confirm.js';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';

const props = defineProps({ tree: { type: Object, required: true } });
const emit = defineEmits(['close', 'saved', 'deleted']);

const { t } = useI18n();
const form = reactive({ name: props.tree.name, description: props.tree.description });
const error = ref('');
const saving = ref(false);

async function submit() {
  saving.value = true;
  error.value = '';
  try {
    await treesApi.update(props.tree.id, form);
    emit('saved');
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    saving.value = false;
  }
}

async function remove() {
  const ok = await confirmDialog({
    title: t('trees.confirmDeleteTitle', { name: props.tree.name }),
    message: t('trees.confirmDeleteText'),
    confirmLabel: t('common.delete'),
    destructive: true,
  });
  if (!ok) return;
  try {
    await treesApi.remove(props.tree.id);
    emit('deleted');
  } catch (e) {
    error.value = errorMessage(e);
  }
}
</script>

<template>
  <BaseModal :title="t('treeSettings.title')" @close="emit('close')">
    <form id="tree-settings" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <div class="field">
        <label for="tn">{{ t('treeSettings.name') }}</label>
        <input id="tn" v-model="form.name" required maxlength="120" />
      </div>
      <div class="field">
        <label for="td">{{ t('treeSettings.description') }}</label>
        <textarea id="td" v-model="form.description" maxlength="2000" rows="3" />
      </div>
    </form>
    <template #footer>
      <button v-if="tree.role === 'owner'" class="btn btn-danger danger-btn" type="button" @click="remove">{{ t('trees.deleteTree') }}</button>
      <span class="spacer" />
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="tree-settings" :disabled="saving">{{ t('common.save') }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
@media (max-width: 767px) {
  .danger-btn {
    order: 3;
    flex-basis: 100% !important;
  }
}
</style>
