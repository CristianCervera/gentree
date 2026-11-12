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

const form = reactive({ displayName: '', username: '', email: '', password: '', confirm: '' });
const error = ref('');
const loading = ref(false);

const goNext = () => router.replace(typeof route.query.redirect === 'string' ? route.query.redirect : '/trees');

async function submit() {
  error.value = '';
  if (form.password !== form.confirm) {
    error.value = 'Las contraseñas no coinciden';
    return;
  }
  loading.value = true;
  try {
    const { confirm, ...data } = form;
    await auth.register(data);
    goNext();
  } catch (e) {
    error.value = errorMessage(e, 'No se pudo crear la cuenta');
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
    error.value = errorMessage(e, 'No se pudo continuar con Google');
  }
}
</script>

<template>
  <AuthLayout title="Crea tu cuenta" subtitle="Empieza tu primer árbol en un minuto.">
    <form @submit.prevent="submit">
      <div v-if="error" class="form-error" role="alert">{{ error }}</div>
      <div class="field">
        <label for="displayName">Nombre</label>
        <input id="displayName" v-model="form.displayName" autocomplete="name" placeholder="Ana García" maxlength="100" />
      </div>
      <div class="field">
        <label for="username">Usuario</label>
        <input id="username" v-model="form.username" autocomplete="username" required minlength="3" maxlength="40" pattern="[a-zA-Z0-9_.\-]+" />
        <span class="hint">Letras, números, puntos y guiones. Otros usuarios te encontrarán por él.</span>
      </div>
      <div class="field">
        <label for="email">Email <span class="hint">(opcional)</span></label>
        <input id="email" v-model="form.email" type="email" autocomplete="email" />
      </div>
      <div class="field">
        <label for="password">Contraseña</label>
        <input id="password" v-model="form.password" type="password" autocomplete="new-password" required minlength="8" />
      </div>
      <div class="field">
        <label for="confirm">Repite la contraseña</label>
        <input id="confirm" v-model="form.confirm" type="password" autocomplete="new-password" required minlength="8" />
      </div>
      <button class="btn btn-primary btn-block" :disabled="loading">{{ loading ? 'Creando cuenta…' : 'Crear cuenta' }}</button>
    </form>
    <GoogleButton @credential="google" @error="error = $event" />
    <p class="switch muted">
      ¿Ya tienes cuenta? <RouterLink :to="{ name: 'login', query: route.query }">Inicia sesión</RouterLink>
    </p>
  </AuthLayout>
</template>

<style scoped>
.switch {
  margin-top: 24px;
  text-align: center;
}
</style>
