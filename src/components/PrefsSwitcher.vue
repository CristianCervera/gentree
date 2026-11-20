<script setup>
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { usePreferencesStore } from '@/stores/preferences.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import AppIcon from './AppIcon.vue';

/** Selector de idioma y apariencia. `compact` muestra solo iconos/siglas (pantallas de acceso). */
defineProps({ compact: Boolean });

const { t } = useI18n();
const auth = useAuthStore();
const prefs = usePreferencesStore();
const toast = useToastStore();

const LANGS = [
  { value: 'es', label: 'Español', short: 'ES' },
  { value: 'en', label: 'English', short: 'EN' },
];
const THEMES = [
  { value: 'light', icon: 'sun' },
  { value: 'dark', icon: 'moon' },
  { value: 'system', icon: 'display' },
];

async function set(patch) {
  try {
    await auth.updatePreferences(patch);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
</script>

<template>
  <div class="prefs" :class="{ 'prefs--compact': compact }">
    <div class="prefs__group">
      <span v-if="!compact" class="label">{{ t('prefs.language') }}</span>
      <div class="seg" role="radiogroup" :aria-label="t('prefs.language')">
        <button
          v-for="l in LANGS"
          :key="l.value"
          type="button"
          role="radio"
          class="seg__btn"
          :class="{ 'seg__btn--on': prefs.locale === l.value }"
          :aria-checked="prefs.locale === l.value"
          :title="l.label"
          @click="set({ locale: l.value })"
        >
          {{ compact ? l.short : l.label }}
        </button>
      </div>
    </div>
    <div class="prefs__group">
      <span v-if="!compact" class="label">{{ t('prefs.theme') }}</span>
      <div class="seg" role="radiogroup" :aria-label="t('prefs.theme')">
        <button
          v-for="th in THEMES"
          :key="th.value"
          type="button"
          role="radio"
          class="seg__btn"
          :class="{ 'seg__btn--on': prefs.theme === th.value }"
          :aria-checked="prefs.theme === th.value"
          :title="t(`prefs.${th.value}`)"
          @click="set({ theme: th.value })"
        >
          <AppIcon :name="th.icon" :size="16" />
          <span :class="{ 'sr-only': compact }">{{ t(`prefs.${th.value}`) }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prefs {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.prefs--compact {
  flex-direction: row;
  gap: 8px;
}
.prefs__group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.seg {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  background: var(--c-fill);
}
.seg__btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--c-text);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.2s, box-shadow 0.2s;
}
.seg__btn--on {
  background: var(--c-surface);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12), 0 1px 1px rgba(0, 0, 0, 0.04);
  font-weight: 600;
}
:root[data-theme='dark'] .seg__btn--on {
  background: #636366;
}
.prefs--compact .seg__btn {
  padding: 0 10px;
}
</style>
