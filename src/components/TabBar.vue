<script setup>
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import { useMessagesStore } from '@/stores/messages.js';
import { useAuthStore } from '@/stores/auth.js';
import AppIcon from './AppIcon.vue';

/** Barra de pestañas inferior (móvil), con material translúcido como en iOS. */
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
        <AppIcon :name="tab.icon" :size="26" :stroke="1.7" />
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
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  height: var(--tabbar-h);
  padding-bottom: var(--safe-bottom);
  border-top: 1px solid var(--c-border);
}
.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--c-muted);
  text-decoration: none;
  -webkit-touch-callout: none;
}
.tab:hover {
  text-decoration: none;
}
.tab.router-link-active {
  color: var(--c-primary);
}
.tab__icon {
  position: relative;
  display: inline-flex;
}
.tab__badge {
  position: absolute;
  top: -4px;
  left: 16px;
  height: 18px;
  min-width: 18px;
  line-height: 18px;
  font-size: 0.6875rem;
}
.tab__label {
  font-size: 0.625rem;
  font-weight: 500;
  letter-spacing: 0.01em;
}
</style>
