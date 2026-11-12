import { defineStore } from 'pinia';
import { authApi } from '@/api/index.js';
import { tokenStorage } from '@/api/http.js';
import { connectSocket, disconnectSocket } from '@/services/socket.js';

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
    },
    async login(credentials) {
      this.setSession(await authApi.login(credentials));
    },
    async register(data) {
      this.setSession(await authApi.register(data));
    },
    async loginWithGoogle(credential) {
      this.setSession(await authApi.google(credential));
    },
    async updateProfile(data) {
      const { user } = await authApi.updateMe(data);
      this.user = user;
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
