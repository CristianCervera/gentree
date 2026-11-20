<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { useMessagesStore } from '@/stores/messages.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import { emitSocket } from '@/services/socket.js';
import UserAvatar from '@/components/UserAvatar.vue';
import UserSearch from '@/components/UserSearch.vue';
import AppIcon from '@/components/AppIcon.vue';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const store = useMessagesStore();
const toast = useToastStore();

const draft = ref('');
const sending = ref(false);
const listEl = ref(null);
const inputEl = ref(null);
const loadingConvs = ref(true);

const activeId = computed(() => route.params.userId || null);
const me = computed(() => auth.user.id);

/** Mensajes agrupados por día para pintar separadores. */
const grouped = computed(() => {
  const groups = [];
  for (const m of store.messages) {
    const day = new Date(m.createdAt).toDateString();
    if (!groups.length || groups.at(-1).day !== day) groups.push({ day, label: dayLabel(m.createdAt), items: [] });
    groups.at(-1).items.push(m);
  }
  return groups;
});

const lastMineId = computed(() => [...store.messages].reverse().find((m) => m.senderId === me.value)?.id);

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return t('messages.today');
  if (d.toDateString() === yesterday.toDateString()) return t('messages.yesterday');
  return d.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' });
}
const time = (iso) => new Date(iso).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' });
function shortDate(iso) {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? time(iso) : d.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' });
}

function isNearBottom() {
  const el = listEl.value;
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120;
}
async function scrollToBottom() {
  await nextTick();
  if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight;
}

async function openConversation(userId) {
  if (!userId) {
    store.close();
    return;
  }
  try {
    await store.open(userId);
    await scrollToBottom();
    inputEl.value?.focus();
  } catch (e) {
    toast.error(errorMessage(e, t('messages.openFailed')));
    router.replace('/messages');
  }
}

async function loadOlder() {
  const el = listEl.value;
  const prevHeight = el.scrollHeight;
  await store.loadOlder();
  await nextTick();
  el.scrollTop = el.scrollHeight - prevHeight;
}

async function send() {
  const body = draft.value.trim();
  if (!body || sending.value) return;
  sending.value = true;
  try {
    await store.send(body);
    draft.value = '';
    await scrollToBottom();
  } catch (e) {
    toast.error(errorMessage(e, t('messages.sendFailed')));
  } finally {
    sending.value = false;
    inputEl.value?.focus();
  }
}

function onKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
}

let lastTyping = 0;
function onInput() {
  const now = Date.now();
  if (now - lastTyping > 2000 && activeId.value) {
    lastTyping = now;
    emitSocket('typing', { to: activeId.value });
  }
}

function startWith(user) {
  router.push(`/messages/${user.id}`);
}

// Auto-scroll cuando llegan mensajes y el usuario está abajo
watch(
  () => store.messages.length,
  (n, old) => {
    if (n > old && isNearBottom()) scrollToBottom();
  },
);
watch(() => store.typingFrom, (v) => v && isNearBottom() && scrollToBottom());

// Si la pestaña vuelve a estar visible, marca como leído lo pendiente
function onVisible() {
  if (document.visibilityState === 'visible' && activeId.value) store.markRead(activeId.value).catch(() => {});
}

watch(activeId, openConversation);
onMounted(async () => {
  document.addEventListener('visibilitychange', onVisible);
  try {
    await store.loadConversations();
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    loadingConvs.value = false;
  }
  openConversation(activeId.value);
});
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisible);
  store.close();
});
</script>

