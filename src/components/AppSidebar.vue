<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { useMessagesStore } from '@/stores/messages.js';
import AppLogo from './AppLogo.vue';
import AppIcon from './AppIcon.vue';
import UserAvatar from './UserAvatar.vue';
import PrefsSwitcher from './PrefsSwitcher.vue';

/** Barra lateral de escritorio (≥768 px): panel de cristal flotante, al estilo de iPadOS/macOS 27. */
const { t } = useI18n();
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
  <aside class="sidebar material">
    <RouterLink to="/trees" class="sidebar__brand" :aria-label="t('app.name')">
      <AppLogo :size="30" wordmark />
    </RouterLink>

    <nav class="sidebar__nav" :aria-label="t('nav.main')">
      <RouterLink to="/trees" class="nav-item">
        <AppIcon name="tree" :size="20" />
        <span>{{ t('nav.trees') }}</span>
      </RouterLink>
      <RouterLink to="/messages" class="nav-item">
        <AppIcon name="chat" :size="20" />
        <span>{{ t('nav.messages') }}</span>
        <span v-if="messages.unreadCount" class="count-badge nav-item__badge">
          {{ messages.unreadCount > 99 ? '99+' : messages.unreadCount }}
        </span>
      </RouterLink>
      <RouterLink v-if="auth.isAdmin" to="/admin" class="nav-item">
        <AppIcon name="shield" :size="20" />
        <span>{{ t('nav.admin') }}</span>
      </RouterLink>
      <RouterLink to="/profile" class="nav-item">
        <AppIcon name="gear" :size="20" />
        <span>{{ t('nav.settings') }}</span>
      </RouterLink>
    </nav>

    <div class="sidebar__user" @keydown.esc="menuOpen = false">
      <Transition name="pop">
        <div v-if="menuOpen" class="user-menu card" role="menu">
          <PrefsSwitcher />
          <button class="row-item row-item--danger user-menu__logout" role="menuitem" @click="logout">
            <AppIcon name="logout" />
            {{ t('nav.logout') }}
          </button>
        </div>
      </Transition>
      <div v-if="menuOpen" class="user-menu__backdrop" @click="menuOpen = false" />
      <button class="user-btn" :aria-expanded="menuOpen" aria-haspopup="menu" @click="menuOpen = !menuOpen">
        <UserAvatar :name="auth.user.displayName" :src="auth.user.avatarUrl" :size="34" />
        <span class="user-btn__text">
          <strong>{{ auth.user.displayName }}</strong>
          <span>{{ '@' + auth.user.username }}</span>
        </span>
        <AppIcon name="ellipsis" class="user-btn__more" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
/* Panel de cristal flotante, separado de los bordes de la ventana */
.sidebar {
  position: relative;
  z-index: 20;
  display: flex;
  flex-direction: column;
  height: calc(100% - 24px);
  margin: 12px 0 12px 12px;
  padding: calc(18px + var(--safe-top)) 10px 10px;
  border-radius: 26px;
}
.sidebar__brand {
  display: flex;
  padding: 4px 10px 22px;
  text-decoration: none;
}
.sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 12px;
  color: var(--c-text);
  font-weight: 500;
  font-size: 0.9375rem;
  text-decoration: none;
  transition: background-color 0.15s;
}
.nav-item .icon {
  color: var(--c-primary);
}
.nav-item:hover {
  background: var(--c-fill);
  text-decoration: none;
}
.nav-item.router-link-active {
  background: var(--c-primary-soft);
  color: var(--c-primary);
  font-weight: 600;
}
.nav-item__badge {
  margin-left: auto;
}
.sidebar__user {
  position: relative;
}
.user-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: none;
  border-radius: 18px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.user-btn:hover,
.user-btn[aria-expanded='true'] {
  background: var(--c-fill);
}
.user-btn__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.user-btn__text strong,
.user-btn__text span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-btn__text strong {
  font-size: 0.875rem;
  font-weight: 600;
}
.user-btn__text span {
  font-size: 0.75rem;
  color: var(--c-muted);
}
.user-btn__more {
  color: var(--c-muted);
}
.user-menu__backdrop {
  position: fixed;
  inset: 0;
  z-index: 1;
}
.user-menu {
  position: absolute;
  left: 0;
  width: 300px;
  bottom: calc(100% + 8px);
  z-index: 2;
  padding: 14px;
  box-shadow: var(--shadow-lg);
}
.user-menu__logout {
  margin-top: 12px;
  border-radius: var(--radius-sm);
  min-height: 42px;
  padding: 0 10px;
}
.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.18s, transform 0.22s var(--ease);
  transform-origin: bottom center;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.97);
}
</style>
