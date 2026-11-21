import { defineStore } from 'pinia';
import { authApi } from '@/api/index.js';
import { API_URL, tokenStorage, triggerUnauthorized } from '@/api/http.js';
import { connectSocket, disconnectSocket } from '@/services/socket.js';
import { usePreferencesStore } from './preferences.js';

let configPromise = null;
let initPromise = null;
let configChecked = false;

// Último usuario conocido: permite pintar la app al instante aunque el servidor tarde en despertar
const USER_KEY = 'gentree.user';
const cachedUser = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  set(user) {
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* almacenamiento no disponible */
    }
  },
};
/**
 * Client ID de Google conocido sin preguntar al servidor: el de la variable VITE_GOOGLE_CLIENT_ID
 * (si se configura en Cloudflare) o el último recibido del backend. Así el botón de Google
 * aparece al instante aunque el servidor gratuito esté dormido.
 */
const GOOGLE_KEY = 'gentree.googleClientId';
const knownGoogleClientId = () => {
  const fromEnv = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (fromEnv) return fromEnv;
  try {
    return localStorage.getItem(GOOGLE_KEY) || undefined;
  } catch {
    return undefined;
  }
};
const rememberGoogleClientId = (id) => {
  try {
    if (id) localStorage.setItem(GOOGLE_KEY, id);
    else localStorage.removeItem(GOOGLE_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    token: tokenStorage.get(),
    ready: false,
    googleClientId: knownGoogleClientId(), // undefined = sin cargar, null = desactivado
    configError: false, // true si no se pudo contactar con el backend tras varios intentos
    configLoading: false,
    bootStatus: 'ok', // 'retrying' mientras el servidor no responde al arrancar
  }),
  getters: {
    isAuthenticated: (s) => Boolean(s.token && s.user),
    isAdmin: (s) => ['admin', 'superadmin'].includes(s.user?.role),
    isSuperadmin: (s) => s.user?.role === 'superadmin',
  },
  actions: {
    /**
     * Recupera la sesión guardada al arrancar la app.
     * - Con un usuario en caché la app se muestra al momento y la sesión se valida en segundo plano.
     * - Sin caché, se espera al servidor reintentando (la app muestra una pantalla de carga).
     * - La sesión solo se cierra si el servidor responde 401 (token caducado o inválido),
     *   nunca por un fallo de red o porque el servidor esté arrancando.
     */
    async init() {
      if (this.ready) return;
      if (initPromise) return initPromise;
      initPromise = (async () => {
        if (!this.token) return;
        const cached = cachedUser.get();
        if (cached) {
          this.user = cached;
          usePreferencesStore().fromUser(cached);
          connectSocket(this.token);
          this.refreshMe(); // sin await
          return;
        }
        await this.refreshMe({ retryForever: true });
      })().finally(() => {
        this.ready = true;
        initPromise = null;
      });
      return initPromise;
    },
    async refreshMe({ retryForever = false } = {}) {
      for (let attempt = 0; ; attempt++) {
        try {
          const { user } = await authApi.me();
          const first = !this.user;
          this.setUser(user);
          if (first) connectSocket(this.token);
          return;
        } catch (e) {
          if (e.response?.status === 401) {
            if (this.ready) triggerUnauthorized(); // ya se mostraba la app: volver al login
            else this.clear();
            return;
          }
          this.bootStatus = 'retrying';
          if (!retryForever && attempt >= 6) return;
          await sleep(Math.min(2000 * (attempt + 1), 10000));
          if (!this.token) return; // el usuario cerró sesión mientras tanto
        }
      }
    },
    setUser(user) {
      this.user = user;
      this.bootStatus = 'ok';
      cachedUser.set(user);
      usePreferencesStore().fromUser(user);
    },
    /**
     * Pide la configuración pública al backend. Si falla (servidor despertando o desplegando
     * una versión nueva), reintenta durante ~1 minuto antes de darse por vencido.
     */
    async loadConfig({ retries = 7 } = {}) {
      if (configChecked) return;
      // Si ya conocemos el Client ID, no hacemos esperar a nadie: se confirma en segundo plano
      if (this.googleClientId) {
        if (!configPromise) this.fetchConfig(retries);
        return;
      }
      return this.fetchConfig(retries);
    },
    fetchConfig(retries) {
      if (configPromise) return configPromise;
      this.configLoading = true;
      this.configError = false;
      configPromise = (async () => {
        for (let attempt = 0; attempt <= retries; attempt++) {
          try {
            const cfg = await authApi.config();
            if (!cfg || typeof cfg !== 'object') throw new Error('respuesta no válida');
            const id = cfg.googleClientId || null;
            // La variable de Cloudflare manda; si no la hay, se recuerda lo que diga el servidor
            if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
              this.googleClientId = id;
              rememberGoogleClientId(id);
            }
            configChecked = true;
            return;
          } catch (e) {
            if (attempt === retries) {
              // Con un Client ID ya conocido el botón sigue funcionando; solo avisamos si no hay ninguno
              if (!this.googleClientId) this.configError = true;
              console.error('[GenTree] No se pudo obtener /api/config del backend', API_URL || '(mismo origen)', e);
            } else {
              await new Promise((r) => setTimeout(r, Math.min(2000 * (attempt + 1), 12000)));
            }
          }
        }
      })().finally(() => {
        this.configLoading = false;
        configPromise = null;
      });
      return configPromise;
    },
    setSession({ token, user }) {
      this.token = token;
      this.user = user;
      tokenStorage.set(token);
      connectSocket(token);
      this.setUser(user);
    },
    async login(credentials) {
      this.setSession(await authApi.login(credentials));
    },
    async register(data) {
      // La cuenta nueva hereda el idioma y el tema elegidos antes de registrarse
      this.setSession(await authApi.register({ ...data, ...usePreferencesStore().toJSON() }));
    },
    async loginWithGoogle(credential) {
      this.setSession(await authApi.google(credential, usePreferencesStore().toJSON()));
    },
    async changePassword(body) {
      const { user } = await authApi.changePassword(body);
      this.setUser(user);
    },
    async updateProfile(data) {
      const { user } = await authApi.updateMe(data);
      this.setUser(user);
    },
    /** Cambia idioma/tema: se aplica al momento y se guarda en la cuenta si hay sesión. */
    async updatePreferences(patch) {
      const prefs = usePreferencesStore();
      const user = await prefs.update(patch, { persist: this.isAuthenticated });
      if (user) this.setUser(user);
    },
    clear() {
      this.token = null;
      this.user = null;
      tokenStorage.set(null);
      cachedUser.set(null);
      disconnectSocket();
    },
    logout() {
      this.clear();
      window.google?.accounts?.id?.disableAutoSelect?.();
    },
  },
});
