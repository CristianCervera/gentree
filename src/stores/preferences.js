import { defineStore } from 'pinia';
import { i18n, detectLocale, SUPPORTED_LOCALES } from '@/i18n/index.js';
import { authApi } from '@/api/index.js';
import { appearanceVars, normalizeAppearance } from '@/utils/appearance.js';

export const THEMES = ['light', 'dark', 'system'];
const THEME_KEY = 'gentree.theme';
const LOCALE_KEY = 'gentree.locale';
const APPEARANCE_KEY = 'gentree.appearance';
// Variables ya calculadas para claro y oscuro: index.html las aplica antes de pintar (sin parpadeo)
const APPEARANCE_CSS_KEY = 'gentree.appearanceCss';
const readJson = (k) => {
  try {
    return JSON.parse(storage.get(k) || 'null');
  } catch {
    return null;
  }
};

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
    appearance: normalizeAppearance(readJson(APPEARANCE_KEY)),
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
      // Apariencia personalizada: variables CSS del tema activo y patrón del fondo del árbol
      const vars = appearanceVars(this.appearance, this.resolvedTheme);
      for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
      root.dataset.canvas = this.appearance.canvas;
      // El tema elegido manda sobre el del sistema: quitamos el media de las etiquetas theme-color
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
        m.removeAttribute('media');
        m.setAttribute('content', vars['--c-bg']);
      });
      storage.set(THEME_KEY, this.theme);
      storage.set(LOCALE_KEY, this.locale);
      storage.set(APPEARANCE_KEY, JSON.stringify(this.appearance));
      storage.set(
        APPEARANCE_CSS_KEY,
        JSON.stringify({
          light: appearanceVars(this.appearance, 'light'),
          dark: appearanceVars(this.appearance, 'dark'),
          canvas: this.appearance.canvas,
        }),
      );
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
      this.appearance = normalizeAppearance(p.appearance);
      this.apply();
    },
    /** Cambia una o varias preferencias y, si hay sesión, las guarda en la cuenta. */
    async update(patch, { persist = true } = {}) {
      if (patch.locale && SUPPORTED_LOCALES.includes(patch.locale)) this.locale = patch.locale;
      if (patch.theme && THEMES.includes(patch.theme)) this.theme = patch.theme;
      // appearance: cambios parciales ({ accent: 'blue' }) o null para volver a la predeterminada
      if (patch.appearance !== undefined) {
        this.appearance = normalizeAppearance(patch.appearance === null ? null : { ...this.appearance, ...patch.appearance });
      }
      this.apply();
      if (!persist) return null;
      const body = { locale: this.locale, theme: this.theme };
      if (patch.appearance !== undefined) body.appearance = patch.appearance === null ? null : this.appearance;
      const { user } = await authApi.updateMe(body);
      return user;
    },
    toJSON() {
      return { locale: this.locale, theme: this.theme };
    },
  },
});
