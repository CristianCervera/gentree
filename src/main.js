import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router/index.js';
import { setUnauthorizedHandler } from './api/http.js';
import { useAuthStore } from './stores/auth.js';
import { usePreferencesStore } from './stores/preferences.js';
import { i18n } from './i18n/index.js';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/minimap/dist/style.css';
import './styles/main.css';

const app = createApp(App);
app.use(createPinia());
app.use(i18n);
usePreferencesStore().init();
app.use(router);

setUnauthorizedHandler(() => {
  useAuthStore().clear();
  router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
});

/*
 * Tras un despliegue nuevo, una pestaña abierta (o una página guardada por el navegador) puede
 * pedir archivos de la versión anterior que ya no existen. En ese caso recargamos una sola vez
 * para obtener la versión nueva en vez de quedarnos en blanco.
 */
const RELOAD_KEY = 'gentree.reloadedAt';
function reloadForNewVersion(path) {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 15000) return false; // evita bucles si el problema es otro
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  if (path) location.assign(path);
  else location.reload();
  return true;
}
// Ruta a la que se estaba navegando, para volver a ella tras recargar
let pendingPath = null;
router.beforeEach((to) => {
  pendingPath = to.fullPath;
});
router.afterEach(() => {
  pendingPath = null;
});
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewVersion(pendingPath)) event.preventDefault();
});
router.onError((error, to) => {
  if (/dynamically imported module|Importing a module script failed|module script|MIME type|Loading chunk/i.test(error?.message || '')) {
    reloadForNewVersion(to?.fullPath);
  }
});

app.mount('#app');
window.__gentreeBooted = true;
