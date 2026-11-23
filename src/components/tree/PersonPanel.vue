<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { assetUrl } from '@/api/http.js';
import { getRelatives } from '@/utils/family.js';
import { ageBetween, formatDate, fullName, isYearOnly, MAX_PLAUSIBLE_AGE, personInitials } from '@/utils/names.js';
import AppIcon from '@/components/AppIcon.vue';
import UserAvatar from '@/components/UserAvatar.vue';

const props = defineProps({
  person: { type: Object, required: true },
  persons: { type: Array, required: true },
  relationships: { type: Array, required: true },
  isRoot: Boolean,
  canEdit: Boolean,
  // Árbol que se está viendo y, si la persona viene de un árbol combinado, ese árbol ({ id, name })
  treeId: { type: String, default: '' },
  source: { type: Object, default: null },
});
const emit = defineEmits(['close', 'select', 'edit', 'add', 'link', 'unlink', 'edit-union', 'make-root', 'delete', 'drag-start', 'toggle-size']);

const { t, locale } = useI18n();
const relatives = computed(() => getRelatives(props.person.id, props.persons, props.relationships));
const photo = computed(() => assetUrl(props.person.photoUrl));

// Edad actual (solo si sigue con vida y la edad es creíble) o edad al fallecer
const age = computed(() => {
  const p = props.person;
  if (!p.birthDate) return null;
  if (p.deceased) return p.deathDate ? ageBetween(p.birthDate, p.deathDate) : null;
  const a = ageBetween(p.birthDate);
  return a !== null && a <= MAX_PLAUSIBLE_AGE ? a : null;
});

// Con solo el año de nacimiento, la edad es aproximada: «~36 años»
const yearOnly = computed(() => isYearOnly(props.person.birthDate));
const ageN = computed(() => ({
  n: yearOnly.value || (props.person.deceased && isYearOnly(props.person.deathDate)) ? `~${age.value}` : age.value,
}));

/**
 * «Expareja · boda en 1985 · divorcio en 1995». Si una de las dos personas ha fallecido sin
 * divorcio, el matrimonio terminó con su muerte: «Pareja · boda en 1960 · hasta 1990 (†)».
 */
function unionText(u, other) {
  const parts = [t(`union.${u.status || 'current'}`)];
  if (u.marriageDate) parts.push(t('union.weddingIn', { year: u.marriageDate.slice(0, 4) }));
  if (u.divorceDate) parts.push(t('union.divorceIn', { year: u.divorceDate.slice(0, 4) }));
  if (u.status !== 'ex') {
    const dead = [props.person, other].filter((p) => p?.deceased);
    if (dead.length) {
      const years = dead.map((p) => p.deathDate?.slice(0, 4)).filter(Boolean).sort();
      parts.push(years.length ? t('union.untilDeathIn', { year: years[0] }) : t('union.untilDeath'));
    }
  }
  return parts.join(' · ');
}

const ADD = computed(() => [
  { relation: 'parent', icon: 'parent', color: '#0A84FF', disabled: relatives.value.parents.length >= 2 },
  { relation: 'partner', icon: 'heart', color: '#FF375F', disabled: false },
  { relation: 'child', icon: 'child', color: '#30B0C7', disabled: false },
  { relation: 'sibling', icon: 'sibling', color: '#AF52DE', disabled: false },
]);
const ADD_LABEL = { parent: 'person.addParent', partner: 'person.addPartner', child: 'person.addChild', sibling: 'person.addSibling' };

// Solo se pueden cambiar o quitar las relaciones guardadas en este árbol (no las de un árbol combinado)
const relTree = computed(() => new Map(props.relationships.map((r) => [r.id, r.treeId])));
const ownRel = (relId) => Boolean(relId) && (relTree.value.get(relId) ?? props.treeId) === props.treeId;

const groups = computed(() =>
  [
    { key: 'parents', items: relatives.value.parents, removable: true },
    { key: 'partners', items: relatives.value.partners, removable: true },
    { key: 'children', items: relatives.value.children, removable: true },
    { key: 'siblings', items: relatives.value.siblings, removable: true },
  ].filter((g) => g.items.length),
);
</script>

