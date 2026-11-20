import { defineStore } from 'pinia';
import { i18n, detectLocale, SUPPORTED_LOCALES } from '@/i18n/index.js';
import { authApi } from '@/api/index.js';

export const THEMES = ['light', 'dark', 'system'];
const THEME_KEY = 'gentree.theme';
const LOCALE_KEY = 'gentree.locale';
const THEME_COLORS = { light: '#f5f5f7', dark: '#000000' };

const storage = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* modo privado */
    }
  },
};

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

/**
 * Preferencias de interfaz (idioma y tema).
 * Se guardan en el dispositivo (para las pantallas sin sesión) y en la cuenta del usuario.
 */
export const usePreferencesStore = defineStore('preferences', {
  state: () => ({
    locale: detectLocale(),
    theme: THEMES.includes(storage.get(THEME_KEY)) ? storage.get(THEME_KEY) : 'system',
    systemDark: media?.matches ?? false,
  }),
  getters: {
    resolvedTheme: (s) => (s.theme === 'system' ? (s.systemDark ? 'dark' : 'light') : s.theme),
  },
  actions: {
    /** Aplica las preferencias al documento. Se llama al arrancar y tras cada cambio. */
    apply() {
      i18n.global.locale.value = this.locale;
      const root = document.documentElement;
      root.lang = this.locale;
      root.dataset.theme = this.resolvedTheme;
      // El tema elegido manda sobre el del sistema: quitamos el media de las etiquetas theme-color
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
        m.removeAttribute('media');
        m.setAttribute('content', THEME_COLORS[this.resolvedTheme]);
      });
      storage.set(THEME_KEY, this.theme);
      storage.set(LOCALE_KEY, this.locale);
    },
    init() {
      media?.addEventListener('change', (e) => {
        this.systemDark = e.matches;
        this.apply();
      });
      this.apply();
    },
    /** Aplica las preferencias guardadas en la cuenta (al iniciar sesión). */
    fromUser(user) {
      const p = user?.preferences;
      if (!p) return;
      if (SUPPORTED_LOCALES.includes(p.locale)) this.locale = p.locale;
      if (THEMES.includes(p.theme)) this.theme = p.theme;
      this.apply();
    },
    /** Cambia una o varias preferencias y, si hay sesión, las guarda en la cuenta. */
    async update(patch, { persist = true } = {}) {
      if (patch.locale && SUPPORTED_LOCALES.includes(patch.locale)) this.locale = patch.locale;
      if (patch.theme && THEMES.includes(patch.theme)) this.theme = patch.theme;
      this.apply();
      if (!persist) return null;
      const { user } = await authApi.updateMe({ locale: this.locale, theme: this.theme });
      return user;
    },
    toJSON() {
      return { locale: this.locale, theme: this.theme };
    },
  },
});
