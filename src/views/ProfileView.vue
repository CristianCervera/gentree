<script setup>
import { ref } from 'vue';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import UserAvatar from '@/components/UserAvatar.vue';

const auth = useAuthStore();
const toast = useToastStore();
const displayName = ref(auth.user.displayName);
const saving = ref(false);

async function save() {
  saving.value = true;
  try {
    await auth.updateProfile({ displayName: displayName.value });
    toast.success('Perfil actualizado');
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="page profile">
    <h1>Mi perfil</h1>
    <div class="card profile__card">
      <div class="row profile__head">
        <UserAvatar :name="auth.user.displayName" :src="auth.user.avatarUrl" :size="64" />
        <div>
          <strong>@{{ auth.user.username }}</strong>
          <div class="muted">{{ auth.user.email || 'Sin email' }}</div>
          <div class="row" style="margin-top: 6px">
            <span v-if="auth.user.hasPassword" class="badge">Usuario y contraseña</span>
            <span v-if="auth.user.hasGoogle" class="badge badge-primary">Cuenta de Google</span>
          </div>
        </div>
      </div>
      <form @submit.prevent="save">
        <div class="field">
          <label for="dn">Nombre visible</label>
          <input id="dn" v-model="displayName" required maxlength="100" />
        </div>
        <button class="btn btn-primary" :disabled="saving">Guardar</button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.profile {
  max-width: 560px;
}
.profile__card {
  padding: 24px;
}
.profile__head {
  gap: 16px;
  margin-bottom: 24px;
}
</style>