<template>
  <aside class="panel" :aria-label="fullName(person)">
    <div
      class="panel__drag"
      role="button"
      tabindex="-1"
      :aria-label="t('editor.resizeSheet')"
      @pointerdown="emit('drag-start', $event)"
      @click="emit('toggle-size')"
    >
      <span class="panel__grabber" aria-hidden="true" />
    </div>
    <button class="icon-btn icon-btn--filled icon-btn--sm panel__close" :aria-label="t('common.close')" @click="emit('close')">
      <AppIcon name="close" :size="15" :stroke="2.5" />
    </button>

    <header class="panel__head">
      <div class="panel__photo monogram">
        <img v-if="photo" :src="photo" :alt="fullName(person)" />
        <span v-else>{{ personInitials(person) }}</span>
      </div>
      <h2 class="panel__name">{{ fullName(person) }}</h2>
      <span v-if="isRoot" class="badge badge-accent"><AppIcon name="starFill" :size="12" />{{ t('editor.rootPerson') }}</span>
      <div v-if="person.sex || person.birthDate || person.deceased || person.extramarital" class="panel__facts">
        <span v-if="person.sex" class="badge">{{ t(`person.sex.${person.sex}`) }}</span>
        <span v-if="person.birthDate" class="badge">
          <AppIcon name="cake" :size="12" :stroke="2.2" />
          {{ yearOnly ? t('person.bornIn', { year: person.birthDate }) : t('person.bornOn', { date: formatDate(person.birthDate, locale) }) }}
          <template v-if="!person.deceased && age !== null"> · {{ t('person.age', ageN, age) }}</template>
        </span>
        <span v-if="person.deceased" class="badge badge-deceased">
          <template v-if="person.deathDate">
            †
            {{ isYearOnly(person.deathDate) ? t('person.diedIn', { year: person.deathDate }) : t('person.diedOn', { date: formatDate(person.deathDate, locale) }) }}
            <template v-if="age !== null"> {{ t('person.diedAged', ageN, age) }}</template>
          </template>
          <template v-else>† {{ t('person.deceased') }}</template>
        </span>
        <span v-if="person.extramarital" class="badge">{{ t('person.extramaritalBadge') }}</span>
      </div>
      <p class="panel__desc" :class="{ muted: !person.description }">{{ person.description || t('person.noDescription') }}</p>
    </header>

    <div v-if="source" class="from-source">
      <AppIcon name="link" :size="16" :stroke="2.2" />
      <span>
        <i18n-t keypath="combine.fromTree" tag="span"><template #tree><strong>{{ source.name }}</strong></template></i18n-t>
        <span class="from-source__hint">{{ t('combine.editThere') }}</span>
      </span>
      <RouterLink :to="`/trees/${source.id}`" class="btn btn-sm btn-tinted btn-pill">{{ t('combine.openTree') }}</RouterLink>
    </div>

    <div v-if="canEdit" class="quick">
      <button v-if="!source" class="quick__btn" @click="emit('edit')">
        <span class="quick__icon"><AppIcon name="pencil" /></span>
        {{ t('common.edit') }}
      </button>
      <button class="quick__btn" :disabled="isRoot" @click="emit('make-root')">
        <span class="quick__icon"><AppIcon name="star" /></span>
        {{ t('person.makeRoot') }}
      </button>
      <button class="quick__btn" @click="emit('link')">
        <span class="quick__icon"><AppIcon name="link" /></span>
        {{ t('person.link.submit') }}
      </button>
    </div>

    <section v-if="canEdit" class="group">
      <h3 class="group__header">{{ t('person.addRelative') }}</h3>
      <div class="group__body" style="--sep-inset: 58px">
        <button
          v-for="a in ADD"
          :key="a.relation"
          class="row-item"
          :disabled="a.disabled"
          @click="emit('add', a.relation)"
        >
          <span class="row-item__icon" :style="{ background: a.color }"><AppIcon :name="a.icon" :size="18" :stroke="2" /></span>
          <span class="row-item__body">
            <span class="row-item__title">{{ t(ADD_LABEL[a.relation]) }}</span>
            <span v-if="a.disabled && a.hint" class="row-item__subtitle">{{ a.hint }}</span>
          </span>
          <AppIcon name="plus" :size="18" class="row-item__chevron" />
        </button>
      </div>
    </section>

    <section class="group">
      <h3 class="group__header">{{ t('person.family') }}</h3>
      <p v-if="!groups.length" class="panel__empty">{{ t('person.noRelatives') }}</p>
      <div v-for="g in groups" :key="g.key" class="family-group">
        <h4 class="family-group__title">{{ t(`person.${g.key}`) }}</h4>
        <div class="group__body" style="--sep-inset: 62px">
          <div v-for="r in g.items" :key="r.person.id" class="row-item family-row">
            <button class="family-row__main" @click="emit('select', r.person.id)">
              <UserAvatar :name="fullName(r.person)" :src="r.person.photoUrl" :size="34" />
              <span class="row-item__body">
                <span class="row-item__title">{{ fullName(r.person) }}</span>
                <span v-if="r.union" class="row-item__subtitle" >{{ unionText(r.union, r.person) }}</span>
                <span v-else-if="r.person.description" class="row-item__subtitle">{{ r.person.description }}</span>
              </span>
            </button>
            <button
              v-if="canEdit && r.union && ownRel(r.relId)"
              class="icon-btn icon-btn--sm"
              :aria-label="`${t('union.title')}: ${fullName(r.person)}`"
              :title="t('union.title')"
              @click="emit('edit-union', r)"
            >
              <AppIcon name="pencil" :size="15" :stroke="2" />
            </button>
            <button
              v-if="canEdit && g.removable && ownRel(r.relId)"
              class="icon-btn icon-btn--sm unlink"
              :aria-label="`${t('person.unlink')}: ${fullName(r.person)}`"
              :title="t('person.unlink')"
              @click="emit('unlink', r)"
            >
              <AppIcon name="minus" :size="14" :stroke="3" />
            </button>
            <AppIcon v-else name="chevronRight" :size="16" class="row-item__chevron" />
          </div>
        </div>
      </div>
    </section>

    <section v-if="canEdit && !source" class="group">
      <div class="group__body">
        <button class="row-item row-item--danger row-item--center" @click="emit('delete')">
          <AppIcon name="trash" :size="18" />
          {{ t('person.deleteFromTree') }}
        </button>
      </div>
    </section>
  </aside>
