<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import { fullName } from '@/utils/names.js';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';

const props = defineProps({
  treeId: { type: String, required: true },
  person: { type: Object, required: true },
  persons: { type: Array, required: true },
  // (id) → hijos cuyo único progenitor es esa persona (para proponer hijos en común al unir una pareja)
  soleChildrenOf: { type: Function, default: () => [] },
});
const emit = defineEmits(['close', 'saved']);

const { t, locale } = useI18n();
const kind = ref('parentOf');
const otherId = ref('');
const error = ref('');
const saving = ref(false);

const others = computed(() =>
  props.persons.filter((p) => p.id !== props.person.id).sort((a, b) => fullName(a).localeCompare(fullName(b), locale.value)),
);

// Pareja: hijos que solo tenían a uno de los dos y pueden ser de ambos (marcados por defecto)
const sharedCandidates = computed(() => {
  if (kind.value !== 'partnerOf' || !otherId.value) return [];
  const seen = new Set();
  return [...props.soleChildrenOf(props.person.id), ...props.soleChildrenOf(otherId.value)]
    .filter((c) => c.id !== otherId.value && c.id !== props.person.id && !seen.has(c.id) && seen.add(c.id));
});
const sharedIds = ref([]);
watch(sharedCandidates, (list) => (sharedIds.value = list.map((c) => c.id)), { immediate: true });

async function submit() {
  error.value = '';
  saving.value = true;
  const me = props.person.id;
  const body =
    kind.value === 'parentOf'
      ? { type: 'parent', personAId: me, personBId: otherId.value }
      : kind.value === 'childOf'
        ? { type: 'parent', personAId: otherId.value, personBId: me }
        : kind.value === 'siblingOf'
          ? { type: 'sibling', personAId: me, personBId: otherId.value }
          : { type: 'partner', personAId: me, personBId: otherId.value, ...(sharedIds.value.length && { sharedChildIds: sharedIds.value }) };
  try {
    await treesApi.addRelationship(props.treeId, body);
    emit('saved');
  } catch (e) {
    error.value = errorMessage(e, t('person.link.failed'));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="t('person.link.title', { name: fullName(person) })" @close="emit('close')">
    <form id="link-form" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <p class="muted">{{ t('person.link.intro', { name: fullName(person) }) }}</p>
      <div class="field">
        <span class="label">{{ fullName(person) }}…</span>
        <div class="segmented">
          <label><input v-model="kind" type="radio" value="parentOf" /> {{ t('person.link.parentOf') }}</label>
          <label><input v-model="kind" type="radio" value="childOf" /> {{ t('person.link.childOf') }}</label>
          <label><input v-model="kind" type="radio" value="partnerOf" /> {{ t('person.link.partnerOf') }}</label>
          <label><input v-model="kind" type="radio" value="siblingOf" /> {{ t('person.link.siblingOf') }}</label>
        </div>
      </div>
      <div class="field">
        <label for="other">{{ t('person.link.person') }}</label>
        <select id="other" v-model="otherId" required>
          <option value="" disabled>{{ t('person.link.choose') }}</option>
          <option v-for="p in others" :key="p.id" :value="p.id">{{ fullName(p) }}</option>
        </select>
      </div>
      <div v-if="sharedCandidates.length" class="field shared" role="group" aria-labelledby="link-shared">
        <span id="link-shared" class="label">{{ t('person.link.sharedTitle') }}</span>
        <div class="group__body">
          <label v-for="c in sharedCandidates" :key="c.id" class="row-item shared__row">
            <input v-model="sharedIds" type="checkbox" :value="c.id" />
            <span class="row-item__title">{{ fullName(c) }}</span>
          </label>
        </div>
        <p class="hint">{{ t('person.form.sharedHint') }}</p>
      </div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="link-form" :disabled="saving || !otherId">{{ t('person.link.submit') }}</button>
    </template>
  </BaseModal>
</template>

<style scoped>
.shared__row {
  cursor: pointer;
}
.shared__row input {
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--c-primary);
  flex-shrink: 0;
}
</style>
