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
      <p v-if="loadingConvs" class="muted convs__empty">{{ t('common.loading') }}</p>
      <p v-else-if="!store.conversations.length" class="muted convs__empty">{{ t('messages.empty') }}</p>
      <ul v-else class="convs__list">
        <li v-for="c in store.conversations" :key="c.user.id">
          <RouterLink :to="`/messages/${c.user.id}`" class="conv" :class="{ 'conv--active': c.user.id === activeId }">
            <UserAvatar :name="c.user.displayName" :src="c.user.avatarUrl" :size="42" />
            <div class="conv__body">
              <div class="row">
                <strong class="conv__name">{{ c.user.displayName }}</strong>
                <span class="spacer" />
                <span class="conv__time muted">{{ shortDate(c.lastMessage.createdAt) }}</span>
              </div>
              <div class="row">
                <span class="conv__preview" :class="{ 'conv__preview--unread': c.unread }">
                  <template v-if="c.lastMessage.senderId === me">{{ t('messages.you') }}</template>{{ c.lastMessage.body }}
                </span>
                <span v-if="c.unread" class="conv__badge">{{ c.unread }}</span>
              </div>
            </div>
          </RouterLink>
        </li>
      </ul>
    </aside>

    <section class="chat">
      <div v-if="!activeId" class="chat__placeholder muted">
        <div class="chat__icon">💬</div>
        <p>{{ t('messages.choose') }}</p>
      </div>

      <template v-else>
        <header class="chat__head">
          <RouterLink to="/messages" class="icon-btn chat__back" :aria-label="t('common.back')">←</RouterLink>
          <template v-if="store.activeUser">
            <UserAvatar :name="store.activeUser.displayName" :src="store.activeUser.avatarUrl" :size="38" />
            <div class="chat__who">
              <strong>{{ store.activeUser.displayName }}</strong>
              <span class="muted">{{ store.typingFrom === activeId ? t('messages.typing') : '@' + store.activeUser.username }}</span>
            </div>
          </template>
        </header>

        <div ref="listEl" class="chat__list">
          <div v-if="store.hasMore" class="chat__more">
            <button class="btn btn-sm" @click="loadOlder">{{ t('messages.loadOlder') }}</button>
          </div>
          <p v-if="store.loading" class="muted chat__center">{{ t('common.loading') }}</p>
          <p v-else-if="!store.messages.length" class="muted chat__center">{{ t('messages.sayHi') }}</p>
          <template v-for="g in grouped" :key="g.day">
            <div class="chat__day"><span>{{ g.label }}</span></div>
            <div
              v-for="m in g.items"
              :key="m.id"
              class="bubble"
              :class="m.senderId === me ? 'bubble--mine' : 'bubble--theirs'"
            >
              <p class="bubble__text">{{ m.body }}</p>
              <span class="bubble__meta">
                {{ time(m.createdAt) }}
                <template v-if="m.id === lastMineId">· {{ m.readAt ? t('messages.read') : t('messages.sent') }}</template>
              </span>
            </div>
          </template>
          <div v-if="store.typingFrom === activeId" class="bubble bubble--theirs bubble--typing"><span>•</span><span>•</span><span>•</span></div>
        </div>

        <form class="chat__form" @submit.prevent="send">
          <textarea
            ref="inputEl"
            v-model="draft"
            class="input chat__input"
            rows="1"
            maxlength="4000"
            :placeholder="t('messages.placeholder')"
            @keydown="onKeydown"
            @input="onInput"
          />
          <button class="btn btn-primary" :disabled="!draft.trim() || sending">{{ t('messages.send') }}</button>
        </form>
      </template>
    </section>
  </div>
</template>

<style scoped>
.messages {
  height: 100%;
  display: grid;
  grid-template-columns: 340px 1fr;
}
.convs {
  background: var(--c-surface);
  border-right: 1px solid var(--c-border);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.convs__head {
  padding: 18px 16px 12px;
  border-bottom: 1px solid var(--c-border);
}
.convs__head h1 {
  font-size: 1.3rem;
}
.convs__empty {
  padding: 20px 16px;
  font-size: 0.9rem;
}
.convs__list {
  list-style: none;
  margin: 0;
  padding: 6px;
  overflow-y: auto;
}
.conv {
  display: flex;
  gap: 12px;
  padding: 10px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  color: inherit;
  align-items: center;
}
.conv:hover {
  background: var(--c-surface-2);
}
.conv--active {
  background: var(--c-primary-soft);
}
.conv__body {
  flex: 1;
  min-width: 0;
}
.conv__name {
  font-size: 0.95rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.conv__time {
  font-size: 0.75rem;
  flex-shrink: 0;
}
.conv__preview {
  flex: 1;
  font-size: 0.85rem;
  color: var(--c-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.conv__preview--unread {
  color: var(--c-text);
  font-weight: 600;
}
.conv__badge {
  background: var(--c-accent);
  color: var(--c-on-primary);
  font-size: 0.7rem;
  font-weight: 700;
  border-radius: 999px;
  padding: 1px 7px;
}
.chat {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}
.chat__placeholder {
  margin: auto;
  text-align: center;
  max-width: 300px;
}
.chat__icon {
  font-size: 2.6rem;
}
.chat__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-border);
  min-height: 60px;
}
.chat__back {
  display: none;
}
.chat__who {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  font-size: 0.92rem;
}
.chat__list {
  flex: 1;
  overflow-y: auto;
  padding: 16px clamp(12px, 4vw, 40px);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.chat__more,
.chat__center {
  text-align: center;
}
.chat__day {
  text-align: center;
  margin: 14px 0 8px;
}
.chat__day span {
  font-size: 0.75rem;
  color: var(--c-muted);
  background: var(--c-surface-2);
  padding: 3px 10px;
  border-radius: 999px;
}
.bubble {
  max-width: min(70%, 560px);
  padding: 8px 12px 6px;
  border-radius: 16px;
  box-shadow: 0 1px 1px rgba(0, 0, 0, 0.04);
}
.bubble--mine {
  align-self: flex-end;
  background: var(--c-primary);
  color: var(--c-on-primary);
  border-bottom-right-radius: 4px;
}
.bubble--theirs {
  align-self: flex-start;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-bottom-left-radius: 4px;
}
.bubble__text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.bubble__meta {
  display: block;
  text-align: right;
  font-size: 0.7rem;
  opacity: 0.7;
  margin-top: 2px;
}
.bubble--typing {
  display: flex;
  gap: 3px;
  padding: 10px 14px;
}
.bubble--typing span {
  animation: blink 1.2s infinite;
}
.bubble--typing span:nth-child(2) {
  animation-delay: 0.2s;
}
.bubble--typing span:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0.2;
  }
  40% {
    opacity: 1;
  }
}
.chat__form {
  display: flex;
  gap: 8px;
  padding: 12px 16px calc(12px + var(--safe-bottom));
  background: var(--c-surface);
  border-top: 1px solid var(--c-border);
  align-items: flex-end;
}
.chat__input {
  resize: none;
  max-height: 140px;
  field-sizing: content;
}
@media (max-width: 760px) {
  .messages {
    grid-template-columns: 1fr;
  }
  .messages--chat .convs,
  .messages:not(.messages--chat) .chat {
    display: none;
  }
  .chat__back {
    display: inline-grid;
  }
  .bubble {
    max-width: 85%;
  }
}
</style>
