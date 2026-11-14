import { ref } from 'vue';

/**
 * Detecta peticiones lentas. En el plan gratuito de Render el backend se duerme
 * y tarda alrededor de un minuto en despertar: mostramos un aviso mientras tanto.
 */
export const serverWaking = ref(false);

const SLOW_MS = 4000;
let pending = 0;
let timer = null;

export function requestStarted() {
  pending += 1;
  if (!timer) timer = setTimeout(() => (serverWaking.value = pending > 0), SLOW_MS);
}

export function requestFinished() {
  pending = Math.max(0, pending - 1);
  if (pending === 0) {
    clearTimeout(timer);
    timer = null;
    serverWaking.value = false;
  }
}
