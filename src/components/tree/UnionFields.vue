<script setup>
import { useI18n } from 'vue-i18n';

/**
 * Campos de una relación de pareja: estado (pareja / expareja) y fechas de boda y divorcio.
 * v-model: { status: 'current' | 'ex', marriageDate: '', divorceDate: '' }
 */
const model = defineModel({ type: Object, required: true });
const props = defineProps({ idPrefix: { type: String, default: 'union' } });
const { t } = useI18n();
const today = new Date().toISOString().slice(0, 10);
const set = (patch) => (model.value = { ...model.value, ...patch });
const STATUSES = ['current', 'ex'];
</script>

<template>
  <div class="field">
    <span :id="`${props.idPrefix}-status`" class="label">{{ t('union.status') }}</span>
    <div class="segmented segmented--fit" role="radiogroup" :aria-labelledby="`${props.idPrefix}-status`">
      <label v-for="s in STATUSES" :key="s">
        <input
          type="radio"
          :name="`${props.idPrefix}-status`"
          :value="s"
          :checked="model.status === s"
          @change="set({ status: s, ...(s === 'current' && { divorceDate: '' }) })"
        />{{ t(`union.${s}`) }}
      </label>
    </div>
  </div>
  <div class="row-2">
    <div class="field">
      <label :for="`${props.idPrefix}-marriage`">{{ t('union.marriageDate') }} <span class="hint">({{ t('common.optional') }})</span></label>
      <input
        :id="`${props.idPrefix}-marriage`"
        type="date"
        :value="model.marriageDate"
        min="1000-01-01"
        :max="model.divorceDate || today"
        @input="set({ marriageDate: $event.target.value })"
      />
    </div>
    <div v-if="model.status === 'ex'" class="field">
      <label :for="`${props.idPrefix}-divorce`">{{ t('union.divorceDate') }} <span class="hint">({{ t('common.optional') }})</span></label>
      <input
        :id="`${props.idPrefix}-divorce`"
        type="date"
        :value="model.divorceDate"
        :min="model.marriageDate || '1000-01-01'"
        :max="today"
        @input="set({ divorceDate: $event.target.value })"
      />
    </div>
  </div>
</template>

<style scoped>
.row-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 0 12px;
}
.hint {
  color: var(--c-muted);
  font-weight: 400;
}
</style>
