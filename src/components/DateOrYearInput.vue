<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Fecha exacta (AAAA-MM-DD) o solo el año (AAAA): nacimiento y fallecimiento.
 * v-model: '' | '1990' | '1990-05-17'. `min` y `max` aceptan también solo un año.
 */
const model = defineModel({ type: String, default: '' });
const props = defineProps({
  id: { type: String, required: true },
  min: { type: String, default: '' }, // fecha mínima (p. ej. la de nacimiento)
  max: { type: String, default: '' }, // fecha máxima (p. ej. la de fallecimiento)
  required: Boolean,
});
const { t } = useI18n();
const today = new Date().toISOString().slice(0, 10);
// Un límite que es solo un año abarca el año entero
const maxDate = computed(() => (!props.max ? today : props.max.length === 4 ? `${props.max}-12-31` : props.max));
const minDate = computed(() => (!props.min ? '1000-01-01' : props.min.length === 4 ? `${props.min}-01-01` : props.min));
const maxYear = computed(() => maxDate.value.slice(0, 4));
const minYear = computed(() => minDate.value.slice(0, 4));
const mode = ref(/^\d{4}$/.test(model.value) ? 'year' : 'day');
const year = ref(/^\d{4}$/.test(model.value) ? model.value : '');

// Al cambiar de modo se conserva lo que se pueda: de la fecha exacta queda el año
watch(mode, (m) => {
  if (m === 'year') {
    year.value = model.value ? model.value.slice(0, 4) : '';
    model.value = year.value;
  } else {
    model.value = '';
  }
});
function onYear(e) {
  year.value = e.target.value.replace(/\D/g, '').slice(0, 4);
  e.target.value = year.value;
  const ok = year.value.length === 4 && year.value >= minYear.value && year.value <= maxYear.value;
  model.value = ok ? year.value : '';
}
</script>

<template>
  <div class="birth">
    <div class="segmented segmented--fit birth__mode" role="radiogroup" :aria-label="t('person.form.birthPrecision')">
      <label><input v-model="mode" type="radio" :name="`${id}-mode`" value="day" />{{ t('person.form.exactDate') }}</label>
      <label><input v-model="mode" type="radio" :name="`${id}-mode`" value="year" />{{ t('person.form.yearOnly') }}</label>
    </div>
    <input
      v-if="mode === 'day'"
      :id="id"
      v-model="model"
      type="date"
      :required="required"
      :max="maxDate"
      :min="minDate"
    />
    <input
      v-else
      :id="id"
      :value="year"
      type="text"
      inputmode="numeric"
      pattern="\d{4}"
      maxlength="4"
      autocomplete="off"
      :placeholder="t('person.form.yearPlaceholder')"
      :required="required"
      :aria-invalid="year.length === 4 && !model ? 'true' : undefined"
      @input="onYear"
    />
    <p v-if="mode === 'year' && year.length === 4 && !model" class="birth__error" role="alert">
      {{ t('person.form.yearInvalid', { min: minYear, max: maxYear }) }}
    </p>
  </div>
</template>

<style scoped>
.birth {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.birth__mode {
  max-width: 320px;
}
.birth__error {
  margin: 0;
  color: var(--c-danger);
  font-size: 0.8125rem;
}
</style>
