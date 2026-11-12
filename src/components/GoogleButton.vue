<script setup>
import { onMounted, ref } from 'vue';
import { useAuthStore } from '@/stores/auth.js';

const emit = defineEmits(['credential', 'error']);
const auth = useAuthStore();
const el = ref(null);
const available = ref(false);

let scriptPromise = null;
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('No se pudo cargar Google'));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

onMounted(async () => {
  await auth.loadConfig();
  if (!auth.googleClientId) return;
  available.value = true;
  try {
    await loadGsi();
    window.google.accounts.id.initialize({
      client_id: auth.googleClientId,
      callback: (res) => emit('credential', res.credential),
    });
    window.google.accounts.id.renderButton(el.value, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      locale: 'es',
      width: el.value.clientWidth || 320,
    });
  } catch (e) {
    emit('error', e.message);
  }
});
</script>

<template>
  <div v-if="available" class="google">
    <div class="divider"><span>o</span></div>
    <div ref="el" class="google__btn" />
  </div>
</template>

<style scoped>
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--c-muted);
  font-size: 0.85rem;
  margin: 18px 0;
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
