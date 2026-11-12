<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AuthLayout from '@/components/AuthLayout.vue';
import GoogleButton from '@/components/GoogleButton.vue';
import { useAuthStore } from '@/stores/auth.js';
import { errorMessage } from '@/api/http.js';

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
    error.value = errorMessage(e, 'No se pudo iniciar sesión');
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
    error.value = errorMessage(e, 'No se pudo iniciar sesión con Google');
  }
}
</script>

<template>
  <AuthLayout title="Inicia sesión" subtitle="Bienvenido de nuevo a GenTree.">
    <form @submit.prevent="submit">
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <div class="field">
        <label for="username">Usuario o email</label>
        <input id="username" v-model="form.username" autocomplete="username" required autofocus />
      </div>
      <div class="field">
        <label for="password">Contraseña</label>
        <input id="password" v-model="form.password" type="password" autocomplete="current-password" required />
      </div>
      <button class="btn btn-primary btn-block" :disabled="loading">{{ loading ? 'Entrando…' : 'Entrar' }}</button>
    </form>
    <GoogleButton @credential="google" @error="error = $event" />
    <p class="switch muted">
      ¿No tienes cuenta? <RouterLink :to="{ name: 'register', query: route.query }">Regístrate</RouterLink>
    </p>
  </AuthLayout>
</template>

<style scoped>
.switch {
  margin-top: 24px;
  text-align: center;
}
</style>
