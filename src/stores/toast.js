import { defineStore } from 'pinia';

let nextId = 1;

export const useToastStore = defineStore('toast', {
  state: () => ({ items: [] }),
  actions: {
    show(message, { type = 'info', timeout = 4000, action = null, icon = null } = {}) {
      const id = nextId++;
      this.items.push({ id, message, type, action, icon });
      if (this.items.length > 3) this.items.splice(0, this.items.length - 3);
      if (timeout) setTimeout(() => this.dismiss(id), timeout);
      return id;
    },
    success(msg, opts) {
      return this.show(msg, { timeout: 2500, ...opts, type: 'success' });
    },
    error(msg, opts) {
      return this.show(msg, { timeout: 6000, ...opts, type: 'error' });
    },
    dismiss(id) {
      this.items = this.items.filter((t) => t.id !== id);
    },
  },
});
