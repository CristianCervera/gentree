<script setup>
import { computed, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppHeader from '@/components/AppHeader.vue';
import TabBar from '@/components/TabBar.vue';
import ToastStack from '@/components/ToastStack.vue';
import { useAuthStore } from '@/stores/auth.js';
import { useMessagesStore } from '@/stores/messages.js';
import { useToastStore } from '@/stores/toast.js';
import { onSocket } from '@/services/socket.js';
import { serverWaking } from '@/services/serverStatus.js';

const { t } = useI18n();
const auth = useAuthStore();
const messages = useMessagesStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

let typingTimer = null;
const showChrome = computed(() => auth.isAuthenticated);
// En móvil la barra inferior se oculta dentro de una conversación o del editor, para ganar espacio
const showTabbar = computed(
  () => showChrome.value && !(route.name === 'messages' && route.params.userId) && route.name !== 'tree',
);

watch(
  () => auth.isAuthenticated,
  (loggedIn) => {
    if (loggedIn) messages.refreshUnread();
    else messages.$reset();
  },
  { immediate: true },
);

// Eventos globales en tiempo real
const offs = [
  onSocket('message:new', async (payload) => {
    await messages.receive(payload, auth.user?.id);
    const incoming = payload.message.senderId !== auth.user?.id;
    if (incoming && route.name !== 'messages') {
      toast.show(`💬 ${payload.sender.displayName}: ${payload.message.body.slice(0, 80)}`, {
        action: { label: t('common.view'), run: () => router.push(`/messages/${payload.sender.id}`) },
      });
    }
  }),
  onSocket('message:read', ({ readerId }) => messages.markReadByOther(readerId)),
  onSocket('typing', ({ from }) => {
    messages.typingFrom = from;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => (messages.typingFrom = null), 3000);
  }),
  onSocket('tree:shared', ({ treeId, name, by }) => {
    toast.success(`🌳 ${t('messages.sharedWithYou', { name: by.displayName, tree: name })}`, {
      timeout: 8000,
      action: { label: t('common.open'), run: () => router.push(`/trees/${treeId}`) },
    });
  }),
];
onBeforeUnmount(() => offs.forEach((off) => off()));
</script>

<template>
  <div class="app" :class="{ 'app--fullscreen': route.meta.fullscreen, 'app--tabbar': showTabbar }">
    <AppHeader v-if="showChrome" />
    <main class="app__main">
      <RouterView />
    </main>
    <TabBar v-if="showTabbar" />
    <ToastStack />
    <Transition name="waking">
      <div v-if="serverWaking" class="waking" role="status">
        <span class="waking__spinner" aria-hidden="true" />
        {{ t('common.waking') }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}
.app__main {
  flex: 1;
  min-height: 0;
}
.app--fullscreen {
  height: 100dvh;
  overflow: hidden;
}
.app:not(.app--tabbar) {
  --tabbar-h: 0px;
}
.waking {
  position: fixed;
  top: calc(12px + env(safe-area-inset-top, 0px));
  left: 50%;
  transform: translateX(-50%);
  z-index: 1100;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 24px);
  padding: 10px 16px;
  border-radius: 999px;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
  font-size: 0.88rem;
}
.waking__spinner {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid var(--c-primary-soft);
  border-top-color: var(--c-primary);
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.waking-enter-active,
.waking-leave-active {
  transition: opacity 0.2s;
}
.waking-enter-from,
.waking-leave-to {
  opacity: 0;
}
@media (max-width: 640px) {
  .app--fullscreen.app--tabbar .app__main {
    padding-bottom: var(--tabbar-h);
  }
}
</style>
