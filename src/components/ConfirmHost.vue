<script setup>
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { confirmState, settleConfirm } from '@/services/confirm.js';

/** Alerta de confirmación al estilo de las alertas del sistema: título, mensaje y dos acciones. */
const { t } = useI18n();
const cancelBtn = ref(null);

watch(
  () => confirmState.open,
  async (open) => {
    if (open) {
      await nextTick();
      cancelBtn.value?.focus(); // la opción segura recibe el foco
    }
  },
);

function onKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    settleConfirm(false);
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="alert">
      <div v-if="confirmState.open" class="alert-backdrop" @keydown="onKey" @mousedown.self="settleConfirm(false)">
        <div class="alert" role="alertdialog" aria-modal="true" :aria-label="confirmState.title">
          <div class="alert__text">
            <h2 class="alert__title">{{ confirmState.title }}</h2>
            <p v-if="confirmState.message" class="alert__message">{{ confirmState.message }}</p>
          </div>
          <div class="alert__actions">
            <button ref="cancelBtn" class="alert__btn" @click="settleConfirm(false)">
              {{ confirmState.cancelLabel || t('common.cancel') }}
            </button>
            <button
              class="alert__btn alert__btn--confirm"
              :class="{ 'alert__btn--danger': confirmState.destructive }"
              @click="settleConfirm(true)"
            >
              {{ confirmState.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.alert-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--c-overlay);
}
.alert {
  width: min(300px, 100%);
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: var(--c-material-strong);
  -webkit-backdrop-filter: var(--blur);
  backdrop-filter: var(--blur);
  box-shadow: var(--shadow-lg);
  text-align: center;
}
.alert__text {
  padding: 20px 18px 16px;
}
.alert__title {
  font-size: 1.0625rem;
  font-weight: 600;
  margin: 0 0 4px;
}
.alert__message {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--c-text);
  line-height: 1.4;
}
.alert__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 1px solid var(--c-border);
}
.alert__btn {
  min-height: 46px;
  border: none;
  background: transparent;
  color: var(--c-primary);
  font: inherit;
  font-size: 1.0625rem;
  cursor: pointer;
}
.alert__btn:hover {
  background: var(--c-fill);
}
.alert__btn + .alert__btn {
  border-left: 1px solid var(--c-border);
}
.alert__btn--confirm {
  font-weight: 600;
}
.alert__btn--danger {
  color: var(--c-danger);
}
.alert-enter-active,
.alert-enter-active .alert {
  transition: opacity 0.2s, transform 0.28s var(--ease);
}
.alert-leave-active {
  transition: opacity 0.15s;
}
.alert-enter-from,
.alert-leave-to {
  opacity: 0;
}
.alert-enter-from .alert {
  transform: scale(1.1);
}
</style>
