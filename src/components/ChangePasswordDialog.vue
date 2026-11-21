<script setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import BaseModal from './BaseModal.vue';

const emit = defineEmits(['close']);
const { t } = useI18n();
const auth = useAuthStore();
const toast = useToastStore();
const hasPassword = auth.user.hasPassword;
const form = reactive({ current: '', next: '', repeat: '' });
const saving = ref(false);
const error = ref('');

const mismatch = computed(() => form.repeat && form.next !== form.repeat);
const valid = computed(() => (!hasPassword || form.current) && form.next.length >= 8 && form.next === form.repeat);

async function submit() {
  if (!valid.value || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    await auth.changePassword({ currentPassword: hasPassword ? form.current : undefined, newPassword: form.next });
    toast.success(t('password.changed'));
    emit('close');
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="hasPassword ? t('password.change') : t('password.create')" width="440px" @close="emit('close')">
    <form id="change-password" @submit.prevent="submit">
      <p v-if="!hasPassword" class="hint-text">{{ t('password.createHint') }}</p>
      <div v-if="hasPassword" class="field">
        <label for="pw-current">{{ t('password.current') }}</label>
        <input id="pw-current" v-model="form.current" type="password" autocomplete="current-password" required autofocus />
      </div>
      <div class="field">
        <label for="pw-new">{{ t('password.new') }}</label>
        <input id="pw-new" v-model="form.next" type="password" autocomplete="new-password" minlength="8" maxlength="128" required />
      </div>
      <div class="field">
        <label for="pw-repeat">{{ t('password.repeat') }}</label>
        <input id="pw-repeat" v-model="form.repeat" type="password" autocomplete="new-password" required :aria-invalid="mismatch || undefined" />
      </div>
      <p class="hint-text" :class="{ bad: mismatch }" role="status">{{ mismatch ? t('password.mismatch') : t('password.rules') }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="change-password" :disabled="!valid || saving">{{ t('common.save') }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.hint-text {
  margin: 0 0 12px;
  color: var(--c-muted);
  font-size: 0.875rem;
}
.hint-text.bad,
.error {
  color: var(--c-danger);
}
.error {
  margin: 0;
  font-size: 0.875rem;
}
</style>
