<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { assetUrl, errorMessage } from '@/api/http.js';
import { initials } from '@/utils/family.js';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({
  treeId: { type: String, required: true },
  person: { type: Object, default: null }, // si existe -> modo edición
  relation: { type: String, default: null }, // parent | child | partner | sibling
  relative: { type: Object, default: null },
  partners: { type: Array, default: () => [] }, // parejas de `relative` (para elegir el otro progenitor)
});
const emit = defineEmits(['close', 'saved']);

const { t } = useI18n();
const editing = computed(() => Boolean(props.person));
const form = reactive({
  name: props.person?.name || '',
  description: props.person?.description || '',
  otherParentId: props.relation === 'child' && props.partners.length === 1 ? props.partners[0].id : '',
});
const photoFile = ref(null);
const removePhoto = ref(false);
const preview = ref(null);
const error = ref('');
const saving = ref(false);

const title = computed(() => {
  if (editing.value) return t('person.form.editTitle', { name: props.person.name });
  if (props.relation) return t(`person.form.${props.relation}`, { name: props.relative.name });
  return t('person.form.addTitle');
});

const currentPhoto = computed(() => {
  if (preview.value) return preview.value;
  if (removePhoto.value) return null;
  return assetUrl(props.person?.photoUrl);
});

function onFile(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    error.value = t('person.form.photoTooBig');
    e.target.value = '';
    return;
  }
  if (preview.value) URL.revokeObjectURL(preview.value);
  photoFile.value = file;
  preview.value = URL.createObjectURL(file);
  removePhoto.value = false;
}

function clearPhoto() {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = null;
  photoFile.value = null;
  removePhoto.value = Boolean(props.person?.photoUrl);
}

onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value));

async function submit() {
  error.value = '';
  saving.value = true;
  try {
    const fields = { name: form.name, description: form.description, photo: photoFile.value };
    let res;
    if (editing.value) {
      if (removePhoto.value) fields.removePhoto = true;
      res = await treesApi.updatePerson(props.treeId, props.person.id, fields);
    } else {
      if (props.relation) {
        fields.relation = props.relation;
        fields.relativeId = props.relative.id;
        if (props.relation === 'child' && form.otherParentId) fields.otherParentId = form.otherParentId;
      }
      res = await treesApi.addPerson(props.treeId, fields);
    }
    emit('saved', res.person);
  } catch (e) {
    error.value = errorMessage(e, t('person.form.failed'));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="title" @close="emit('close')">
    <form id="person-form" @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>

      <div class="photo">
        <label class="photo__preview monogram" :class="{ 'photo__preview--empty': !currentPhoto }">
          <img v-if="currentPhoto" :src="currentPhoto" alt="" />
          <span v-else-if="form.name.trim()">{{ initials(form.name) }}</span>
          <AppIcon v-else name="person" :size="40" :stroke="1.5" />
          <span class="photo__badge" aria-hidden="true"><AppIcon name="photo" :size="15" :stroke="2" /></span>
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="sr-only" @change="onFile" />
          <span class="sr-only">{{ currentPhoto ? t('person.form.changePhoto') : t('person.form.uploadPhoto') }}</span>
        </label>
        <div class="photo__actions">
          <label class="btn btn-sm btn-tinted btn-pill photo__pick">
            {{ currentPhoto ? t('person.form.changePhoto') : t('person.form.uploadPhoto') }}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="sr-only" @change="onFile" />
          </label>
          <button v-if="currentPhoto" type="button" class="btn btn-sm btn-plain photo__remove" @click="clearPhoto">
            {{ t('person.form.removePhoto') }}
          </button>
        </div>
        <span class="hint photo__hint">{{ t('person.form.photoHint') }}</span>
      </div>

      <div class="field">
        <label for="pname">{{ t('person.form.name') }} *</label>
        <input id="pname" v-model="form.name" required maxlength="120" autofocus />
      </div>
      <div class="field">
        <label for="pdesc">{{ t('person.form.description') }}</label>
        <textarea
          id="pdesc"
          v-model="form.description"
          maxlength="2000"
          rows="3"
          :placeholder="t('person.form.descriptionPlaceholder')"
        />
      </div>

      <div v-if="relation === 'child' && partners.length" class="field">
        <label for="other">{{ t('person.form.otherParent') }}</label>
        <select id="other" v-model="form.otherParentId">
          <option value="">{{ t('person.form.onlyParent', { name: relative.name }) }}</option>
          <option v-for="p in partners" :key="p.id" :value="p.id">{{ t('person.form.bothParents', { a: relative.name, b: p.name }) }}</option>
        </select>
      </div>
      <p v-if="relation === 'sibling'" class="hint">{{ t('person.form.siblingHint', { name: relative.name }) }}</p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="person-form" :disabled="saving || !form.name.trim()">
        {{ saving ? t('common.saving') : editing ? t('person.form.saveChanges') : t('common.add') }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.photo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin: 4px 0 22px;
}
.photo__preview {
  position: relative;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 2.4rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14);
}
.photo__preview > img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.photo__preview:focus-within {
  outline: 3px solid color-mix(in srgb, var(--c-primary) 55%, transparent);
  outline-offset: 3px;
}
.photo__badge {
  position: absolute;
  right: 2px;
  bottom: 2px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--c-primary);
  color: var(--c-on-primary);
  box-shadow: 0 0 0 3px var(--c-surface);
}
.photo__actions {
  display: flex;
  gap: 6px;
}
.photo__pick {
  cursor: pointer;
}
.photo__remove {
  --btn-fg: var(--c-danger);
}
.photo__hint {
  padding: 0;
  text-align: center;
}
</style>
