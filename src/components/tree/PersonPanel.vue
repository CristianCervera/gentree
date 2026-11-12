<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { assetUrl } from '@/api/http.js';
import { getRelatives, initials } from '@/utils/family.js';

const props = defineProps({
  person: { type: Object, required: true },
  persons: { type: Array, required: true },
  relationships: { type: Array, required: true },
  isRoot: Boolean,
  canEdit: Boolean,
});
const emit = defineEmits(['close', 'select', 'edit', 'add', 'link', 'unlink', 'make-root', 'delete']);

const { t } = useI18n();
const relatives = computed(() => getRelatives(props.person.id, props.persons, props.relationships));
const photo = computed(() => assetUrl(props.person.photoUrl));

const groups = computed(() => [
  { key: 'parents', items: relatives.value.parents, removable: true },
  { key: 'partners', items: relatives.value.partners, removable: true },
  { key: 'children', items: relatives.value.children, removable: true },
  { key: 'siblings', items: relatives.value.siblings, removable: false },
]);
const hasRelatives = computed(() => groups.value.some((g) => g.items.length));
</script>

<template>
  <aside class="panel">
    <button class="icon-btn panel__close" :aria-label="t('common.close')" @click="emit('close')">✕</button>
    <div class="panel__photo">
      <img v-if="photo" :src="photo" :alt="person.name" />
      <span v-else>{{ initials(person.name) }}</span>
    </div>
    <h2 class="panel__name">{{ person.name }}</h2>
    <div v-if="isRoot" class="panel__root"><span class="badge badge-accent">★ {{ t('editor.rootPerson') }}</span></div>
    <p v-if="person.description" class="panel__desc">{{ person.description }}</p>
    <p v-else class="panel__desc muted">{{ t('person.noDescription') }}</p>

    <div v-if="canEdit" class="panel__actions">
      <button class="btn btn-sm" @click="emit('edit')">✎ {{ t('common.edit') }}</button>
      <button v-if="!isRoot" class="btn btn-sm" @click="emit('make-root')">★ {{ t('person.makeRoot') }}</button>
      <button class="btn btn-sm btn-danger" @click="emit('delete')">{{ t('common.delete') }}</button>
    </div>

    <section v-if="canEdit" class="panel__section">
      <h3>{{ t('person.addRelative') }}</h3>
      <div class="add-grid">
        <button class="btn btn-sm" @click="emit('add', 'parent')" :disabled="relatives.parents.length >= 2">＋ {{ t('person.addParent') }}</button>
        <button class="btn btn-sm" @click="emit('add', 'partner')">＋ {{ t('person.addPartner') }}</button>
        <button class="btn btn-sm" @click="emit('add', 'child')">＋ {{ t('person.addChild') }}</button>
        <button
          class="btn btn-sm"
          @click="emit('add', 'sibling')"
          :disabled="!relatives.parents.length"
          :title="relatives.parents.length ? '' : t('person.needParent')"
        >
          ＋ {{ t('person.addSibling') }}
        </button>
      </div>
      <button class="btn btn-sm btn-ghost link-btn" @click="emit('link')">⇄ {{ t('person.linkExisting') }}</button>
    </section>

    <section class="panel__section">
      <h3>{{ t('person.family') }}</h3>
      <p v-if="!hasRelatives" class="muted small">{{ t('person.noRelatives') }}</p>
      <template v-for="g in groups" :key="g.key">
        <div v-if="g.items.length" class="rel-group">
          <span class="label">{{ t(`person.${g.key}`) }}</span>
          <ul>
            <li v-for="r in g.items" :key="r.person.id">
              <button class="rel" @click="emit('select', r.person.id)">
                <span class="rel__dot">{{ initials(r.person.name) }}</span>
                {{ r.person.name }}
              </button>
              <button
                v-if="canEdit && g.removable"
                class="icon-btn"
                :title="t('person.unlink')"
                @click="emit('unlink', r)"
              >
                ✕
              </button>
            </li>
          </ul>
        </div>
      </template>
    </section>
  </aside>
</template>

<style scoped>
.panel {
  position: relative;
  padding: 24px 20px;
  overflow-y: auto;
  height: 100%;
}
.panel__close {
  position: absolute;
  top: 10px;
  right: 10px;
}
.panel__photo {
  width: 120px;
  height: 120px;
  margin: 0 auto 14px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--c-surface-2);
  font-size: 2.4rem;
  font-weight: 700;
  color: var(--c-muted);
}
.panel__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.panel__name {
  text-align: center;
  margin-bottom: 6px;
  word-break: break-word;
}
.panel__root {
  text-align: center;
  margin-bottom: 8px;
}
.panel__desc {
  white-space: pre-line;
  font-size: 0.93rem;
  text-align: center;
}
.panel__actions {
  display: flex;
  gap: 6px;
  justify-content: center;
  flex-wrap: wrap;
  margin: 12px 0 4px;
}
.panel__section {
  border-top: 1px solid var(--c-border);
  margin-top: 18px;
  padding-top: 16px;
}
.add-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.link-btn {
  width: 100%;
  margin-top: 6px;
}
.rel-group {
  margin-bottom: 12px;
}
.rel-group ul {
  list-style: none;
  margin: 4px 0 0;
  padding: 0;
}
.rel-group li {
  display: flex;
  align-items: center;
}
.rel {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  padding: 5px 6px;
  border-radius: 6px;
  cursor: pointer;
}
.rel:hover {
  background: var(--c-surface-2);
}
.rel__dot {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--c-primary-soft);
  color: var(--c-primary);
  display: grid;
  place-items: center;
  font-size: 0.7rem;
  font-weight: 700;
  flex-shrink: 0;
}
@media (max-width: 760px) {
  .panel__photo {
    width: 84px;
    height: 84px;
    font-size: 1.8rem;
  }
}
.small {
  font-size: 0.88rem;
}
</style>
