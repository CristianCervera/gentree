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
const networkError = ref(false);
const loading = ref(false);

const goNext = () => router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : '/trees');

async function submit() {
  error.value = '';
  networkError.value = false;
  loading.value = true;
  try {
    await auth.login(form);
    goNext();
  } catch (e) {
    networkError.value = !e.response;
    error.value = errorMessage(e, t('auth.loginFailed'));
  } finally {
    loading.value = false;
  }
}

async function google(credential) {
  error.value = '';
  networkError.value = false;
  try {
    await auth.loginWithGoogle(credential);
    goNext();
  } catch (e) {
    networkError.value = !e.response;
    error.value = errorMessage(e, t('auth.googleFailed'));
  }
}
</script>

<template>
  <AuthLayout :title="t('auth.loginTitle')" :subtitle="t('auth.loginSubtitle')">
    <form novalidate @submit.prevent="submit">
      <div v-if="error" class="form-error" role="alert">
        <span>
          {{ error }}
          <RouterLink v-if="networkError" to="/status" class="diag-link">{{ t('status.link') }}</RouterLink>
        </span>
      </div>
      <div class="field-group">
        <label for="username" class="sr-only">{{ t('auth.usernameOrEmail') }}</label>
        <input
          id="username"
          v-model="form.username"
          class="field-group__input"
          :placeholder="t('auth.usernameOrEmail')"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
          autofocus
        />
        <label for="password" class="sr-only">{{ t('auth.password') }}</label>
        <input
          id="password"
          v-model="form.password"
          class="field-group__input"
          type="password"
          :placeholder="t('auth.password')"
          autocomplete="current-password"
          required
        />
      </div>
      <button class="btn btn-primary btn-lg btn-pill btn-block submit" :disabled="loading || !form.username || !form.password">
        <span v-if="loading" class="spinner spinner--on" aria-hidden="true" />
        {{ loading ? t('auth.loggingIn') : t('auth.login') }}
      </button>
    </form>
    <GoogleButton @credential="google" @error="error = $event" />
    <p class="switch">
      {{ t('auth.noAccount') }}
      <RouterLink :to="{ name: 'register', query: route.query }">{{ t('auth.signUp') }}</RouterLink>
    </p>
    <p class="legal-links">
      <RouterLink to="/privacy">{{ t('auth.privacy') }}</RouterLink>
      <span aria-hidden="true">·</span>
      <RouterLink to="/terms">{{ t('auth.terms') }}</RouterLink>
    </p>
  </AuthLayout>
</template>

<style scoped>
.submit {
  margin-top: 16px;
}
.spinner--on {
  width: 18px;
  height: 18px;
  border-color: rgba(255, 255, 255, 0.35);
  border-top-color: currentColor;
}
.switch {
  margin: 28px 0 8px;
  color: var(--c-muted);
}
.switch a {
  font-weight: 600;
}
.legal-links {
  display: flex;
  justify-content: center;
  gap: 8px;
  font-size: 0.8125rem;
  color: var(--c-label-3);
}
.legal-links a {
  color: var(--c-muted);
}
.diag-link {
  display: block;
  margin-top: 4px;
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
}
</style>
