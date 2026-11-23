<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import { treesApi } from '@/api/index.js';
import { assetUrl, errorMessage } from '@/api/http.js';
import { fullName, personInitials, suggestSurnames } from '@/utils/names.js';
import UnionFields from './UnionFields.vue';
import DateOrYearInput from '@/components/DateOrYearInput.vue';
import AppIcon from '@/components/AppIcon.vue';
import { confirmDialog } from '@/services/confirm.js';

const props = defineProps({
  treeId: { type: String, required: true },
  person: { type: Object, default: null }, // si existe -> modo edición
  relation: { type: String, default: null }, // parent | child | partner | sibling
  relative: { type: Object, default: null },
  partners: { type: Array, default: () => [] }, // parejas de `relative` (para elegir el otro progenitor)
  parents: { type: Array, default: () => [] },
  // Al añadir una pareja: hijos de `relative` sin otro progenitor (se proponen como hijos en común)
  soleChildren: { type: Array, default: () => [] },
  hasParents: { type: Boolean, default: false }, // al editar: si la persona tiene progenitores en el árbol // progenitores actuales de `relative` (para proponer el sexo del que falta)
});
const emit = defineEmits(['close', 'saved']);

const { t, locale } = useI18n();
/** Al añadir el segundo progenitor, se propone el sexo que falta (si ya hay padre, madre, y al revés). */
function defaultSex() {
  if (props.relation !== 'parent' || props.parents.length !== 1) return '';
  return { male: 'female', female: 'male' }[props.parents[0].sex] || '';
}
const editing = computed(() => Boolean(props.person));
const form = reactive({
  name: props.person?.name || '',
  firstSurname: props.person?.firstSurname || '',
  secondSurname: props.person?.secondSurname || '',
  sex: props.person?.sex || defaultSex(),
  birthDate: props.person?.birthDate || '',
  deceased: Boolean(props.person?.deceased),
  extramarital: Boolean(props.person?.extramarital),
  deathDate: props.person?.deathDate || '',
  description: props.person?.description || '',
  otherParentId: props.relation === 'child' && props.partners.length === 1 ? props.partners[0].id : '',
});

// Al añadir una pareja: estado de la relación y fechas de boda y divorcio
const union = ref({ status: 'current', marriageDate: '', divorceDate: '' });
// …y si es también progenitor/a de los hijos de esa persona que no tienen otro progenitor (marcados
// por defecto: lo normal es que lo sea; se desmarca si es, por ejemplo, madrastra o padrastro)
const sharedChildIds = ref(props.relation === 'partner' ? props.soleChildren.map((c) => c.id) : []);

