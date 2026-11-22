<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { invitesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import AppLogo from '@/components/AppLogo.vue';
import AppIcon from '@/components/AppIcon.vue';
import UserAvatar from '@/components/UserAvatar.vue';

/**
 * Página de un enlace de invitación (/invite/:token).
 * Sin sesión: muestra la invitación y pide entrar o crear una cuenta (y vuelve aquí).
 * Con sesión: un botón da acceso al árbol con el permiso del enlace.
 */
const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const auth = useAuthStore();
const toast = useToastStore();
const invite = ref(null);
const error = ref('');
const joining = ref(false);
const token = computed(() => route.params.token);
const back = computed(() => ({ redirect: route.fullPath }));

onMounted(async () => {
  try {
    invite.value = (await invitesApi.preview(token.value)).invite;
  } catch (e) {
    error.value = errorMessage(e);
  }
});

async function join() {
  joining.value = true;
  try {
    const { treeId, role } = await invitesApi.accept(token.value);
    if (role !== 'owner') toast.success(t('invite.joined', { tree: invite.value.treeName }));
    router.replace(`/trees/${treeId}`);
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    joining.value = false;
  }
}
</script>

<template>
  <main class="invite">
    <div class="invite__card card">
      <AppLogo :size="56" />
      <template v-if="error">
        <AppIcon name="link" :size="36" :stroke="1.6" class="muted" />
        <h1>{{ t('invite.invalidTitle') }}</h1>
        <p class="muted">{{ error }}</p>
        <p class="muted small">{{ t('invite.invalidHint') }}</p>
        <RouterLink to="/trees" class="btn btn-tinted btn-pill">{{ t('invite.goHome') }}</RouterLink>
      </template>
      <div v-else-if="!invite" class="spinner" role="status" :aria-label="t('common.loading')" />
      <template v-else>
        <UserAvatar :name="invite.owner.displayName" :src="invite.owner.avatarUrl" :size="64" />
        <p class="invite__who">{{ t('invite.from', { name: invite.owner.displayName }) }}</p>
        <h1 class="invite__tree">{{ invite.treeName }}</h1>
        <p class="muted">{{ t('common.persons', { n: invite.persons }, invite.persons) }}</p>
        <span class="badge" :class="invite.role === 'editor' ? 'badge-primary' : ''">
          <AppIcon :name="invite.role === 'editor' ? 'pencil' : 'eye'" :size="12" :stroke="2.2" />
          {{ invite.role === 'editor' ? t('invite.canEdit') : t('invite.canView') }}
        </span>

        <template v-if="auth.isAuthenticated">
          <button class="btn btn-primary btn-lg btn-pill btn-block" :disabled="joining" @click="join">
            {{ joining ? t('common.loading') : t('invite.join') }}
          </button>
          <p class="muted small">{{ t('invite.as', { name: auth.user.displayName }) }}</p>
        </template>
        <template v-else>
          <p class="muted small">{{ t('invite.needAccount') }}</p>
          <RouterLink :to="{ name: 'register', query: back }" class="btn btn-primary btn-lg btn-pill btn-block">{{ t('invite.signUp') }}</RouterLink>
          <RouterLink :to="{ name: 'login', query: back }" class="btn btn-lg btn-pill btn-block">{{ t('invite.signIn') }}</RouterLink>
        </template>
      </template>
    </div>
  </main>
</template>

<style scoped>
.invite {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
  background: var(--c-bg);
}
.invite__card {
  width: min(420px, 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 32px 24px;
  text-align: center;
}
.invite__card h1 {
  margin: 4px 0 0;
  font-size: 1.5rem;
}
.invite__who {
  margin: 6px 0 0;
  color: var(--c-muted);
}
.invite__tree {
  overflow-wrap: anywhere;
}
.invite__card .btn-block {
  margin-top: 6px;
}
.muted {
  color: var(--c-muted);
  margin: 0;
}
.small {
  font-size: 0.875rem;
}
</style>
