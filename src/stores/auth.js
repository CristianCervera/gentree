import { defineStore } from 'pinia';
import { authApi } from '@/api/index.js';
import { API_URL, tokenStorage } from '@/api/http.js';
import { connectSocket, disconnectSocket } from '@/services/socket.js';
import { usePreferencesStore } from './preferences.js';

let configPromise = null;

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    token: tokenStorage.get(),
    ready: false,
    googleClientId: undefined, // undefined = sin cargar, null = desactivado
    configError: false, // true si no se pudo contactar con el backend tras varios intentos
    configLoading: false,
  }),
  getters: {
    isAuthenticated: (s) => Boolean(s.token && s.user),
  },
  actions: {
    /** Recupera la sesión guardada al arrancar la app. */
    async init() {
      if (this.ready) return;
      if (this.token) {
        try {
          const { user } = await authApi.me();
          this.user = user;
          usePreferencesStore().fromUser(user);
          connectSocket(this.token);
        } catch {
          this.clear();
        }
      }
      this.ready = true;
    },
    /**
     * Pide la configuración pública al backend. Si falla (servidor despertando o desplegando
     * una versión nueva), reintenta durante ~1 minuto antes de darse por vencido.
     */
    async loadConfig({ retries = 7 } = {}) {
      if (this.googleClientId !== undefined) return;
      if (configPromise) return configPromise;
      this.configLoading = true;
      this.configError = false;
      configPromise = (async () => {
        for (let attempt = 0; attempt <= retries; attempt++) {
          try {
            const cfg = await authApi.config();
            if (!cfg || typeof cfg !== 'object') throw new Error('respuesta no válida');
            this.googleClientId = cfg.googleClientId || null;
            return;
          } catch (e) {
            if (attempt === retries) {
              this.configError = true;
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
      usePreferencesStore().fromUser(user);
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
    async updateProfile(data) {
      const { user } = await authApi.updateMe(data);
      this.user = user;
    },
    /** Cambia idioma/tema: se aplica al momento y se guarda en la cuenta si hay sesión. */
    async updatePreferences(patch) {
      const prefs = usePreferencesStore();
      const user = await prefs.update(patch, { persist: this.isAuthenticated });
      if (user) this.user = user;
    },
    clear() {
      this.token = null;
      this.user = null;
      tokenStorage.set(null);
      disconnectSocket();
    },
    logout() {
      this.clear();
      window.google?.accounts?.id?.disableAutoSelect?.();
    },
  },
});