/* ---------- Herencia de apellidos ---------- */
const touched = reactive({ firstSurname: false, secondSurname: false });
const otherParent = computed(() => props.partners.find((p) => p.id === form.otherParentId) || null);
const suggestion = computed(() =>
  suggestSurnames({
    relation: props.relation,
    relative: props.relative,
    otherParent: otherParent.value,
    sex: form.sex || null,
  }),
);
// Rellena los apellidos heredados mientras el usuario no los haya cambiado a mano
watch(
  suggestion,
  (s) => {
    if (editing.value || !props.relation) return;
    if (!touched.firstSurname) form.firstSurname = s.firstSurname;
    if (!touched.secondSurname) form.secondSurname = s.secondSurname;
  },
  { immediate: true },
);
const inherited = computed(
  () =>
    !editing.value &&
    props.relation &&
    (suggestion.value.firstSurname || suggestion.value.secondSurname) &&
    form.firstSurname === suggestion.value.firstSurname &&
    form.secondSurname === suggestion.value.secondSurname,
);
const inheritHint = computed(() => {
  const rel = props.relative && fullName(props.relative);
  // Progenitor: el padre aporta el primer apellido y la madre el segundo
  if (props.relation === 'parent' && !editing.value) {
    if (!form.sex) return t('person.form.parentHint', { name: rel });
    if (!inherited.value) return '';
    return t(form.sex === 'male' ? 'person.form.inheritFather' : 'person.form.inheritMother', { name: rel });
  }
  if (!inherited.value) return '';
  // Hijo: primer apellido del padre y segundo de la madre, se cree desde quien se cree
  if (props.relation === 'child') {
    const parents = [props.relative, otherParent.value].filter(Boolean);
    const father = parents.find((p) => p.sex === 'male');
    const mother = parents.find((p) => p.sex === 'female');
    if (father && mother) return t('person.form.inheritChild', { father: fullName(father), mother: fullName(mother) });
    if (parents.length === 1 && father) return t('person.form.inheritChildFather', { name: fullName(father) });
    if (parents.length === 1 && mother) return t('person.form.inheritChildMother', { name: fullName(mother) });
    if (otherParent.value) return t('person.form.inheritBoth', { a: rel, b: fullName(otherParent.value) });
  }
  if (props.relation === 'sibling') return t('person.form.inheritSame', { name: rel });
  return t('person.form.inheritFrom', { name: rel });
});
function swapSurnames() {
  [form.firstSurname, form.secondSurname] = [form.secondSurname, form.firstSurname];
  touched.firstSurname = touched.secondSurname = true;
}
const SEXES = [
  { value: 'male', label: 'person.sex.male' },
  { value: 'female', label: 'person.sex.female' },
];
// «Fuera del matrimonio» solo tiene sentido para alguien con (o a punto de tener) progenitores
const showExtramarital = computed(() =>
  editing.value ? props.hasParents : props.relation === 'child' || props.relation === 'sibling',
);
// Nombre, sexo y fecha de nacimiento son obligatorios
const complete = computed(() => Boolean(form.name.trim() && form.sex));
// Campos obligatorios que faltan (en orden). Tras intentar guardar se señalan y se explica qué falta.
const triedSubmit = ref(false);
const missing = computed(() =>
  [
    !form.name.trim() && { key: 'name', id: 'pname', label: t('person.form.missingName') },
    !form.sex && { key: 'sex', id: 'psex-first', label: t('person.form.missingSex') },
  ].filter(Boolean),
);
const isMissing = (key) => triedSubmit.value && missing.value.some((m) => m.key === key);
const missingText = computed(() => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(missing.value.map((m) => m.label)));
const photoFile = ref(null);
const removePhoto = ref(false);
const preview = ref(null);
const error = ref('');
const saving = ref(false);

