<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth.js';
import { useMessagesStore } from '@/stores/messages.js';
import UserAvatar from './UserAvatar.vue';

const auth = useAuthStore();
const messages = useMessagesStore();
const router = useRouter();
const menuOpen = ref(false);

function logout() {
  menuOpen.value = false;
  auth.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <header class="header">
    <RouterLink to="/trees" class="brand">
      <img src="/favicon.svg" alt="" width="28" height="28" />
      <span>GenTree</span>
    </RouterLink>
    <nav class="nav">
      <RouterLink to="/trees" class="nav__link">Mis árboles</RouterLink>
      <RouterLink to="/messages" class="nav__link">
        Mensajes
        <span v-if="messages.unreadCount" class="nav__badge">{{ messages.unreadCount > 99 ? '99+' : messages.unreadCount }}</span>
      </RouterLink>
    </nav>
    <div class="user" @keydown.esc="menuOpen = false">
      <button class="user__btn" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
        <UserAvatar :name="auth.user.displayName" :src="auth.user.avatarUrl" :size="32" />
        <span class="user__name">{{ auth.user.displayName }}</span>
      </button>
      <div v-if="menuOpen" class="user__backdrop" @click="menuOpen = false" />
      <div v-if="menuOpen" class="user__menu card">
        <div class="user__info">
          <strong>{{ auth.user.displayName }}</strong>
          <span class="muted">@{{ auth.user.username }}</span>
        </div>
        <RouterLink to="/profile" class="user__item" @click="menuOpen = false">Mi perfil</RouterLink>
        <button class="user__item" @click="logout">Cerrar sesión</button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.header {
  height: var(--header-h);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 20px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-border);
  position: relative;
  z-index: 20;
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  font-size: 1.15rem;
  color: var(--c-primary);
  text-decoration: none;
}
.nav {
  display: flex;
  gap: 4px;
  flex: 1;
}
.nav__link {
  position: relative;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  color: var(--c-muted);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 6px;
}
.nav__link:hover {
  background: var(--c-surface-2);
  color: var(--c-text);
}
.nav__link.router-link-active {
  color: var(--c-primary);
  background: var(--c-primary-soft);
}
.nav__badge {
  background: var(--c-accent);
  color: #fff;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 1px 6px;
}
.user {
  position: relative;
}
.user__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: none;
  cursor: pointer;
  font: inherit;
  color: inherit;
  padding: 4px 8px 4px 4px;
  border-radius: 999px;
}
.user__btn:hover {
  background: var(--c-surface-2);
}
.user__backdrop {
  position: fixed;
  inset: 0;
}
.user__menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 200px;
  padding: 6px;
  display: flex;
  flex-direction: column;
}
.user__info {
  display: flex;
  flex-direction: column;
  padding: 8px 10px;
  border-bottom: 1px solid var(--c-border);
  margin-bottom: 4px;
  font-size: 0.9rem;
}
.user__item {
  text-align: left;
  padding: 8px 10px;
  border: none;
  background: none;
  border-radius: 6px;
  font: inherit;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}
.user__item:hover {
  background: var(--c-surface-2);
}
@media (max-width: 640px) {
  .header {
    gap: 10px;
    padding: 0 12px;
  }
  .brand span,
  .user__name {
    display: none;
  }
  .nav__link {
    padding: 8px;
    font-size: 0.9rem;
  }
}
</style>