<template>
  <div class="messages" :class="{ 'messages--chat': activeId }">
    <aside class="convs">
      <div class="convs__head">
        <h1>{{ t('messages.title') }}</h1>
        <UserSearch :placeholder="t('messages.writeTo', { at: '@' })" @select="startWith" />
      </div>
      <div v-if="loadingConvs" class="convs__loading"><span class="spinner" /></div>
      <div v-else-if="!store.conversations.length" class="convs__empty">
        <span class="convs__empty-icon"><AppIcon name="chat" :size="30" :stroke="1.6" /></span>
        <p>{{ t('messages.empty') }}</p>
      </div>
      <ul v-else class="convs__list">
        <li v-for="c in store.conversations" :key="c.user.id">
          <RouterLink
            :to="`/messages/${c.user.id}`"
            class="conv"
            :class="{ 'conv--active': c.user.id === activeId, 'conv--unread': c.unread }"
          >
            <span class="conv__dot" aria-hidden="true" />
            <UserAvatar :name="c.user.displayName" :src="c.user.avatarUrl" :size="46" />
            <span class="conv__body">
              <span class="conv__top">
                <strong class="conv__name">{{ c.user.displayName }}</strong>
                <span class="conv__time">{{ shortDate(c.lastMessage.createdAt) }}</span>
                <AppIcon name="chevronRight" :size="14" :stroke="2.4" class="conv__chev" />
              </span>
              <span class="conv__preview">
                <template v-if="c.lastMessage.senderId === me">{{ t('messages.you') }}</template>{{ c.lastMessage.body }}
              </span>
            </span>
            <span v-if="c.unread" class="sr-only">{{ t('messages.unread', c.unread) }}</span>
          </RouterLink>
        </li>
      </ul>
    </aside>

    <section class="chat">
      <div v-if="!activeId" class="chat__placeholder">
        <span class="chat__placeholder-icon"><AppIcon name="chat" :size="36" :stroke="1.5" /></span>
        <p>{{ t('messages.choose') }}</p>
      </div>

      <template v-else>
        <header class="chat__head material">
          <RouterLink to="/messages" class="chat__back" :aria-label="t('common.back')">
            <AppIcon name="chevronLeft" :size="26" :stroke="2.2" />
            <span v-if="store.unreadCount" class="count-badge chat__back-badge">{{ store.unreadCount }}</span>
          </RouterLink>
          <div v-if="store.activeUser" class="chat__who">
            <UserAvatar :name="store.activeUser.displayName" :src="store.activeUser.avatarUrl" :size="40" />
            <span class="chat__name">{{ store.activeUser.displayName }}</span>
            <span class="chat__status" :class="{ 'chat__status--typing': store.typingFrom === activeId }">
              {{ store.typingFrom === activeId ? t('messages.typing') : '@' + store.activeUser.username }}
            </span>
          </div>
        </header>

        <div ref="listEl" class="chat__list">
          <div v-if="store.hasMore" class="chat__more">
            <button class="btn btn-sm btn-plain" @click="loadOlder">{{ t('messages.loadOlder') }}</button>
          </div>
          <div v-if="store.loading" class="chat__center"><span class="spinner" /></div>
          <p v-else-if="!store.messages.length" class="chat__center muted">{{ t('messages.sayHi') }}</p>
          <template v-for="g in grouped" :key="g.day">
            <div class="chat__day">{{ g.label }}</div>
            <div
              v-for="(m, i) in g.items"
              :key="m.id"
              class="bubble"
              :class="[
                m.senderId === me ? 'bubble--mine' : 'bubble--theirs',
                { 'bubble--tail': !g.items[i + 1] || g.items[i + 1].senderId !== m.senderId },
              ]"
              :title="time(m.createdAt)"
            >
              <p class="bubble__text">{{ m.body }}</p>
              <span class="bubble__time">{{ time(m.createdAt) }}</span>
            </div>
          </template>
          <p v-if="lastMineId && store.messages.at(-1)?.id === lastMineId" class="chat__receipt">
            {{ store.messages.at(-1).readAt ? t('messages.read') : t('messages.sent') }}
          </p>
          <div v-if="store.typingFrom === activeId" class="bubble bubble--theirs bubble--tail bubble--typing" aria-hidden="true">
            <span /><span /><span />
          </div>
        </div>

        <form class="composer material" @submit.prevent="send">
          <div class="composer__field">
            <textarea
              ref="inputEl"
              v-model="draft"
              class="composer__input"
              rows="1"
              maxlength="4000"
              :placeholder="t('messages.placeholder')"
              :aria-label="t('messages.placeholder')"
              enterkeyhint="send"
              @keydown="onKeydown"
              @input="onInput"
            />
            <button class="composer__send" :disabled="!draft.trim() || sending" :aria-label="t('messages.send')" :title="t('messages.send')">
              <AppIcon name="send" :size="18" :stroke="2.6" />
            </button>
          </div>
        </form>
      </template>
    </section>
  </div>
</template>

<style scoped>
.messages {
  height: 100%;
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
}

