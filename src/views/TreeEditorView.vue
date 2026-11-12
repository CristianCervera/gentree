<script setup>
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { VueFlow } from '@vue-flow/core';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useToastStore } from '@/stores/toast.js';
import { onSocket } from '@/services/socket.js';
import { getRelatives, layoutFamily, PERSON_H, PERSON_W } from '@/utils/family.js';
import PersonNode from '@/components/tree/PersonNode.vue';
import UnionNode from '@/components/tree/UnionNode.vue';
import PersonPanel from '@/components/tree/PersonPanel.vue';
import PersonFormDialog from '@/components/tree/PersonFormDialog.vue';
import LinkDialog from '@/components/tree/LinkDialog.vue';
import ShareDialog from '@/components/tree/ShareDialog.vue';
import TreeSettingsDialog from '@/components/tree/TreeSettingsDialog.vue';
import UserAvatar from '@/components/UserAvatar.vue';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const tree = ref(null);
const persons = ref([]);
const relationships = ref([]);
const loading = ref(true);
const loadError = ref('');
const selectedId = ref(null);
const flow = shallowRef(null);

// Diálogos
const personDialog = ref(null); // { person } | { relation, relative, partners } | {}
const linkOpen = ref(false);
const shareOpen = ref(false);
const settingsOpen = ref(false);

const treeId = computed(() => route.params.id);
const canEdit = computed(() => tree.value && tree.value.role !== 'viewer');
const selected = computed(() => persons.value.find((p) => p.id === selectedId.value) || null);

const ROLE_LABEL = { owner: 'Propietario', editor: 'Puede editar', viewer: 'Solo lectura' };

const layout = computed(() => layoutFamily(persons.value, relationships.value, { rootId: tree.value?.rootPersonId }));
const nodes = computed(() =>
  layout.value.nodes.map((n) =>
    n.type === 'person' ? { ...n, data: { ...n.data, isSelected: n.id === selectedId.value } } : n,
  ),
);

async function load({ silent = false } = {}) {
  if (!silent) loading.value = true;
  try {
    const res = await treesApi.get(treeId.value);
    tree.value = res.tree;
    persons.value = res.persons;
    relationships.value = res.relationships;
    loadError.value = '';
    if (selectedId.value && !res.persons.some((p) => p.id === selectedId.value)) selectedId.value = null;
  } catch (e) {
    loadError.value = errorMessage(e, 'No se pudo cargar el árbol');
  } finally {
    loading.value = false;
  }
}

function centerOn(personId, zoom) {
  const node = layout.value.nodes.find((n) => n.id === personId);
  if (!node || !flow.value) return;
  flow.value.setCenter(node.position.x + PERSON_W / 2, node.position.y + PERSON_H / 2, {
    zoom: zoom ?? Math.max(flow.value.getViewport().zoom, 0.8),
    duration: 400,
  });
}

function onInit(instance) {
  flow.value = instance;
  fitAll(0);
}

function fitAll(duration = 300) {
  nextTick(() => flow.value?.fitView({ padding: 0.2, maxZoom: 1, duration }));
}

function select(id, { center = false } = {}) {
  selectedId.value = id;
  if (center) centerOn(id);
}

const isNarrow = () => window.matchMedia('(max-width: 760px)').matches;

function onNodeClick({ node }) {
  // En móvil la ficha ocupa la mitad inferior: centramos la persona para que siga visible
  if (node.type === 'person') select(node.id, { center: isNarrow() });
}

/* ---------- Acciones ---------- */

function openAdd(relation) {
  const relative = selected.value;
  const partners = getRelatives(relative.id, persons.value, relationships.value).partners.map((r) => r.person);
  personDialog.value = { relation, relative, partners };
}

async function onPersonSaved(person) {
  const isNew = !personDialog.value?.person;
  personDialog.value = null;
  await load({ silent: true });
  if (isNew) {
    toast.success(`${person.name} añadido al árbol`);
    await nextTick();
    select(person.id, { center: true });
  }
}

