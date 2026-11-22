<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { usePreferencesStore } from '@/stores/preferences.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import { ACCENTS, CANVASES, DEFAULT_APPEARANCE, GLASS, TEXT_SIZES, TONES, accentVars } from '@/utils/appearance.js';
import AppIcon from './AppIcon.vue';

/**
 * Personalización de la apariencia: color de acento, fondo, transparencia del cristal, fondo del árbol y tamaño del texto.
 * Cada cambio se aplica al momento y se guarda en la cuenta (se ve igual en todos los dispositivos).
 */
const { t } = useI18n();
const auth = useAuthStore();
const prefs = usePreferencesStore();
const toast = useToastStore();
const a = computed(() => prefs.appearance);
const dark = computed(() => prefs.resolvedTheme === 'dark');
const isCustom = computed(() => a.value.accent.startsWith('#'));
// Muestra de cada acento tal como se verá en el tema activo
const swatch = (accent) => accentVars(accent, prefs.resolvedTheme)['--c-primary'];
const isDefault = computed(() => Object.entries(DEFAULT_APPEARANCE).every(([k, v]) => a.value[k] === v));

async function save(patch) {
  try {
    await auth.updatePreferences({ appearance: patch });
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
/** Cristal: vista previa mientras se arrastra y se guarda al soltar. */
function previewGlass(e) {
  prefs.update({ appearance: { glass: Number(e.target.value) } }, { persist: false });
}
/** Color propio: vista previa mientras se elige y se guarda al confirmar. */
function previewCustom(e) {
  prefs.update({ appearance: { accent: e.target.value } }, { persist: false });
}
</script>

<template>
  <div class="appearance">
    <!-- Vista previa -->
    <div class="preview" :data-canvas="a.canvas" aria-hidden="true">
      <div class="preview__row">
        <span class="preview__card"><span class="preview__avatar" /><span class="preview__line" /></span>
        <span class="preview__couple"><span class="preview__dot" /></span>
        <span class="preview__card"><span class="preview__avatar" /><span class="preview__line" /></span>
      </div>
      <span class="preview__trunk" />
      <span class="preview__card preview__card--kid"><span class="preview__avatar" /><span class="preview__line" /></span>
      <span class="preview__btn">{{ t('appearance.previewButton') }}</span>
    </div>

    <div class="field">
      <span id="ap-accent" class="label">{{ t('appearance.accent') }}</span>
      <div class="swatches" role="radiogroup" aria-labelledby="ap-accent">
        <button
          v-for="(hex, name) in ACCENTS"
          :key="name"
          type="button"
          role="radio"
          class="swatch"
          :class="{ 'swatch--on': a.accent === name }"
          :style="{ background: swatch(name) }"
          :aria-checked="a.accent === name"
          :aria-label="t(`appearance.accents.${name}`)"
          :title="t(`appearance.accents.${name}`)"
          @click="save({ accent: name })"
        >
          <AppIcon v-if="a.accent === name" name="check" :size="16" :stroke="3" />
        </button>
        <label
          class="swatch swatch--custom"
          :class="{ 'swatch--on': isCustom }"
          :style="isCustom ? { background: swatch(a.accent) } : null"
          :title="t('appearance.custom')"
        >
          <input
            type="color"
            :value="isCustom ? a.accent : '#0a7a50'"
            :aria-label="t('appearance.custom')"
            @input="previewCustom"
            @change="save({ accent: $event.target.value })"
          />
          <AppIcon v-if="isCustom" name="check" :size="16" :stroke="3" />
          <AppIcon v-else name="plus" :size="16" :stroke="2.6" />
        </label>
      </div>
      <p class="hint-text">{{ t('appearance.accentHint') }}</p>
    </div>

    <div class="field">
      <span id="ap-tone" class="label">{{ t('appearance.tone') }}</span>
      <div class="swatches" role="radiogroup" aria-labelledby="ap-tone">
        <button
          v-for="(tone, name) in TONES"
          :key="name"
          type="button"
          role="radio"
          class="swatch swatch--tone"
          :class="{ 'swatch--on': a.tone === name }"
          :style="{ background: dark ? tone.dark : tone.light }"
          :aria-checked="a.tone === name"
          :aria-label="t(`appearance.tones.${name}`)"
          :title="t(`appearance.tones.${name}`)"
          @click="save({ tone: name })"
        >
          <AppIcon v-if="a.tone === name" name="check" :size="16" :stroke="3" />
        </button>
      </div>
    </div>

    <div class="field">
      <label for="ap-glass" class="label">{{ t('appearance.glass') }}</label>
      <div class="glass-slider">
        <span>{{ t('appearance.glassClear') }}</span>
        <input
          id="ap-glass"
          type="range"
          :min="GLASS.min"
          :max="GLASS.max"
          step="5"
          :value="a.glass"
          :style="{ '--fill': `${a.glass}%` }"
          @input="previewGlass"
          @change="save({ glass: Number($event.target.value) })"
        />
        <span>{{ t('appearance.glassTinted') }}</span>
      </div>
      <p class="hint-text">{{ t('appearance.glassHint') }}</p>
    </div>

    <div class="field">
      <span id="ap-canvas" class="label">{{ t('appearance.canvas') }}</span>
      <div class="tiles" role="radiogroup" aria-labelledby="ap-canvas">
        <button
          v-for="c in CANVASES"
          :key="c"
          type="button"
          role="radio"
          class="tile"
          :class="{ 'tile--on': a.canvas === c }"
          :aria-checked="a.canvas === c"
          @click="save({ canvas: c })"
        >
          <span class="tile__pattern" :data-canvas="c" />
          <span>{{ t(`appearance.canvases.${c}`) }}</span>
        </button>
      </div>
    </div>

    <div class="field">
      <span id="ap-text" class="label">{{ t('appearance.textSize') }}</span>
      <div class="segmented" role="radiogroup" aria-labelledby="ap-text">
        <label v-for="(scale, size) in TEXT_SIZES" :key="size">
          <input type="radio" name="ap-text" :checked="a.textSize === size" @change="save({ textSize: size })" />
          <span :style="{ fontSize: `${scale * 15}px` }">{{ t(`appearance.sizes.${size}`) }}</span>
        </label>
      </div>
    </div>

    <button v-if="!isDefault" type="button" class="btn btn-plain reset" @click="save(null)">
      {{ t('appearance.reset') }}
    </button>
  </div>
</template>

<style scoped>
.appearance {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hint-text {
  margin: 6px 0 0;
  color: var(--c-muted);
  font-size: 0.8125rem;
}

/* Vista previa: un mini árbol con el fondo, el acento y el patrón elegidos */
.preview {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 16px;
  padding: 18px 16px 52px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--c-border);
  background-color: var(--c-bg);
  background-image: radial-gradient(var(--c-dots) 1.2px, transparent 1.2px), radial-gradient(60% 80% at 0% 0%, var(--blob-1), transparent 70%),
    radial-gradient(60% 80% at 100% 100%, var(--blob-2), transparent 70%);
  background-size: 16px 16px, 100% 100%, 100% 100%;
}
.preview[data-canvas='grid'] {
  background-image: linear-gradient(var(--c-dots) 1px, transparent 1px), linear-gradient(90deg, var(--c-dots) 1px, transparent 1px),
    radial-gradient(60% 80% at 0% 0%, var(--blob-1), transparent 70%), radial-gradient(60% 80% at 100% 100%, var(--blob-2), transparent 70%);
  background-size: 20px 20px, 20px 20px, 100% 100%, 100% 100%;
}
.preview[data-canvas='plain'] {
  background-image: radial-gradient(60% 80% at 0% 0%, var(--blob-1), transparent 70%), radial-gradient(60% 80% at 100% 100%, var(--blob-2), transparent 70%);
  background-size: 100% 100%;
}
.preview__row {
  display: flex;
  align-items: center;
}
.preview__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 64px;
  padding: 10px 0;
  border-radius: 16px;
  background: var(--glass-strong);
  box-shadow: var(--glass-ring), var(--glass-lift);
}
.preview__avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: linear-gradient(180deg, var(--monogram-top), var(--monogram-bottom));
}
.preview__line {
  width: 36px;
  height: 5px;
  border-radius: 3px;
  background: var(--c-fill-2);
}
.preview__couple {
  position: relative;
  width: 28px;
  height: 2.5px;
  background: var(--c-couple);
}
.preview__dot {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c-couple);
  transform: translate(-50%, -50%);
}
.preview__trunk {
  width: 2px;
  height: 22px;
  margin-top: -32px;
  margin-bottom: 0;
  background: var(--c-edge);
  transform: translateY(30px);
}
.preview__card--kid {
  margin-top: 30px;
}
.preview__btn {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--c-primary);
  color: var(--c-on-primary);
  font-size: 0.75rem;
  font-weight: 600;
}

