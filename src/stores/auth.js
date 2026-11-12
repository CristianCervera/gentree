import { defineStore } from 'pinia';
import { authApi } from '@/api/index.js';
import { tokenStorage } from '@/api/http.js';
import { connectSocket, disconnectSocket } from '@/services/socket.js';
import { usePreferencesStore } from './preferences.js';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    token: tokenStorage.get(),
    ready: false,
    googleClientId: undefined, // undefined = sin cargar, null = desactivado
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
    async loadConfig() {
      if (this.googleClientId !== undefined) return;
      try {
        const cfg = await authApi.config();
        this.googleClientId = cfg.googleClientId || null;
      } catch {
        this.googleClientId = null;
      }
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
