<script setup>
import { reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from './BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';

const emit = defineEmits(['close', 'created']);
const { t } = useI18n();
const auth = useAuthStore();

const form = reactive({
  name: '',
  description: '',
  startFrom: 'self',
  rootName: '',
  rootDescription: '',
});
const error = ref('');
const saving = ref(false);

async function submit() {
  error.value = '';
  saving.value = true;
  try {
    const { tree } = await treesApi.create({
      name: form.name,
      description: form.description,
      startFrom: form.startFrom,
      rootPerson:
        form.startFrom === 'other'
          ? { name: form.rootName, description: form.rootDescription }
          : form.rootDescription
            ? { name: auth.user.displayName, description: form.rootDescription }
            : undefined,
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
          <label><input v-model="form.startFrom" type="radio" value="self" /> {{ t('trees.create.fromMe') }}</label>
          <label><input v-model="form.startFrom" type="radio" value="other" /> {{ t('trees.create.fromOther') }}</label>
        </div>
      </div>
      <template v-if="form.startFrom === 'other'">
        <div class="field">
          <label for="rname">{{ t('trees.create.personName') }}</label>
          <input id="rname" v-model="form.rootName" required maxlength="120" :placeholder="t('trees.create.personPlaceholder')" />
        </div>
      </template>
      <div class="field">
        <label for="rdesc">
          {{ form.startFrom === 'self' ? t('trees.create.aboutMe') : t('trees.create.aboutOther') }}
          <span class="hint">({{ t('common.optional') }})</span>
        </label>
        <textarea id="rdesc" v-model="form.rootDescription" maxlength="2000" rows="2" />
      </div>
      <p class="hint">{{ t('trees.create.hint') }}</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="create-tree" :disabled="saving">{{ t('trees.create.submit') }}</button>
    </template>
  </BaseModal>
</template>
