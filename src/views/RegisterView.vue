<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AuthLayout from '@/components/AuthLayout.vue';
import GoogleButton from '@/components/GoogleButton.vue';
import { useAuthStore } from '@/stores/auth.js';
import { errorMessage } from '@/api/http.js';

const { t } = useI18n();
const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const form = reactive({ displayName: '', username: '', email: '', password: '', confirm: '' });
const error = ref('');
const loading = ref(false);

const goNext = () => router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : '/trees');

async function submit() {
  error.value = '';
  if (form.password !== form.confirm) {
    error.value = t('auth.passwordsMismatch');
    return;
  }
  loading.value = true;
  try {
    const { confirm, ...data } = form;
    await auth.register(data);
    goNext();
  } catch (e) {
    error.value = errorMessage(e, t('auth.registerFailed'));
  } finally {
    loading.value = false;
  }
}

async function google(credential) {
  error.value = '';
  try {
    await auth.loginWithGoogle(credential);
    goNext();
  } catch (e) {
    error.value = errorMessage(e, t('auth.googleFailed'));
  }
}
</script>

<template>
  <AuthLayout :title="t('auth.registerTitle')" :subtitle="t('auth.registerSubtitle')">
    <form @submit.prevent="submit">
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <div class="field">
        <label for="displayName">{{ t('auth.name') }}</label>
        <input id="displayName" v-model="form.displayName" autocomplete="name" :placeholder="t('auth.namePlaceholder')" maxlength="100" />
      </div>
      <div class="field">
        <label for="username">{{ t('auth.username') }}</label>
        <input id="username" v-model="form.username" autocomplete="username" required minlength="3" maxlength="40" pattern="[a-zA-Z0-9_.\-]+" />
        <span class="hint">{{ t('auth.usernameHint') }}</span>
      </div>
      <div class="field">
        <label for="email">{{ t('auth.email') }} <span class="hint">({{ t('common.optional') }})</span></label>
        <input id="email" v-model="form.email" type="email" autocomplete="email" />
      </div>
      <div class="field">
        <label for="password">{{ t('auth.password') }}</label>
        <input id="password" v-model="form.password" type="password" autocomplete="new-password" required minlength="8" />
      </div>
      <div class="field">
        <label for="confirm">{{ t('auth.repeatPassword') }}</label>
        <input id="confirm" v-model="form.confirm" type="password" autocomplete="new-password" required minlength="8" />
      </div>
      <button class="btn btn-primary btn-block" :disabled="loading">{{ loading ? t('auth.registering') : t('auth.register') }}</button>
    </form>
    <GoogleButton @credential="google" @error="error = $event" />
    <p class="switch muted">
      {{ t('auth.haveAccount') }} <RouterLink :to="{ name: 'login', query: route.query }">{{ t('auth.signIn') }}</RouterLink>
    </p>
    <p class="legal-links muted">
      <RouterLink to="/privacy">{{ t('auth.privacy') }}</RouterLink> · <RouterLink to="/terms">{{ t('auth.terms') }}</RouterLink>
    </p>
  </AuthLayout>
</template>

<style scoped>
.switch {
  margin-top: 24px;
  text-align: center;
}
.legal-links {
  text-align: center;
  font-size: 0.82rem;
}
</style>
