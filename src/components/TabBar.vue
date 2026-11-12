<script setup>
import { useI18n } from 'vue-i18n';
import { useMessagesStore } from '@/stores/messages.js';

const { t } = useI18n();
const messages = useMessagesStore();
</script>

<template>
  <nav class="tabbar" :aria-label="t('nav.settings')">
    <RouterLink to="/trees" class="tab">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-6m0 0H6v-3m6 3h6v-3M6 12V9m12 3V9M4 5h4v4H4zm12 0h4v4h-4zm-6 0h4v4h-4z" /></svg>
      <span>{{ t('nav.trees') }}</span>
    </RouterLink>
    <RouterLink to="/messages" class="tab">
      <span class="tab__icon">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
        <span v-if="messages.unreadCount" class="tab__badge">{{ messages.unreadCount > 99 ? '99+' : messages.unreadCount }}</span>
      </span>
      <span>{{ t('nav.messages') }}</span>
    </RouterLink>
    <RouterLink to="/profile" class="tab">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
      <span>{{ t('nav.profile') }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  display: none;
}
@media (max-width: 640px) {
  .tabbar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    height: var(--tabbar-h);
    padding-bottom: var(--safe-bottom);
    display: flex;
    background: var(--c-surface);
    border-top: 1px solid var(--c-border);
  }
}
.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--c-muted);
  text-decoration: none;
}
.tab svg {
  width: 24px;
  height: 24px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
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
  right: -10px;
  background: var(--c-accent);
  color: var(--c-on-primary);
  border-radius: 999px;
  font-size: 0.62rem;
  font-weight: 700;
  padding: 0 5px;
  line-height: 16px;
}
</style>
