<script setup>
import { computed, onBeforeUnmount, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '@/components/AppHeader.vue';
import ToastStack from '@/components/ToastStack.vue';
import { useAuthStore } from '@/stores/auth.js';
import { useMessagesStore } from '@/stores/messages.js';
import { useToastStore } from '@/stores/toast.js';
import { onSocket } from '@/services/socket.js';

const auth = useAuthStore();
const messages = useMessagesStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

let typingTimer = null;
const showHeader = computed(() => auth.isAuthenticated);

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
        action: { label: 'Ver', run: () => router.push(`/messages/${payload.sender.id}`) },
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
    toast.success(`🌳 ${by.displayName} ha compartido contigo el árbol «${name}»`, {
      timeout: 8000,
      action: { label: 'Abrir', run: () => router.push(`/trees/${treeId}`) },
    });
  }),
];
onBeforeUnmount(() => offs.forEach((off) => off()));
</script>

<template>
  <div class="app" :class="{ 'app--fullscreen': route.meta.fullscreen }">
    <AppHeader v-if="showHeader" />
    <main class="app__main">
      <RouterView />
    </main>
    <ToastStack />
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
</style>
