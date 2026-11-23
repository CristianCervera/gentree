<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import AppIcon from '@/components/AppIcon.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';

/**
 * Historial de cambios del árbol: quién hizo cada cambio, qué hizo y cuándo.
 * Los nombres son los que tenían las personas en ese momento (se leen bien aunque luego se borren).
 */
const props = defineProps({
  treeId: { type: String, required: true },
  // Personas que siguen en el árbol: al pulsar una entrada se va a esa persona
  persons: { type: Array, default: () => [] },
});
const emit = defineEmits(['close', 'select']);
const { t, locale } = useI18n();

const items = ref([]);
const nextBefore = ref(null);
const loading = ref(false);
const error = ref('');

async function fetchPage(before) {
  loading.value = true;
  error.value = '';
  try {
    const res = await treesApi.activity(props.treeId, { limit: 40, ...(before && { before }) });
    items.value = before ? [...items.value, ...res.items] : res.items;
    nextBefore.value = res.nextBefore;
  } catch (e) {
    error.value = errorMessage(e, t('history.loadFailed'));
  } finally {
    loading.value = false;
  }
}
onMounted(() => fetchPage());

/* ---------- Texto de cada acción ---------- */
const list = (arr) => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(arr);
const n = (ref) => ref?.name || t('history.someone');

function describe(item) {
  const d = item.data || {};
  switch (item.action) {
    case 'tree.created':
      return d.sources?.length
        ? t('history.treeCreatedCombined', { name: d.name, trees: list(d.sources.map((s) => `«${s.name}»`)) })
        : t('history.treeCreated', { name: d.name });
    case 'tree.renamed':
      return t('history.treeRenamed', { from: d.from, to: d.to });
    case 'tree.description':
      return t('history.treeDescription');
    case 'tree.root':
      return d.person ? t('history.treeRoot', { person: n(d.person) }) : t('history.treeRootCleared');
    case 'person.added': {
      if (!d.relation) return t('history.personAdded', { person: n(d.person) });
      const relative = d.otherParent ? list([n(d.relative), n(d.otherParent)]) : n(d.relative);
      return t(`history.personAddedAs.${d.relation}`, { person: n(d.person), relative });
    }
    case 'person.updated': {
      const fields = (d.fields || []).filter((f) => f !== 'name').map((f) => t(`history.fields.${f}`));
      const parts = [];
      if (d.fields?.includes('name')) parts.push(t('history.personRenamed', { from: d.from, to: n(d.person) }));
      if (fields.length) parts.push(t('history.personUpdated', { fields: list(fields), person: n(d.person) }));
      if (!parts.length) parts.push(t('history.personTouched', { person: n(d.person) }));
      let text = parts.join(t('history.and'));
      if (d.surnames) text += t('history.surnamesToo', { n: d.surnames }, d.surnames);
      return text;
    }
    case 'person.deleted':
      return t('history.personDeleted', { person: n(d.person) });
    case 'relationship.added': {
      const base = t(`history.relAdded.${d.type}`, { a: n(d.a), b: n(d.b) });
      return d.marriageDate ? `${base} (${t('history.union.married', { year: d.marriageDate.slice(0, 4) })})` : base;
    }
    case 'relationship.updated': {
      const details = [];
      if (d.status === 'ex') details.push(t('history.union.ex'));
      if (d.marriageDate) details.push(t('history.union.married', { year: d.marriageDate.slice(0, 4) }));
      if (d.divorceDate) details.push(t('history.union.divorced', { year: d.divorceDate.slice(0, 4) }));
      const base = t('history.relUpdated', { a: n(d.a), b: n(d.b) });
      return details.length ? `${base} (${details.join(', ')})` : base;
    }
    case 'relationship.removed':
      return t(`history.relRemoved.${d.type}`, { a: n(d.a), b: n(d.b) });
    case 'share.added':
      return t('history.shareAdded', { name: n(d.user), role: t(`trees.roles.${d.role}`) });
    case 'share.removed':
      return t('history.shareRemoved', { name: n(d.user) });
    case 'share.left':
      return t('history.shareLeft');
    case 'invite.created':
      return t('history.inviteCreated', { role: t(`trees.roles.${d.role}`) });
    case 'invite.revoked':
      return t('history.inviteRevoked');
    case 'invite.accepted':
      return t('history.inviteAccepted', { role: t(`trees.roles.${d.role}`) });
    case 'source.added':
      return t('history.sourceAdded', { tree: n(d.tree) });
    case 'source.removed':
      return t('history.sourceRemoved', { tree: n(d.tree) });
    case 'layout.reset':
      return t('history.layoutReset');
    default:
      return t('history.other');
  }
}

