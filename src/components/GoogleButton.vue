<script setup>
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { usePreferencesStore } from '@/stores/preferences.js';

const emit = defineEmits(['credential', 'error']);
const { t } = useI18n();
const auth = useAuthStore();
const prefs = usePreferencesStore();
const el = ref(null);
const available = ref(false);
const unreachable = ref(false);

let scriptPromise = null;
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error(t('auth.googleLoadFailed')));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

async function start() {
  unreachable.value = false;
  await auth.loadConfig();
  if (auth.configError) {
    unreachable.value = true;
    return;
  }
  if (!auth.googleClientId) return;
  available.value = true;
  try {
    await loadGsi();
    window.google.accounts.id.initialize({
      client_id: auth.googleClientId,
      callback: (res) => emit('credential', res.credential),
    });
    render();
  } catch (e) {
    emit('error', e.message);
  }
}
onMounted(start);

function render() {
  if (!el.value || !window.google?.accounts?.id) return;
  el.value.innerHTML = '';
  window.google.accounts.id.renderButton(el.value, {
    theme: prefs.resolvedTheme === 'dark' ? 'filled_black' : 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    locale: prefs.locale,
    width: Math.min(el.value.clientWidth || 320, 400),
  });
}

// Repinta el botón con el idioma y el tema actuales
watch(() => [prefs.locale, prefs.resolvedTheme], render);
</script>

<template>
  <p v-if="auth.configLoading && !available && !auth.googleClientId" class="connecting">
    <span class="spinner" aria-hidden="true" />{{ t('auth.connecting') }}
  </p>
  <div v-else-if="unreachable" class="unreachable" role="status">
    <span>
      {{ t('auth.serverUnreachable') }}
      <RouterLink to="/status" class="diag">{{ t('status.link') }}</RouterLink>
    </span>
    <button type="button" class="btn btn-sm btn-tinted btn-pill" @click="start">{{ t('auth.retry') }}</button>
  </div>
  <div v-if="available" class="google">
    <div class="divider"><span>{{ t('auth.or') }}</span></div>
    <div ref="el" class="google__btn" />
  </div>
</template>

<style scoped>
.diag {
  display: block;
  margin-top: 2px;
  font-weight: 600;
}
.connecting {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 22px 0 0;
  font-size: 0.8125rem;
  color: var(--c-muted);
}
.connecting .spinner {
  width: 14px;
  height: 14px;
}
.unreachable {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding: 10px 14px;
  border-radius: var(--radius);
  background: var(--c-accent-soft);
  color: var(--c-text);
  font-size: 0.8125rem;
  line-height: 1.4;
}
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--c-muted);
  font-size: 0.85rem;
  margin: 22px 0;
}
.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--c-border);
}
.google__btn {
  display: flex;
  justify-content: center;
  min-height: 44px;
}
</style>
