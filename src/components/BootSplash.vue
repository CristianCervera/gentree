<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import AppLogo from './AppLogo.vue';

/** Pantalla de arranque mientras se recupera la sesión (nunca una página en blanco). */
const { t } = useI18n();
const auth = useAuthStore();
const slow = ref(false);
let timer = null;

onMounted(() => (timer = setTimeout(() => (slow.value = true), 12000)));
onBeforeUnmount(() => clearTimeout(timer));

const retry = () => location.reload();
function logout() {
  auth.logout();
  location.assign('/login');
}
</script>

<template>
  <div class="boot" role="status" aria-live="polite">
    <AppLogo :size="72" class="boot__logo" />
    <span class="spinner boot__spinner" aria-hidden="true" />
    <p class="boot__text">{{ auth.bootStatus === 'retrying' ? t('common.waking') : t('common.loading') }}</p>
    <div v-if="slow" class="boot__slow">
      <p>{{ t('boot.slow') }}</p>
      <div class="boot__actions">
        <button class="btn btn-tinted btn-pill" @click="retry">{{ t('auth.retry') }}</button>
        <button class="btn btn-plain" @click="logout">{{ t('nav.logout') }}</button>
      </div>
      <div class="boot__actions">
        <a href="/status" class="btn btn-plain btn-sm">{{ t('status.link') }}</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.boot {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding: 24px;
  background: var(--c-bg);
  text-align: center;
}
.boot__logo {
  animation: breathe 2.4s ease-in-out infinite;
}
.boot__spinner {
  width: 22px;
  height: 22px;
}
.boot__text {
  margin: 0;
  max-width: 300px;
  color: var(--c-muted);
  font-size: 0.9375rem;
}
.boot__slow {
  max-width: 320px;
}
.boot__slow p {
  margin: 0 0 14px;
  font-size: 0.875rem;
  color: var(--c-muted);
}
.boot__actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}
@keyframes breathe {
  50% {
    transform: scale(0.94);
    opacity: 0.85;
  }
}
</style>
