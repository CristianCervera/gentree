<script setup>
import { reactive, ref } from 'vue';
import BaseModal from './BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';

const emit = defineEmits(['close', 'created']);
const auth = useAuthStore();

const form = reactive({
  name: '',
  description: '',
  startFrom: 'self',
  rootName: '',
  rootDescription: '',
});
const error = ref('');
const saving = ref(false);

async function submit() {
  error.value = '';
  saving.value = true;
  try {
    const { tree } = await treesApi.create({
      name: form.name,
      description: form.description,
      startFrom: form.startFrom,
      rootPerson:
        form.startFrom === 'other'
          ? { name: form.rootName, description: form.rootDescription }
          : form.rootDescription
            ? { name: auth.user.displayName, description: form.rootDescription }
            : undefined,
    });
    emit('created', tree);
  } catch (e) {
    error.value = errorMessage(e, 'No se pudo crear el árbol');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal title="Nuevo árbol genealógico" @close="emit('close')">
    <form id="create-tree" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <div class="field">
        <label for="tname">Nombre del árbol</label>
        <input id="tname" v-model="form.name" required maxlength="120" placeholder="Familia García" autofocus />
      </div>
      <div class="field">
        <label for="tdesc">Descripción <span class="hint">(opcional)</span></label>
        <textarea id="tdesc" v-model="form.description" maxlength="2000" rows="2" />
      </div>
      <div class="field">
        <span class="label">¿Desde quién empieza el árbol?</span>
        <div class="segmented">
          <label><input v-model="form.startFrom" type="radio" value="self" /> Desde mí</label>
          <label><input v-model="form.startFrom" type="radio" value="other" /> Desde otra persona</label>
        </div>
      </div>
      <template v-if="form.startFrom === 'other'">
        <div class="field">
          <label for="rname">Nombre de la persona</label>
          <input id="rname" v-model="form.rootName" required maxlength="120" placeholder="Abuelo Juan" />
        </div>
      </template>
      <div class="field">
        <label for="rdesc">
          Breve descripción de {{ form.startFrom === 'self' ? 'ti' : 'esta persona' }} <span class="hint">(opcional)</span>
        </label>
        <textarea id="rdesc" v-model="form.rootDescription" maxlength="2000" rows="2" />
      </div>
      <p class="hint">Después podrás añadir fotos y tantos familiares como quieras.</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primary" type="submit" form="create-tree" :disabled="saving">Crear árbol</button>
    </template>
  </BaseModal>
</template>
