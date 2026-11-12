import { defineStore } from 'pinia';
import { messagesApi } from '@/api/index.js';

/** Estado de la mensajería: conversaciones, no leídos y la conversación abierta. */
export const useMessagesStore = defineStore('messages', {
  state: () => ({
    conversations: [],
    unreadCount: 0,
    activeUserId: null,
    activeUser: null,
    messages: [],
    hasMore: false,
    loading: false,
    typingFrom: null,
  }),
  actions: {
    async refreshUnread() {
      try {
        this.unreadCount = (await messagesApi.unreadCount()).count;
      } catch {
        /* sin conexión: se reintenta en el siguiente evento */
      }
    },
    async loadConversations() {
      const { conversations } = await messagesApi.conversations();
      this.conversations = conversations;
      this.unreadCount = conversations.reduce((n, c) => n + c.unread, 0);
    },
    async open(userId) {
      this.activeUserId = userId;
      this.messages = [];
      this.loading = true;
      try {
        const res = await messagesApi.history(userId);
        if (this.activeUserId !== userId) return;
        this.activeUser = res.user;
        this.messages = res.messages;
        this.hasMore = res.hasMore;
        await this.markRead(userId);
      } finally {
        this.loading = false;
      }
    },
    close() {
      this.activeUserId = null;
      this.activeUser = null;
      this.messages = [];
    },
    async loadOlder() {
      if (!this.activeUserId || !this.messages.length) return 0;
      const res = await messagesApi.history(this.activeUserId, { before: this.messages[0].createdAt });
      this.messages = [...res.messages, ...this.messages];
      this.hasMore = res.hasMore;
      return res.messages.length;
    },
    async send(body) {
      const { message } = await messagesApi.send(this.activeUserId, body);
      this.addMessage(message);
      this.upsertConversation(this.activeUser, message, 0);
      return message;
    },
    async markRead(userId) {
      const conv = this.conversations.find((c) => c.user.id === userId);
      await messagesApi.markRead(userId);
      if (conv) {
        this.unreadCount = Math.max(0, this.unreadCount - conv.unread);
        conv.unread = 0;
      } else {
        await this.refreshUnread();
      }
    },
    addMessage(message) {
      if (!this.messages.some((m) => m.id === message.id)) this.messages.push(message);
    },
    upsertConversation(user, message, unreadDelta) {
      const idx = this.conversations.findIndex((c) => c.user.id === user.id);
      const prev = idx >= 0 ? this.conversations.splice(idx, 1)[0] : { user, unread: 0 };
      this.conversations.unshift({ ...prev, user: prev.user || user, lastMessage: message, unread: prev.unread + unreadDelta });
    },
    /** Handler del evento de socket "message:new". */
    async receive({ message, sender }, myId) {
      const incoming = message.senderId !== myId;
      const otherId = incoming ? message.senderId : message.recipientId;
      const isOpen = this.activeUserId === otherId;
      const readNow = incoming && isOpen && document.visibilityState === 'visible';
      const delta = incoming && !readNow ? 1 : 0;

      if (isOpen) this.addMessage(message);
      if (incoming && this.typingFrom === otherId) this.typingFrom = null;

      const known = this.conversations.find((c) => c.user.id === otherId);
      const user = incoming ? sender : known?.user || (isOpen ? this.activeUser : null);
      if (user) {
        this.upsertConversation(user, message, delta);
        this.unreadCount += delta;
      } else {
        await this.loadConversations().catch(() => {});
      }
      if (readNow) await messagesApi.markRead(otherId).catch(() => {});
    },
    markReadByOther(readerId) {
      const now = new Date().toISOString();
      this.messages.forEach((m) => {
        if (m.recipientId === readerId && !m.readAt) m.readAt = now;
      });
    },
  },
});