async function onLinkSaved() {
  linkOpen.value = false;
  await load({ silent: true });
  toast.success('Relación creada');
}

async function unlink(rel) {
  try {
    await treesApi.removeRelationship(treeId.value, rel.relId);
    await load({ silent: true });
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

async function makeRoot() {
  try {
    await treesApi.update(treeId.value, { rootPersonId: selectedId.value });
    tree.value.rootPersonId = selectedId.value;
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

async function deletePerson() {
  const p = selected.value;
  if (!confirm(`¿Eliminar a ${p.name} del árbol? También se borrarán sus relaciones.`)) return;
  try {
    await treesApi.removePerson(treeId.value, p.id);
    selectedId.value = null;
    await load({ silent: true });
    toast.success(`${p.name} eliminado`);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

async function onSettingsSaved() {
  settingsOpen.value = false;
  await load({ silent: true });
}

function onTreeDeleted() {
  settingsOpen.value = false;
  toast.success('Árbol eliminado');
  router.push('/trees');
}

/* ---------- Tiempo real ---------- */
const offs = [
  onSocket('tree:changed', ({ treeId: id }) => {
    if (id === treeId.value) load({ silent: true });
  }),
  onSocket('tree:removed', ({ treeId: id }) => {
    if (id === treeId.value) {
      toast.error('Ya no tienes acceso a este árbol');
      router.push('/trees');
    }
  }),
];
onBeforeUnmount(() => offs.forEach((off) => off()));

watch(
  treeId,
  async () => {
    selectedId.value = null;
    await load();
    fitAll(0);
  },
  { immediate: true },
);
</script>

<template>
  <div class="editor">
    <div v-if="loading" class="editor__state muted">Cargando árbol…</div>
    <div v-else-if="loadError" class="editor__state">
      <h2>{{ loadError }}</h2>
      <RouterLink to="/trees" class="btn">Volver a mis árboles</RouterLink>
    </div>

    <template v-else>
      <header class="toolbar">
        <RouterLink to="/trees" class="icon-btn" title="Volver">←</RouterLink>
        <div class="toolbar__title">
          <h1>{{ tree.name }}</h1>
          <div class="row toolbar__meta">
            <span class="badge" :class="{ 'badge-primary': tree.role !== 'viewer' }">{{ ROLE_LABEL[tree.role] }}</span>
            <template v-if="tree.role !== 'owner'">
              <UserAvatar :name="tree.owner.displayName" :src="tree.owner.avatarUrl" :size="18" />
              <span class="muted">de {{ tree.owner.displayName }}</span>
            </template>
            <span class="muted hide-sm">· {{ persons.length }} {{ persons.length === 1 ? 'persona' : 'personas' }}</span>
          </div>
        </div>
        <span class="spacer" />
        <button class="btn btn-sm" title="Ver todo el árbol" @click="fitAll()">⤢ <span class="hide-sm">Ver todo</span></button>
        <button v-if="canEdit" class="btn btn-sm" @click="personDialog = {}">＋ <span class="hide-sm">Persona</span></button>
        <button v-if="canEdit" class="btn btn-sm" title="Ajustes" @click="settingsOpen = true">⚙</button>
        <button v-if="tree.role === 'owner'" class="btn btn-sm btn-primary" @click="shareOpen = true">Compartir</button>
      </header>

      <div class="workspace" :class="{ 'workspace--panel': selected }">
        <div class="canvas">
          <VueFlow
            :nodes="nodes"
            :edges="layout.edges"
            :nodes-draggable="false"
            :nodes-connectable="false"
            :elements-selectable="false"
            :min-zoom="0.1"
            :max-zoom="2"
            @init="onInit"
            @node-click="onNodeClick"
            @pane-click="selectedId = null"
          >
            <template #node-person="props"><PersonNode :data="props.data" /></template>
            <template #node-union="props"><UnionNode :data="props.data" /></template>
            <Controls :show-interactive="false" position="bottom-left" />
            <MiniMap pannable zoomable position="bottom-right" class="hide-sm" />
          </VueFlow>
          <div v-if="!persons.length" class="canvas__empty card">
            <p>Este árbol está vacío.</p>
            <button v-if="canEdit" class="btn btn-primary" @click="personDialog = {}">Añadir la primera persona</button>
          </div>
          <p v-else-if="!selected" class="canvas__hint">Pulsa sobre una persona para ver su ficha{{ canEdit ? ' y añadir familiares' : '' }}.</p>
        </div>

        <PersonPanel
          v-if="selected"
          class="side"
          :person="selected"
          :persons="persons"
          :relationships="relationships"
          :is-root="selected.id === tree.rootPersonId"
          :can-edit="canEdit"
          @close="selectedId = null"
          @select="(id) => select(id, { center: true })"
          @edit="personDialog = { person: selected }"
          @add="openAdd"
          @link="linkOpen = true"
          @unlink="unlink"
          @make-root="makeRoot"
          @delete="deletePerson"
        />
      </div>

      <PersonFormDialog
        v-if="personDialog"
        :tree-id="tree.id"
        :person="personDialog.person"
        :relation="personDialog.relation"
        :relative="personDialog.relative"
        :partners="personDialog.partners"
        @close="personDialog = null"
        @saved="onPersonSaved"
      />
      <LinkDialog
        v-if="linkOpen && selected"
        :tree-id="tree.id"
        :person="selected"
        :persons="persons"
        @close="linkOpen = false"
        @saved="onLinkSaved"
      />
      <ShareDialog v-if="shareOpen" :tree="tree" @close="shareOpen = false" />
      <TreeSettingsDialog
        v-if="settingsOpen"
        :tree="tree"
        @close="settingsOpen = false"
        @saved="onSettingsSaved"
        @deleted="onTreeDeleted"
      />
    </template>
  </div>
</template>

<style scoped>
.editor {
  height: calc(100dvh - var(--header-h));
  display: flex;
  flex-direction: column;
}
.editor__state {
  margin: auto;
  text-align: center;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-border);
}
.toolbar__title {
  min-width: 0;
}
.toolbar__title h1 {
  font-size: 1.1rem;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.toolbar__meta {
  gap: 6px;
  font-size: 0.8rem;
}
.workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr;
}
.workspace--panel {
  grid-template-columns: 1fr 340px;
}
.canvas {
  position: relative;
  min-width: 0;
  background-color: var(--c-bg);
  background-image: radial-gradient(#d9d4c6 1px, transparent 1px);
  background-size: 22px 22px;
}
.canvas__empty {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 24px;
  text-align: center;
}
.canvas__hint {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 6px 14px;
  background: rgba(255, 255, 255, 0.85);
  border-radius: 999px;
  font-size: 0.82rem;
  color: var(--c-muted);
  pointer-events: none;
  white-space: nowrap;
}
.side {
  background: var(--c-surface);
  border-left: 1px solid var(--c-border);
  min-height: 0;
}
@media (max-width: 760px) {
  .hide-sm {
    display: none !important;
  }
  .workspace--panel {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr 55%;
  }
  .side {
    border-left: none;
    border-top: 1px solid var(--c-border);
    border-radius: 16px 16px 0 0;
    box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.08);
  }
  .canvas__hint {
    white-space: normal;
    width: max-content;
    max-width: 90%;
    text-align: center;
  }
}
</style>

<style>
/* Aristas del árbol (Vue Flow) */
.vue-flow__edge.edge-parent .vue-flow__edge-path {
  stroke: var(--c-edge);
  stroke-width: 2;
}
.vue-flow__edge.edge-couple .vue-flow__edge-path {
  stroke: var(--c-couple);
  stroke-width: 2.5;
}
.vue-flow__node-person,
.vue-flow__node-union {
  background: transparent;
  border: none;
  padding: 0;
  width: auto;
}
.vue-flow__edge {
  pointer-events: none;
}
</style>
