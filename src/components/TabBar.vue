<script setup>
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import { useMessagesStore } from '@/stores/messages.js';
import { useAuthStore } from '@/stores/auth.js';
import AppIcon from './AppIcon.vue';

/** Barra de pestañas inferior (móvil): cápsula de cristal flotante, como en iOS 27. */
const { t } = useI18n();
const messages = useMessagesStore();
const auth = useAuthStore();
const TABS = computed(() => [
  { to: '/trees', icon: 'tree', label: 'nav.trees' },
  { to: '/messages', icon: 'chat', label: 'nav.messages', badge: true },
  ...(auth.isAdmin ? [{ to: '/admin', icon: 'shield', label: 'nav.admin' }] : []),
  { to: '/profile', icon: 'gear', label: 'nav.settings' },
]);
</script>

<template>
  <nav class="tabbar material" :aria-label="t('nav.main')">
    <RouterLink v-for="tab in TABS" :key="tab.to" :to="tab.to" class="tab">
      <span class="tab__icon">
        <AppIcon :name="tab.icon" :size="24" :stroke="1.8" />
        <span v-if="tab.badge && messages.unreadCount" class="count-badge tab__badge">
          {{ messages.unreadCount > 99 ? '99+' : messages.unreadCount }}
        </span>
      </span>
      <span class="tab__label">{{ t(tab.label) }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(10px + var(--safe-bottom));
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 2px;
  height: 62px;
  padding: 0 6px;
  border-radius: 999px;
}
.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  height: 50px;
  border-radius: 999px;
  color: var(--c-text);
  text-decoration: none;
  -webkit-touch-callout: none;
  transition: background-color 0.2s, color 0.2s;
}
.tab:hover {
  text-decoration: none;
}
.tab.router-link-active {
  color: var(--c-primary);
  background: var(--c-primary-soft);
}
.tab__icon {
  position: relative;
  display: inline-flex;
}
.tab__badge {
  position: absolute;
  top: -4px;
  left: 14px;
  height: 18px;
  min-width: 18px;
  line-height: 18px;
  font-size: 0.6875rem;
}
.tab__label {
  font-size: 0.625rem;
  font-weight: 600;
  letter-spacing: 0.01em;
}
</style>