/* Lista de conversaciones */
.convs {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--c-border);
  background: var(--c-surface);
}
:root[data-theme='dark'] .convs {
  background: var(--c-bg);
}
.convs__head {
  padding: calc(28px + var(--safe-top)) 16px 12px;
}
.convs__head h1 {
  margin-bottom: 12px;
}
.convs__loading {
  display: grid;
  place-items: center;
  padding: 32px;
}
.convs__empty {
  padding: 40px 28px;
  text-align: center;
  color: var(--c-muted);
  font-size: 0.9375rem;
}
.convs__empty-icon,
.chat__placeholder-icon {
  display: inline-grid;
  place-items: center;
  width: 68px;
  height: 68px;
  margin-bottom: 12px;
  border-radius: 50%;
  background: var(--c-fill);
  color: var(--c-muted);
}
.convs__list {
  margin: 0;
  padding: 0 0 calc(12px + var(--tabbar-h));
  list-style: none;
  overflow-y: auto;
}
.conv {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px 10px 6px;
  color: inherit;
  text-decoration: none;
}
.conv:hover {
  background: var(--c-fill);
  text-decoration: none;
}
.conv--active,
.conv--active:hover {
  background: color-mix(in srgb, var(--c-primary) 16%, transparent);
}
.conv__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.conv--unread .conv__dot {
  background: var(--c-primary);
}
.conv__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 2px 0 12px;
  border-bottom: 1px solid var(--c-border);
}
li:last-child .conv__body,
.conv--active .conv__body {
  border-bottom-color: transparent;
}
.conv__top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.conv__name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conv__time {
  font-size: 0.875rem;
  color: var(--c-muted);
  flex-shrink: 0;
}
.conv__chev {
  color: var(--c-label-3);
}
.conv__preview {
  font-size: 0.9375rem;
  line-height: 1.3;
  color: var(--c-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Conversación */
.chat {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  background: var(--c-surface);
}
:root[data-theme='dark'] .chat {
  background: var(--c-bg);
}
.chat__placeholder {
  margin: auto;
  max-width: 300px;
  padding: 24px;
  text-align: center;
  color: var(--c-muted);
}
.chat__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 64px;
  padding: calc(8px + var(--safe-top)) 56px 8px;
  border-bottom: 1px solid var(--c-border);
}
.chat__back {
  position: absolute;
  left: 4px;
  bottom: 12px;
  display: none;
  align-items: center;
  min-height: 44px;
  padding: 0 6px;
  color: var(--c-primary);
  text-decoration: none;
}
.chat__back-badge {
  margin-left: -2px;
  background: var(--c-fill-2);
  color: var(--c-primary);
}
.chat__who {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}
.chat__name {
  font-size: 0.8125rem;
  font-weight: 600;
  max-width: 60vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chat__status {
  font-size: 0.6875rem;
  color: var(--c-muted);
}
.chat__status--typing {
  color: var(--c-primary);
}
.chat__list {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px clamp(12px, 4vw, 48px) 16px;
}
.chat__more,
.chat__center {
  display: grid;
  place-items: center;
  padding: 8px;
  text-align: center;
}
.chat__day {
  align-self: center;
  margin: 14px 0 8px;
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--c-muted);
  text-transform: capitalize;
}
.bubble {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  max-width: min(72%, 560px);
  padding: 7px 12px;
  border-radius: 18px;
  font-size: 1rem;
  line-height: 1.35;
}
.bubble--tail {
  margin-bottom: 6px;
}
.bubble--mine {
  align-self: flex-end;
  background: var(--c-primary);
  color: var(--c-on-primary);
}
.bubble--mine.bubble--tail {
  border-bottom-right-radius: 5px;
}
.bubble--theirs {
  align-self: flex-start;
  background: #e9e9eb;
  color: var(--c-text);
}
:root[data-theme='dark'] .bubble--theirs {
  background: #262628;
}
.bubble--theirs.bubble--tail {
  border-bottom-left-radius: 5px;
}
.bubble__text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.bubble__time {
  font-size: 0.6875rem;
  opacity: 0.6;
  flex-shrink: 0;
  transform: translateY(2px);
}
.chat__receipt {
  align-self: flex-end;
  margin: -2px 4px 4px;
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--c-muted);
}
.bubble--typing {
  gap: 4px;
  padding: 12px 14px;
}
.bubble--typing span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c-label-3);
  animation: typing 1.2s infinite;
}
.bubble--typing span:nth-child(2) {
  animation-delay: 0.15s;
}
.bubble--typing span:nth-child(3) {
  animation-delay: 0.3s;
}
@keyframes typing {
  0%,
  60%,
  100% {
    opacity: 0.35;
    transform: translateY(0);
  }
  30% {
    opacity: 1;
    transform: translateY(-3px);
  }
}

/* Barra de escritura */
.composer {
  padding: 8px 12px calc(8px + var(--safe-bottom));
  border-top: 1px solid var(--c-border);
}
.composer__field {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  padding: 4px 4px 4px 14px;
  border-radius: 22px;
  border: 1px solid var(--c-border-strong);
  background: var(--c-surface);
}
:root[data-theme='dark'] .composer__field {
  background: #1c1c1e;
}
.composer__input {
  flex: 1;
  min-height: 32px;
  max-height: 140px;
  padding: 6px 0;
  border: none;
  background: transparent;
  color: var(--c-text);
  font: inherit;
  font-size: 1rem;
  line-height: 1.35;
  resize: none;
  field-sizing: content;
}
.composer__input:focus {
  outline: none;
}
.composer__field:focus-within {
  border-color: var(--c-primary);
}
.composer__send {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: none;
  border-radius: 50%;
  background: var(--c-primary);
  color: var(--c-on-primary);
  cursor: pointer;
  transition: transform 0.15s var(--ease), opacity 0.2s;
}
.composer__send:disabled {
  background: var(--c-fill-2);
  color: var(--c-surface);
  cursor: default;
}
.composer__send:active:not(:disabled) {
  transform: scale(0.9);
}

@media (max-width: 767px) {
  .messages {
    grid-template-columns: 1fr;
  }
  .messages--chat .convs,
  .messages:not(.messages--chat) .chat {
    display: none;
  }
  .convs {
    border-right: none;
    background: var(--c-bg);
  }
  .convs__head {
    padding-top: calc(16px + var(--safe-top));
  }
  .conv--active,
  .conv--active:hover {
    background: transparent;
    color: inherit;
  }
  .chat__back {
    display: inline-flex;
  }
  .bubble {
    max-width: 82%;
    font-size: 1.0625rem;
  }
  .composer__input {
    font-size: 17px;
  }
}
</style>
