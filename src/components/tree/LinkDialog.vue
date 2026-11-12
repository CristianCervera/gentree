<script setup>
import { computed, ref } from 'vue';
import BaseModal from '@/components/BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';

const props = defineProps({
  treeId: { type: String, required: true },
  person: { type: Object, required: true },
  persons: { type: Array, required: true },
});
const emit = defineEmits(['close', 'saved']);

const kind = ref('parentOf');
const otherId = ref('');
const error = ref('');
const saving = ref(false);

const others = computed(() =>
  props.persons.filter((p) => p.id !== props.person.id).sort((a, b) => a.name.localeCompare(b.name, 'es')),
);

async function submit() {
  error.value = '';
  saving.value = true;
  const me = props.person.id;
  const body =
    kind.value === 'parentOf'
      ? { type: 'parent', personAId: me, personBId: otherId.value }
      : kind.value === 'childOf'
        ? { type: 'parent', personAId: otherId.value, personBId: me }
        : { type: 'partner', personAId: me, personBId: otherId.value };
  try {
    await treesApi.addRelationship(props.treeId, body);
    emit('saved');
  } catch (e) {
    error.value = errorMessage(e, 'No se pudo crear la relación');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="`Relacionar a ${person.name}`" @close="emit('close')">
    <form id="link-form" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <p class="muted">Vincula a {{ person.name }} con alguien que ya está en el árbol.</p>
      <div class="field">
        <span class="label">{{ person.name }}…</span>
        <div class="segmented">
          <label><input v-model="kind" type="radio" value="parentOf" /> es progenitor de</label>
          <label><input v-model="kind" type="radio" value="childOf" /> es hijo/a de</label>
          <label><input v-model="kind" type="radio" value="partnerOf" /> es pareja de</label>
        </div>
      </div>
      <div class="field">
        <label for="other">Persona</label>
        <select id="other" v-model="otherId" required>
          <option value="" disabled>Elige una persona…</option>
          <option v-for="p in others" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </div>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primary" type="submit" form="link-form" :disabled="saving || !otherId">Relacionar</button>
    </template>
  </BaseModal>
</template>
