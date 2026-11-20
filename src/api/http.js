import axios from 'axios';
import { i18n, t } from '@/i18n/index.js';
import { requestFinished, requestStarted } from '@/services/serverStatus.js';

// Tolera errores típicos al configurar VITE_API_URL: espacios, barra final o "/api" al final
export const API_URL = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

const TOKEN_KEY = 'gentree.token';
export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

export const http = axios.create({ baseURL: `${API_URL}/api` });

http.interceptors.request.use((cfg) => {
  const token = tokenStorage.get();
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  cfg.headers['Accept-Language'] = i18n.global.locale.value;
  requestStarted();
  return cfg;
});

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};
/** Sesión caducada detectada fuera de una petición normal (p. ej. al validar en segundo plano). */
export const triggerUnauthorized = () => onUnauthorized();

http.interceptors.response.use(
  (res) => {
    requestFinished();
    return res;
  },
  (err) => {
    requestFinished();
    if (err.response?.status === 401 && tokenStorage.get() && !err.config?.url?.startsWith('/auth/')) {
      onUnauthorized();
    }
    return Promise.reject(err);
  },
);

/** Mensaje de error legible a partir de un error de axios. */
export function errorMessage(err, fallback) {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.code === 'ERR_NETWORK') return t('common.networkError');
  return fallback || t('common.error');
}

/** Convierte una URL de foto del backend (/uploads/...) en absoluta. */
export function assetUrl(url) {
  if (!url) return null;
  return url.startsWith('/') ? `${API_URL}${url}` : url;
}
