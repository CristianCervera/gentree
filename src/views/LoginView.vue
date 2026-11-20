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

const form = reactive({ username: '', password: '' });
const error = ref('');
const loading = ref(false);

const goNext = () => router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : '/trees');

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    await auth.login(form);
    goNext();
  } catch (e) {
    error.value = errorMessage(e, t('auth.loginFailed'));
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
  <AuthLayout :title="t('auth.loginTitle')" :subtitle="t('auth.loginSubtitle')">
    <form @submit.prevent="submit">
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <div class="field">
        <label for="username">{{ t('auth.usernameOrEmail') }}</label>
        <input id="username" v-model="form.username" autocomplete="username" required autofocus />
      </div>
      <div class="field">
        <label for="password">{{ t('auth.password') }}</label>
        <input id="password" v-model="form.password" type="password" autocomplete="current-password" required />
      </div>
      <button class="btn btn-primary btn-block" :disabled="loading">{{ loading ? t('auth.loggingIn') : t('auth.login') }}</button>
    </form>
    <GoogleButton @credential="google" @error="error = $event" />
    <p class="switch muted">
      {{ t('auth.noAccount') }} <RouterLink :to="{ name: 'register', query: route.query }">{{ t('auth.signUp') }}</RouterLink>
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
