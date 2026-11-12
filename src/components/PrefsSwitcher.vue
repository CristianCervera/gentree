<script setup>
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { usePreferencesStore } from '@/stores/preferences.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';

/** Selector de idioma y tema. `compact` muestra solo iconos (pantallas de login). */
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
  { value: 'light', icon: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z' },
  { value: 'dark', icon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z' },
  { value: 'system', icon: 'M3 5h18v11H3zm5 15h8m-4-4v4' },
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
    <div class="prefs__group" role="radiogroup" :aria-label="t('prefs.language')">
      <span v-if="!compact" class="label">{{ t('prefs.language') }}</span>
      <div class="seg">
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
    <div class="prefs__group" role="radiogroup" :aria-label="t('prefs.theme')">
      <span v-if="!compact" class="label">{{ t('prefs.theme') }}</span>
      <div class="seg">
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
          <svg class="seg__icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="th.icon" /></svg>
          <span v-if="!compact">{{ t(`prefs.${th.value}`) }}</span>
          <span v-else class="sr-only">{{ t(`prefs.${th.value}`) }}</span>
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
  background: var(--c-surface-2);
  border: 1px solid var(--c-border);
  border-radius: 999px;
  padding: 3px;
  gap: 2px;
}
.seg__btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: var(--c-muted);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  min-height: 32px;
  white-space: nowrap;
}
.seg__icon {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}
.seg__btn:hover {
  color: var(--c-text);
}
.seg__btn--on {
  background: var(--c-surface);
  color: var(--c-primary);
  box-shadow: var(--shadow);
}
.prefs--compact .seg__btn {
  padding: 4px 10px;
}
</style>
