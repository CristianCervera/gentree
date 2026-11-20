import { reactive } from 'vue';

/**
 * Diálogo de confirmación propio (sustituye a window.confirm, que en iOS/PWA rompe la experiencia).
 * Uso: if (await confirmDialog({ title, message, confirmLabel, destructive: true })) { ... }
 */
export const confirmState = reactive({ open: false, title: '', message: '', confirmLabel: '', cancelLabel: '', destructive: false });
let resolver = null;

export function confirmDialog({ title, message = '', confirmLabel, cancelLabel, destructive = false }) {
  resolver?.(false);
  Object.assign(confirmState, { open: true, title, message, confirmLabel, cancelLabel, destructive });
  return new Promise((resolve) => {
    resolver = resolve;
  });
}

export function settleConfirm(value) {
  confirmState.open = false;
  resolver?.(value);
  resolver = null;
}
