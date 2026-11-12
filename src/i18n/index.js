import { createI18n } from 'vue-i18n';
import es from './es.js';
import en from './en.js';

export const SUPPORTED_LOCALES = ['es', 'en'];

/** Idioma inicial: el guardado en este dispositivo o, si no hay, el del navegador. */
export function detectLocale() {
  try {
    const saved = localStorage.getItem('gentree.locale');
    if (SUPPORTED_LOCALES.includes(saved)) return saved;
  } catch {
    /* almacenamiento no disponible */
  }
  const nav = (navigator.language || 'es').slice(0, 2);
  return SUPPORTED_LOCALES.includes(nav) ? nav : 'es';
}

export const i18n = createI18n({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: 'es',
  messages: { es, en },
  missingWarn: false,
  fallbackWarn: false,
});

export const t = (...args) => i18n.global.t(...args);
