<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { onSocket } from '@/services/socket.js';
import { confirmDialog } from '@/services/confirm.js';
import CreateTreeDialog from '@/components/CreateTreeDialog.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import AppIcon from '@/components/AppIcon.vue';

const { t, locale } = useI18n();
const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const owned = ref([]);
const shared = ref([]);
const loading = ref(true);
const creating = ref(false);

// Portadas: degradados de una paleta cuidada, estables para cada árbol
const COVERS = [
  ['#43E0A0', '#0A6B60'],
  ['#5AC8FA', '#0A64C2'],
  ['#A78BFA', '#5B3FD1'],
  ['#FFB35C', '#E0661B'],
  ['#FF8FA3', '#D1335B'],
  ['#64D2C8', '#11807A'],
];
const hashIndex = (id) => {
  // FNV-1a: cada árbol tiene un color estable
  let h = 0x811c9dc5;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h % COVERS.length;
};
/** Asigna portadas a una lista evitando que dos tarjetas seguidas repitan color. */
function coversFor(list) {
  const out = {};
  let prev = -1;
  for (const tree of list) {
    let i = hashIndex(tree.id);
    if (i === prev) i = (i + 1) % COVERS.length;
    const [a, b] = COVERS[i];
    out[tree.id] = { background: `linear-gradient(135deg, ${a}, ${b})` };
    prev = i;
  }
  return out;
}
const ownedCovers = computed(() => coversFor(owned.value));
const sharedCovers = computed(() => coversFor(shared.value));

async function load() {
  try {
    const res = await treesApi.list();
    owned.value = res.owned;
    shared.value = res.shared;
  } catch (e) {
    toast.error(errorMessage(e, t('trees.loadFailed')));
  } finally {
    loading.value = false;
  }
}

function onCreated(tree) {
  creating.value = false;
  router.push(`/trees/${tree.id}`);
}