/* Icono y color según el tipo de cambio */
const KIND = {
  person: { icon: 'person', color: '#0A84FF' },
  relationship: { icon: 'heart', color: '#FF375F' },
  tree: { icon: 'tree', color: '#30B0C7' },
  share: { icon: 'share', color: '#AF52DE' },
  invite: { icon: 'link', color: '#AF52DE' },
  source: { icon: 'link', color: '#FF9F0A' },
  layout: { icon: 'autoLayout', color: '#8E8E93' },
};
const kindOf = (item) => {
  const k = KIND[item.action.split('.')[0]] || KIND.layout;
  if (item.action.endsWith('.deleted') || item.action.endsWith('.removed')) return { icon: 'trash', color: '#FF3B30' };
  if (item.action === 'relationship.added' && item.data?.type !== 'partner') return { icon: 'people', color: k.color };
  return k;
};

/** Persona a la que lleva la entrada (si sigue en el árbol). */
const alive = computed(() => new Set(props.persons.map((p) => p.id)));
function targetOf(item) {
  const d = item.data || {};
  const id = d.person?.id || d.b?.id || d.a?.id;
  return id && alive.value.has(id) && !item.action.endsWith('deleted') ? id : null;
}

/* Agrupado por días: «Hoy», «Ayer» o la fecha */
const dayKey = (iso) => new Date(iso).toDateString();
function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return t('history.today');
  if (d.toDateString() === yesterday.toDateString()) return t('history.yesterday');
  return d.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}
const groups = computed(() => {
  const out = [];
  for (const item of items.value) {
    const key = dayKey(item.createdAt);
    if (out.at(-1)?.key !== key) out.push({ key, label: dayLabel(item.createdAt), items: [] });
    out.at(-1).items.push(item);
  }
  return out;
});
const time = (iso) => new Date(iso).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' });
const fullTime = (iso) => new Date(iso).toLocaleString(locale.value, { dateStyle: 'long', timeStyle: 'short' });
</script>

<template>
  <BaseModal :title="t('history.title')" width="560px" @close="emit('close')">
    <p class="intro">{{ t('history.intro') }}</p>
    <div v-if="error" class="form-error">{{ error }}</div>
    <p v-if="!loading && !error && !items.length" class="empty">{{ t('history.empty') }}</p>

    <section v-for="g in groups" :key="g.key" class="group">
      <h3 class="group__header day">{{ g.label }}</h3>
      <ol class="group__body entries">
        <li v-for="item in g.items" :key="item.id">
          <component
            :is="targetOf(item) ? 'button' : 'div'"
            class="row-item entry"
            :type="targetOf(item) ? 'button' : undefined"
            @click="targetOf(item) && emit('select', targetOf(item))"
          >
            <span class="entry__avatar">
              <UserAvatar :name="item.user?.displayName || '?'" :src="item.user?.avatarUrl" :size="34" />
              <span class="entry__kind" :style="{ background: kindOf(item).color }" aria-hidden="true">
                <AppIcon :name="kindOf(item).icon" :size="11" :stroke="2.6" />
              </span>
            </span>
            <span class="row-item__body">
              <span class="entry__text">
                <strong>{{ item.user?.displayName || t('history.deletedUser') }}</strong> {{ describe(item) }}
              </span>
              <time class="row-item__subtitle" :datetime="item.createdAt" :title="fullTime(item.createdAt)">{{ time(item.createdAt) }}</time>
            </span>
            <AppIcon v-if="targetOf(item)" name="chevronRight" :size="16" class="row-item__chevron" />
          </component>
        </li>
      </ol>
    </section>

    <div v-if="loading" class="loading"><span class="spinner" /></div>
    <button v-else-if="nextBefore" class="btn btn-tinted btn-block" @click="fetchPage(nextBefore)">{{ t('history.more') }}</button>
  </BaseModal>
</template>

<style scoped>
.intro {
  margin: 0 0 18px;
  color: var(--c-muted);
  font-size: 0.9375rem;
}
.empty {
  padding: 24px 0;
  text-align: center;
  color: var(--c-muted);
}
.day::first-letter {
  text-transform: uppercase;
}
.entries {
  margin: 0;
  padding: 0;
  list-style: none;
}
.entries li + li .entry::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: 62px;
  height: 1px;
  background: var(--c-border);
  transform: scaleY(0.6);
}
.entry {
  align-items: flex-start;
  padding-top: 10px;
  padding-bottom: 10px;
}
.entry__avatar {
  position: relative;
  flex-shrink: 0;
  margin-right: 4px;
}
.entry__kind {
  position: absolute;
  right: -7px;
  bottom: -5px;
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  color: #fff;
  box-shadow: 0 0 0 2px var(--c-surface);
}
.entry__text {
  font-size: 0.9375rem;
  line-height: 1.4;
  white-space: normal;
}
.entry__text strong {
  font-weight: 600;
}
.row-item__body {
  gap: 2px;
}
.row-item__chevron {
  align-self: center;
}
.loading {
  display: grid;
  place-items: center;
  padding: 16px;
}
</style>