/* Muestras de color */
.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.swatch {
  position: relative;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: 50%;
  color: #fff;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08);
  transition: transform 0.15s var(--ease);
}
.swatch:hover {
  transform: scale(1.08);
}
.swatch--on {
  box-shadow: 0 0 0 2px var(--c-surface), 0 0 0 4px var(--c-text);
}
.swatch--tone {
  color: var(--c-text);
  box-shadow: inset 0 0 0 1px var(--c-border-strong);
}
.swatch--tone.swatch--on {
  box-shadow: inset 0 0 0 1px var(--c-border-strong), 0 0 0 2px var(--c-surface), 0 0 0 4px var(--c-text);
}
.swatch--custom {
  background: conic-gradient(#ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30);
}
.swatch--custom input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.swatch--custom:has(input:focus-visible) {
  outline: 3px solid color-mix(in srgb, var(--c-primary) 55%, transparent);
  outline-offset: 2px;
}

/* Patrón del fondo del árbol */
.tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--c-fill);
  color: var(--c-text);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.tile--on {
  box-shadow: 0 0 0 2px var(--c-primary);
  font-weight: 600;
}
.tile__pattern {
  width: 100%;
  height: 44px;
  border-radius: 8px;
  background-color: var(--c-bg);
  background-image: radial-gradient(var(--c-dots) 1.2px, transparent 1.2px);
  background-size: 10px 10px;
}
.tile__pattern[data-canvas='grid'] {
  background-image: linear-gradient(var(--c-dots) 1px, transparent 1px), linear-gradient(90deg, var(--c-dots) 1px, transparent 1px);
  background-size: 12px 12px;
}
.tile__pattern[data-canvas='plain'] {
  background-image: none;
}
/* Control de transparencia del cristal */
.glass-slider {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.8125rem;
  color: var(--c-muted);
}
.glass-slider input {
  flex: 1;
  height: 28px;
  margin: 0;
  background: transparent;
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
}
.glass-slider input::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--c-primary) var(--fill), var(--c-fill-2) var(--fill));
}
.glass-slider input::-moz-range-track {
  height: 6px;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--c-primary) var(--fill), var(--c-fill-2) var(--fill));
}
.glass-slider input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 28px;
  height: 28px;
  margin-top: -11px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.12), 0 3px 8px rgba(0, 0, 0, 0.2);
}
.glass-slider input::-moz-range-thumb {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.12), 0 3px 8px rgba(0, 0, 0, 0.2);
}
.reset {
  align-self: flex-start;
  margin-top: 4px;
  color: var(--c-primary);
}
</style>