</template>

<style scoped>
/* Persona que viene de un árbol combinado */
.from-source {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 16px;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--c-primary-soft);
  color: var(--c-text);
  font-size: 0.875rem;
  line-height: 1.35;
}
.from-source > .icon {
  color: var(--c-primary);
  flex-shrink: 0;
}
.from-source > span {
  flex: 1;
  min-width: 0;
}
.from-source__hint {
  display: block;
  font-size: 0.75rem;
  color: var(--c-muted);
}
.panel {
  position: relative;
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 22px 16px 24px;
}
.panel__drag {
  display: none;
}
.panel__close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 1;
}
.panel__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
  padding: 6px 8px 0;
}
.panel__photo {
  width: 104px;
  height: 104px;
  margin-bottom: 8px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  font-size: 2.4rem;
  font-weight: 600;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
}
.panel__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.panel__name {
  margin: 0;
  font-size: 1.5rem;
  word-break: break-word;
}
.panel__facts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: 2px;
}
.badge-deceased {
  background: var(--c-fill);
  color: var(--c-text);
}
.panel__desc {
  margin: 4px 0 0;
  font-size: 0.9375rem;
  white-space: pre-line;
  line-height: 1.45;
}
.quick {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 20px 0 26px;
}
.quick__btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px;
  border: none;
  border-radius: var(--radius);
  background: var(--c-surface);
  color: var(--c-primary);
  font: inherit;
  font-size: 0.75rem;
  font-weight: 500;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  transition: background-color 0.2s, transform 0.15s var(--ease);
}
.quick__btn:hover:not(:disabled) {
  background: var(--c-primary-soft);
}
.quick__btn:active:not(:disabled) {
  transform: scale(0.96);
}
.quick__btn:disabled {
  opacity: 0.4;
  cursor: default;
}
.quick__icon {
  display: grid;
  place-items: center;
}
.group {
  margin-bottom: 22px;
}
.group__header {
  margin: 0;
  font-weight: 500;
}
.row-item:disabled {
  opacity: 0.45;
  cursor: default;
}
.row-item:disabled:hover {
  background: transparent;
}
.family-group + .family-group {
  margin-top: 14px;
}
.family-group__title {
  margin: 0 0 6px;
  padding: 0 16px;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--c-label-3);
}
.family-row {
  padding: 0 8px 0 0;
}
.family-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 0 8px 16px;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.family-row:hover {
  background: var(--c-fill);
}
.unlink {
  width: 26px;
  height: 26px;
  background: var(--c-danger);
  color: #fff;
}
.unlink:hover {
  background: var(--c-danger);
  opacity: 0.85;
}
.panel__empty {
  margin: 0;
  padding: 0 16px;
  font-size: 0.875rem;
  color: var(--c-muted);
}
@media (max-width: 767px) {
  .panel {
    padding-top: 26px;
  }
  /* Zona para arrastrar la hoja (medio / grande / cerrar) */
  .panel__drag {
    position: sticky;
    top: -26px;
    z-index: 2;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    height: 30px;
    margin: -26px -16px -4px;
    padding-top: 8px;
    touch-action: none;
    cursor: grab;
  }
  .panel__grabber {
    width: 36px;
    height: 5px;
    border-radius: 3px;
    background: var(--c-fill-2);
  }
  .panel__photo {
    width: 84px;
    height: 84px;
    font-size: 2rem;
  }
  .panel__name {
    font-size: 1.375rem;
  }
}
</style>
