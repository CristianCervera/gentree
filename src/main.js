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
import '@vue-flow/controls/dist/style.css';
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

app.mount('#app');