async function removeTree(tree) {
  const ok = await confirmDialog({
    title: t('trees.confirmDeleteTitle', { name: tree.name }),
    message: t('trees.confirmDeleteText'),
    confirmLabel: t('common.delete'),
    destructive: true,
  });
  if (!ok) return;
  try {
    await treesApi.remove(tree.id);
    owned.value = owned.value.filter((x) => x.id !== tree.id);
    toast.success(t('trees.deleted'));
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

async function leaveTree(tree) {
  const ok = await confirmDialog({
    title: t('trees.confirmLeaveTitle', { name: tree.name }),
    message: t('trees.confirmLeaveText'),
    confirmLabel: t('trees.leave'),
    destructive: true,
  });
  if (!ok) return;
  try {
    await treesApi.unshare(tree.id, auth.user.id);
    shared.value = shared.value.filter((x) => x.id !== tree.id);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

const fmtDate = (d) => new Date(d).toLocaleDateString(locale.value, { day: 'numeric', month: 'short', year: 'numeric' });

const offs = [onSocket('tree:shared', load), onSocket('tree:removed', load)];
onMounted(load);
onBeforeUnmount(() => offs.forEach((off) => off()));

/** «12 personas» o, en un árbol combinado, «Combina 2 árboles · 1 persona propia» */
function countText(tree) {
  if (!tree.sourceCount) return t('common.persons', tree.personCount);
  return `${t('combine.combines', tree.sourceCount)} · ${t('combine.ownPersons', tree.personCount)}`;
}
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h1>{{ t('trees.title') }}</h1>
        <p class="muted">{{ t('trees.subtitle') }}</p>
      </div>
      <span class="spacer" />
      <button class="btn btn-primary btn-pill new-btn" @click="creating = true">
        <AppIcon name="plus" :size="18" :stroke="2.4" />
        {{ t('trees.new') }}
      </button>
    </header>

    <div v-if="loading" class="grid" aria-busy="true">
      <div v-for="n in 3" :key="n" class="skeleton tree-skeleton" />
    </div>

    <template v-else>
      <section v-if="!owned.length" class="empty-state card">
        <div class="empty-state__art" aria-hidden="true"><AppIcon name="tree" :size="44" :stroke="1.6" /></div>
        <h2>{{ t('trees.emptyTitle') }}</h2>
        <p class="muted">{{ t('trees.emptyText') }}</p>
        <button class="btn btn-primary btn-lg btn-pill" @click="creating = true">{{ t('trees.createFirst') }}</button>
      </section>

      <div v-else class="grid">
        <article v-for="tree in owned" :key="tree.id" class="tree-card">
          <RouterLink :to="`/trees/${tree.id}`" class="tree-card__link">
            <div class="tree-card__cover" :style="ownedCovers[tree.id]">
              <AppIcon name="tree" :size="40" :stroke="1.5" class="tree-card__glyph" />
              <span class="tree-card__chip" :title="tree.sourceCount ? t('combine.combines', tree.sourceCount) : undefined">
                <AppIcon :name="tree.sourceCount ? 'link' : 'people'" :size="14" :stroke="2" />
                {{ tree.sourceCount || tree.personCount }}
              </span>
            </div>
            <div class="tree-card__body">
              <h3 class="tree-card__title">{{ tree.name }}</h3>
              <p class="tree-card__desc">{{ tree.description || countText(tree) }}</p>
              <p v-if="tree.sourceCount && tree.description" class="tree-card__meta">{{ t('combine.combines', tree.sourceCount) }}</p>
              <p class="tree-card__meta">{{ t('trees.updated', { date: fmtDate(tree.updatedAt) }) }}</p>
            </div>
          </RouterLink>
          <button class="glass-btn tree-card__del" :aria-label="t('trees.deleteTree')" :title="t('trees.deleteTree')" @click="removeTree(tree)">
            <AppIcon name="trash" :size="17" />
          </button>
        </article>
        <button class="tree-card tree-card--add" @click="creating = true">
          <span class="tree-card--add__icon"><AppIcon name="plus" :size="26" :stroke="2" /></span>
          <span>{{ t('trees.new') }}</span>
        </button>
      </div>

      <section class="shared">
        <h2 class="section-title">{{ t('trees.shared') }}</h2>
        <p v-if="!shared.length" class="muted shared__empty">{{ t('trees.sharedEmpty') }}</p>
        <div v-else class="grid">
          <article v-for="tree in shared" :key="tree.id" class="tree-card">
            <RouterLink :to="`/trees/${tree.id}`" class="tree-card__link">
              <div class="tree-card__cover" :style="sharedCovers[tree.id]">
                <AppIcon name="tree" :size="40" :stroke="1.5" class="tree-card__glyph" />
                <span class="tree-card__chip">
                  <AppIcon :name="tree.role === 'editor' ? 'pencil' : 'eye'" :size="14" :stroke="2" />
                  {{ t(`trees.roles.${tree.role}`) }}
                </span>
              </div>
              <div class="tree-card__body">
                <h3 class="tree-card__title">{{ tree.name }}</h3>
                <p class="tree-card__owner">
                  <UserAvatar :name="tree.owner.displayName" :src="tree.owner.avatarUrl" :size="22" />
                  <span>{{ tree.owner.displayName }}</span>
                </p>
                <p class="tree-card__meta">{{ countText(tree) }}</p>
              </div>
            </RouterLink>
            <div class="tree-card__actions">
              <RouterLink :to="`/messages/${tree.owner.id}`" class="btn btn-sm btn-tinted">
                <AppIcon name="chat" :size="16" />
                {{ t('trees.write') }}
              </RouterLink>
              <button class="btn btn-sm btn-plain leave-btn" @click="leaveTree(tree)">{{ t('trees.leave') }}</button>
            </div>
          </article>
        </div>
      </section>
    </template>

    <CreateTreeDialog v-if="creating" @close="creating = false" @created="onCreated" />
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 20px;
}
.section-title {
  margin: 48px 0 16px;
}
.shared__empty {
  margin: 0;
}
.tree-skeleton {
  height: 252px;
}
.tree-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-lg);
  background: var(--c-surface);
  box-shadow: var(--shadow);
  overflow: hidden;
  transition: transform 0.3s var(--ease), box-shadow 0.3s var(--ease);
}
.tree-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-lg);
}
.tree-card:active {
  transform: scale(0.985);
}
.tree-card__link {
  display: flex;
  flex-direction: column;
  flex: 1;
  color: inherit;
  text-decoration: none;
}
.tree-card__link:hover {
  text-decoration: none;
}
.tree-card__cover {
  position: relative;
  height: 128px;
  display: grid;
  place-items: center;
}
.tree-card__glyph {
  color: rgba(255, 255, 255, 0.92);
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.18));
}
.tree-card__chip {
  position: absolute;
  left: 12px;
  bottom: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.22);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
}
.tree-card__body {
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.tree-card__title {
  margin: 0;
  font-size: 1.0625rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tree-card__desc {
  margin: 0;
  color: var(--c-muted);
  font-size: 0.875rem;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 2.6em;
}
@media (max-width: 767px) {
  .tree-card__desc {
    -webkit-line-clamp: 1;
    line-clamp: 1;
    min-height: 0;
  }
}
.tree-card__meta {
  margin: 6px 0 0;
  color: var(--c-label-3);
  font-size: 0.75rem;
}
.tree-card__owner {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 0;
  color: var(--c-muted);
  font-size: 0.875rem;
  min-width: 0;
}
.tree-card__owner span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tree-card__actions {
  display: flex;
  gap: 8px;
  padding: 0 16px 16px;
}
.leave-btn {
  --btn-fg: var(--c-danger);
  margin-left: auto;
}
.glass-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.24);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  color: #fff;
  cursor: pointer;
  transition: opacity 0.2s, background-color 0.2s;
}
.glass-btn:hover {
  background: rgba(0, 0, 0, 0.4);
}
.tree-card__del {
  position: absolute;
  top: 10px;
  right: 10px;
  opacity: 0;
}
.tree-card:hover .tree-card__del,
.tree-card__del:focus-visible {
  opacity: 1;
}
.tree-card--add {
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 252px;
  border: 2px dashed var(--c-border-strong);
  background: transparent;
  box-shadow: none;
  color: var(--c-primary);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.tree-card--add:hover {
  background: var(--c-primary-soft);
  box-shadow: none;
}
.tree-card--add__icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--c-primary-soft);
}
.empty-state {
  max-width: 520px;
  margin: 24px auto 0;
  padding: 44px 28px;
  text-align: center;
}
.empty-state__art {
  display: inline-grid;
  place-items: center;
  width: 88px;
  height: 88px;
  margin-bottom: 18px;
  border-radius: 24px;
  background: var(--c-primary-soft);
  color: var(--c-primary);
}
.empty-state p {
  margin-bottom: 24px;
}
@media (hover: none) {
  .tree-card__del {
    opacity: 1;
  }
  .tree-card:hover {
    transform: none;
    box-shadow: var(--shadow);
  }
}
@media (max-width: 767px) {
  /* En iOS la acción principal va arriba a la derecha, sobre el título grande */
  .new-btn {
    position: absolute;
    top: 0;
    right: 0;
    min-height: 34px;
    padding: 0 14px;
    font-size: 0.9375rem;
  }
  .page-header {
    position: relative;
    padding-top: 44px;
  }
  .grid {
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .tree-card__cover {
    height: 96px;
  }
  .tree-card__actions {
    flex-wrap: wrap;
    padding: 0 12px 12px;
  }
  .tree-card__actions .btn {
    flex: 1;
  }
  .leave-btn {
    margin-left: 0;
  }
  .tree-card__body {
    padding: 12px 12px 14px;
  }
  .tree-card--add,
  .tree-skeleton {
    min-height: 200px;
    height: auto;
  }
}
@media (max-width: 380px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
