<script setup>
import { computed, reactive, ref } from 'vue';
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
const networkError = ref(false);
const loading = ref(false);
const canSubmit = computed(() => form.username.trim().length >= 3 && form.password.length >= 8 && form.confirm.length >= 8);

const goNext = () => router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : '/trees');

async function submit() {
  error.value = '';
  networkError.value = false;
  if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(form.username.trim())) {
    error.value = t('auth.usernameHint');
    return;
  }
  if (form.password !== form.confirm) {
    error.value = t('auth.passwordsMismatch');
    return;
  }
  loading.value = true;
  try {
    const { confirm, ...data } = form;
    await auth.register({ ...data, username: data.username.trim() });
    goNext();
  } catch (e) {
    networkError.value = !e.response;
    error.value = errorMessage(e, t('auth.registerFailed'));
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
  <AuthLayout :title="t('auth.registerTitle')" :subtitle="t('auth.registerSubtitle')">
    <form novalidate @submit.prevent="submit">
      <div v-if="error" class="form-error" role="alert">
        <span>
          {{ error }}
          <RouterLink v-if="networkError" to="/status" class="diag-link">{{ t('status.link') }}</RouterLink>
        </span>
      </div>

      <div class="field-group">
        <label for="displayName" class="sr-only">{{ t('auth.name') }}</label>
        <input
          id="displayName"
          v-model="form.displayName"
          class="field-group__input"
          :placeholder="t('auth.name')"
          autocomplete="name"
          maxlength="100"
        />
        <label for="username" class="sr-only">{{ t('auth.username') }}</label>
        <input
          id="username"
          v-model="form.username"
          class="field-group__input"
          :placeholder="t('auth.username')"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          maxlength="40"
          required
        />
        <label for="email" class="sr-only">{{ t('auth.email') }}</label>
        <input
          id="email"
          v-model="form.email"
          class="field-group__input"
          type="email"
          :placeholder="`${t('auth.email')} (${t('common.optional')})`"
          autocomplete="email"
          autocapitalize="none"
        />
      </div>
      <p class="field-group-footer">{{ t('auth.usernameHint') }}</p>

      <div class="field-group">
        <label for="password" class="sr-only">{{ t('auth.password') }}</label>
        <input
          id="password"
          v-model="form.password"
          class="field-group__input"
          type="password"
          :placeholder="t('auth.password')"
          autocomplete="new-password"
          minlength="8"
          required
        />
        <label for="confirm" class="sr-only">{{ t('auth.repeatPassword') }}</label>
        <input
          id="confirm"
          v-model="form.confirm"
          class="field-group__input"
          type="password"
          :placeholder="t('auth.repeatPassword')"
          autocomplete="new-password"
          minlength="8"
          required
        />
      </div>
      <p class="field-group-footer">{{ t('auth.passwordHint') }}</p>

      <button class="btn btn-primary btn-lg btn-pill btn-block" :disabled="loading || !canSubmit">
        <span v-if="loading" class="spinner spinner--on" aria-hidden="true" />
        {{ loading ? t('auth.registering') : t('auth.register') }}
      </button>
    </form>
    <GoogleButton @credential="google" @error="error = $event" />
    <p class="switch">
      {{ t('auth.haveAccount') }}
      <RouterLink :to="{ name: 'login', query: route.query }">{{ t('auth.signIn') }}</RouterLink>
    </p>
    <p class="legal-links">
      <RouterLink to="/privacy">{{ t('auth.privacy') }}</RouterLink>
      <span aria-hidden="true">·</span>
      <RouterLink to="/terms">{{ t('auth.terms') }}</RouterLink>
    </p>
  </AuthLayout>
</template>

<style scoped>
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
