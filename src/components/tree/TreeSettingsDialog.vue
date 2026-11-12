<script setup>
import { reactive, ref } from 'vue';
import BaseModal from '@/components/BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';

const props = defineProps({ tree: { type: Object, required: true } });
const emit = defineEmits(['close', 'saved', 'deleted']);

const form = reactive({ name: props.tree.name, description: props.tree.description });
const error = ref('');
const saving = ref(false);

async function submit() {
  saving.value = true;
  error.value = '';
  try {
    await treesApi.update(props.tree.id, form);
    emit('saved');
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    saving.value = false;
  }
}

async function remove() {
  if (!confirm(`¿Eliminar el árbol «${props.tree.name}» y todas sus personas? Esta acción no se puede deshacer.`)) return;
  try {
    await treesApi.remove(props.tree.id);
    emit('deleted');
  } catch (e) {
    error.value = errorMessage(e);
  }
}
</script>

<template>
  <BaseModal title="Ajustes del árbol" @close="emit('close')">
    <form id="tree-settings" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <div class="field">
        <label for="tn">Nombre</label>
        <input id="tn" v-model="form.name" required maxlength="120" />
      </div>
      <div class="field">
        <label for="td">Descripción</label>
        <textarea id="td" v-model="form.description" maxlength="2000" rows="3" />
      </div>
    </form>
    <template #footer>
      <button v-if="tree.role === 'owner'" class="btn btn-danger" type="button" @click="remove">Eliminar árbol</button>
      <span class="spacer" />
      <button class="btn" type="button" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primary" type="submit" form="tree-settings" :disabled="saving">Guardar</button>
    </template>
  </BaseModal>
</template>