const title = computed(() => {
  if (editing.value) return t('person.form.editTitle', { name: fullName(props.person) });
  if (props.relation) return t(`person.form.${props.relation}`, { name: fullName(props.relative) });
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

/**
 * Si se ha cambiado algún apellido y otras personas lo llevan por herencia (padres, hermanos, hijos...),
 * pregunta si cambiarlo también en ellas. Devuelve true para propagar el cambio.
 */
async function askSurnamePropagation() {
  const before = props.person;
  const changed = {};
  if (form.firstSurname.trim() !== (before.firstSurname || '')) changed.firstSurname = form.firstSurname.trim();
  if (form.secondSurname.trim() !== (before.secondSurname || '')) changed.secondSurname = form.secondSurname.trim();
  if (!Object.keys(changed).length) return false;
  const { affected } = await treesApi.surnameImpact(props.treeId, before.id, changed);
  if (!affected.length) return false;
  const MAX = 8;
  const names = affected.slice(0, MAX).map((p) => `${p.name} ${p.before.firstSurname} ${p.before.secondSurname}`.trim());
  const list = new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(
    affected.length > MAX ? [...names, t('person.surnames.more', { n: affected.length - MAX })] : names,
  );
  return confirmDialog({
    title: t('person.surnames.title', affected.length),
    message: t('person.surnames.message', { list }),
    confirmLabel: t('person.surnames.all'),
    cancelLabel: t('person.surnames.onlyThis', { name: form.name.trim() || before.name }),
  });
}

async function submit() {
  if (!complete.value) {
    triedSubmit.value = true;
    // Lleva al primer campo que falta
    document.getElementById(missing.value[0].id)?.focus();
    return;
  }
  error.value = '';
  saving.value = true;
  try {
    const fields = {
      name: form.name,
      firstSurname: form.firstSurname,
      secondSurname: form.secondSurname,
      sex: form.sex,
      birthDate: form.birthDate,
      deceased: form.deceased,
      deathDate: form.deceased ? form.deathDate : '',
      ...(showExtramarital.value && { extramarital: form.extramarital }),
      description: form.description,
      photo: photoFile.value,
    };
    let res;
    if (editing.value) {
      if (removePhoto.value) fields.removePhoto = true;
      if (await askSurnamePropagation()) fields.propagateSurnames = true;
      res = await treesApi.updatePerson(props.treeId, props.person.id, fields);
    } else {
      if (props.relation) {
        fields.relation = props.relation;
        fields.relativeId = props.relative.id;
        if (props.relation === 'child' && form.otherParentId) fields.otherParentId = form.otherParentId;
        if (props.relation === 'partner') {
          fields.unionStatus = union.value.status;
          if (union.value.marriageDate) fields.marriageDate = union.value.marriageDate;
          if (union.value.status === 'ex' && union.value.divorceDate) fields.divorceDate = union.value.divorceDate;
          if (sharedChildIds.value.length) fields.sharedChildIds = sharedChildIds.value;
        }
      }
      res = await treesApi.addPerson(props.treeId, fields);
    }
    emit('saved', res.person, { surnamesUpdated: res.surnamesUpdated || 0 });
  } catch (e) {
    error.value = errorMessage(e, t('person.form.failed'));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseModal :title="title" @close="emit('close')">
    <form id="person-form" novalidate @submit.prevent="submit">
      <div v-if="error" class="form-error">{{ error }}</div>
      <p v-if="triedSubmit && missing.length" class="missing-summary" role="alert">
        <AppIcon name="close" :size="16" :stroke="2.4" />
        <span>{{ t('person.form.missingSummary', { list: missingText }) }}</span>
      </p>
      <p v-else class="required-note">
        <i18n-t keypath="person.form.requiredNote"><template #mark><span class="req" aria-hidden="true">*</span></template></i18n-t>
      </p>

      <div class="photo">
        <label class="photo__preview monogram" :class="{ 'photo__preview--empty': !currentPhoto }">
          <img v-if="currentPhoto" :src="currentPhoto" alt="" />
          <span v-else-if="form.name.trim()">{{ personInitials(form) }}</span>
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

      <div class="field" :class="{ 'field--invalid': isMissing('name') }">
        <label for="pname">{{ t('person.form.name') }}<span class="req" aria-hidden="true">*</span></label>
        <input
          id="pname"
          v-model="form.name"
          required
          aria-required="true"
          :aria-invalid="isMissing('name') || undefined"
          maxlength="120"
          autocomplete="off"
          autofocus
        />
        <p v-if="isMissing('name')" class="field-error">{{ t('person.form.errorName') }}</p>
      </div>
      <div class="surnames">
        <div class="field">
          <label for="ps1">{{ t('person.form.firstSurname') }} <span class="hint">({{ t('common.optional') }})</span></label>
          <input id="ps1" v-model="form.firstSurname" maxlength="80" autocomplete="off" @input="touched.firstSurname = true" />
        </div>
        <button
          type="button"
          class="icon-btn icon-btn--sm surnames__swap"
          :title="t('person.form.swapSurnames')"
          :aria-label="t('person.form.swapSurnames')"
          :disabled="!form.firstSurname && !form.secondSurname"
          @click="swapSurnames"
        >
          <AppIcon name="swap" :size="18" />
        </button>
        <div class="field">
          <label for="ps2">{{ t('person.form.secondSurname') }} <span class="hint">({{ t('common.optional') }})</span></label>
          <input id="ps2" v-model="form.secondSurname" maxlength="80" autocomplete="off" @input="touched.secondSurname = true" />
        </div>
      </div>
      <p v-if="inheritHint" class="inherit"><AppIcon name="tree" :size="14" :stroke="2" />{{ inheritHint }}</p>
      <div class="field" :class="{ 'field--invalid': isMissing('sex') }">
        <span id="psex-label" class="label">{{ t('person.form.sex') }}<span class="req" aria-hidden="true">*</span></span>
        <div
          class="segmented segmented--fit"
          role="radiogroup"
          aria-labelledby="psex-label"
          aria-required="true"
          :aria-invalid="isMissing('sex') || undefined"
        >
          <label v-for="(s, i) in SEXES" :key="s.value">
            <input :id="i === 0 ? 'psex-first' : undefined" v-model="form.sex" type="radio" name="psex" :value="s.value" />{{ t(s.label) }}
          </label>
        </div>
        <p v-if="isMissing('sex')" class="field-error">{{ t('person.form.errorSex') }}</p>
      </div>
      <div class="field">
        <label for="pbirth">{{ t('person.form.birthDate') }} <span class="hint">({{ t('common.optional') }})</span></label>
        <DateOrYearInput id="pbirth" v-model="form.birthDate" :max="form.deathDate" />
      </div>
      <label class="switch-row">
        <span>{{ t('person.form.deceased') }}</span>
        <input v-model="form.deceased" type="checkbox" role="switch" class="switch" />
      </label>
      <div v-if="form.deceased" class="field">
        <label for="pdeath">{{ t('person.form.deathDate') }} <span class="hint">({{ t('common.optional') }})</span></label>
        <DateOrYearInput id="pdeath" v-model="form.deathDate" :min="form.birthDate" />
      </div>
      <div class="field">
        <label for="pdesc">{{ t('person.form.description') }} <span class="hint">({{ t('common.optional') }})</span></label>
        <textarea
          id="pdesc"
          v-model="form.description"
          maxlength="2000"
          rows="3"
          :placeholder="t('person.form.descriptionPlaceholder')"
        />
      </div>

      <label v-if="showExtramarital" class="switch-row">
        <span>
          {{ t('person.form.extramarital') }}
          <small class="switch-row__hint">{{ t('person.form.extramaritalHint') }}</small>
        </span>
        <input v-model="form.extramarital" type="checkbox" role="switch" class="switch" />
      </label>
      <div v-if="relation === 'child' && partners.length" class="field">
        <label for="other">{{ t('person.form.otherParent') }}</label>
        <select id="other" v-model="form.otherParentId">
          <option value="">{{ t('person.form.onlyParent', { name: fullName(relative) }) }}</option>
          <option v-for="p in partners" :key="p.id" :value="p.id">
            {{ t('person.form.bothParents', { a: fullName(relative), b: fullName(p) }) }}
          </option>
        </select>
      </div>
      <div v-if="relation === 'partner' && !editing" class="union" role="group" aria-labelledby="new-union-title">
        <p id="new-union-title" class="union__title">{{ t('union.withName', { name: fullName(relative) }) }}</p>
        <UnionFields v-model="union" id-prefix="new-union" />
      </div>
      <div v-if="relation === 'partner' && !editing && soleChildren.length" class="shared" role="group" aria-labelledby="shared-title">
        <p id="shared-title" class="union__title">
          {{ t(form.sex === 'male' ? 'person.form.sharedFather' : form.sex === 'female' ? 'person.form.sharedMother' : 'person.form.sharedParent') }}
        </p>
        <div class="group__body">
          <label v-for="c in soleChildren" :key="c.id" class="row-item shared__row">
            <input v-model="sharedChildIds" type="checkbox" :value="c.id" />
            <span class="row-item__body">
              <span class="row-item__title">{{ fullName(c) }}</span>
              <span class="row-item__subtitle">{{ t('person.form.sharedChildOf', { name: fullName(relative) }) }}</span>
            </span>
          </label>
        </div>
        <p class="hint">{{ t('person.form.sharedHint') }}</p>
      </div>
      <p v-if="relation === 'sibling'" class="hint">
        {{ parents.length ? t('person.form.siblingHint', { name: fullName(relative) }) : t('person.form.siblingNoParentsHint', { name: fullName(relative) }) }}
      </p>
    </form>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" type="submit" form="person-form" :disabled="saving">
        {{ saving ? t('common.saving') : editing ? t('person.form.saveChanges') : t('common.add') }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.switch-row__hint {
  display: block;
  margin-top: 2px;
  color: var(--c-muted);
  font-size: 0.8125rem;
}
.union {
  margin: 8px 0 0;
  padding: 14px 14px 2px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--c-border);
}
.union__title {
  margin: 0 0 12px;
  font-weight: 600;
}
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
.surnames {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: end;
  gap: 4px;
}
.surnames__swap {
  margin-bottom: 20px;
  color: var(--c-muted);
}
.inherit {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -6px 0 16px;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  background: var(--c-primary-soft);
  color: var(--c-primary);
  font-size: 0.8125rem;
  font-weight: 500;
}
@media (max-width: 420px) {
  .surnames {
    grid-template-columns: 1fr auto;
  }
  .surnames .field:last-child {
    grid-column: 1;
  }
  .surnames__swap {
    grid-row: 1 / span 2;
    grid-column: 2;
    align-self: center;
    margin: 0;
  }
}
.photo__hint {
  padding: 0;
  text-align: center;
}
.shared {
  margin-bottom: 16px;
}
.shared .hint {
  margin: 6px 0 0;
}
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
