<script setup>
import { computed, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppSidebar from '@/components/AppSidebar.vue';
import TabBar from '@/components/TabBar.vue';
import ToastStack from '@/components/ToastStack.vue';
import ConfirmHost from '@/components/ConfirmHost.vue';
import BootSplash from '@/components/BootSplash.vue';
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
const showChrome = computed(() => auth.isAuthenticated && !route.meta.public);
// En móvil la barra de pestañas se oculta dentro de un chat y del editor, para ganar espacio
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
      toast.show(`${payload.sender.displayName}: ${payload.message.body.slice(0, 80)}`, {
        icon: 'chat',
        action: { label: t('common.view'), run: () => router.push(`/messages/${payload.sender.id}`) },
      });
    }
  }),
  onSocket('message:read', ({ readerId }) => messages.markReadByOther(readerId)),
  onSocket('account:disabled', () => {
    auth.logout();
    toast.error(t('admin.accountDisabled'), { timeout: 10000 });
    router.push({ name: 'login' });
  }),
  onSocket('typing', ({ from }) => {
    messages.typingFrom = from;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => (messages.typingFrom = null), 3000);
  }),
  onSocket('tree:joined', ({ treeId, treeName, user }) => {
    toast.success(t('share.joined', { name: user.displayName, tree: treeName }), {
      icon: 'tree',
      timeout: 8000,
      action: { label: t('common.open'), run: () => router.push(`/trees/${treeId}`) },
    });
  }),
  onSocket('tree:shared', ({ treeId, name, by }) => {
    toast.success(t('messages.sharedWithYou', { name: by.displayName, tree: name }), {
      icon: 'tree',
      timeout: 8000,
      action: { label: t('common.open'), run: () => router.push(`/trees/${treeId}`) },
    });
  }),
];
onBeforeUnmount(() => offs.forEach((off) => off()));
</script>

<template>
  <div
    class="app"
    :class="{ 'app--chrome': showChrome, 'app--tabbar': showTabbar, 'app--fullscreen': route.meta.fullscreen }"
  >
    <AppSidebar v-if="showChrome" class="app__sidebar" />
    <main class="app__main">
      <RouterView />
    </main>
    <TabBar v-if="showTabbar" class="app__tabbar" />
    <ToastStack />
    <ConfirmHost />
    <Transition name="boot">
      <BootSplash v-if="!auth.ready" />
    </Transition>
    <Transition name="waking">
      <div v-if="serverWaking && auth.ready" class="waking material" role="status">
        <span class="spinner" aria-hidden="true" />
        {{ t('common.waking') }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app {
  height: 100dvh;
  display: grid;
  grid-template-columns: 1fr;
  grid-template-rows: minmax(0, 1fr);
}
.app__main {
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
}
.app--fullscreen .app__main {
  overflow: hidden;
}
.app:not(.app--tabbar) {
  --tabbar-h: 0px;
}
.app__tabbar {
  display: none;
}

@media (min-width: 768px) {
  .app--chrome {
    grid-template-columns: var(--sidebar-w) minmax(0, 1fr);
  }
}
@media (max-width: 767px) {
  .app__sidebar {
    display: none;
  }
  .app__tabbar {
    display: flex;
  }
  .app--fullscreen.app--tabbar .app__main {
    padding-bottom: var(--tabbar-h);
  }
}

.waking {
  position: fixed;
  top: calc(12px + var(--safe-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 1100;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: calc(100vw - 24px);
  padding: 10px 18px;
  border-radius: 999px;
  border: 1px solid var(--c-border);
  box-shadow: var(--shadow-lg);
  font-size: 0.875rem;
  font-weight: 500;
}
.waking .spinner {
  width: 16px;
  height: 16px;
  border-top-color: var(--c-primary);
}
.boot-leave-active {
  transition: opacity 0.3s;
}
.boot-leave-to {
  opacity: 0;
}
.waking-enter-active,
.waking-leave-active {
  transition: opacity 0.25s, transform 0.3s var(--ease);
}
.waking-enter-from,
.waking-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}
</style>
