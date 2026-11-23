<script setup>
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { usePreferencesStore } from '@/stores/preferences.js';
import { VueFlow } from '@vue-flow/core';
import { MiniMap } from '@vue-flow/minimap';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useToastStore } from '@/stores/toast.js';
import { onSocket } from '@/services/socket.js';
import { getRelatives, layoutFamily, positionedLayout, PERSON_H, PERSON_W } from '@/utils/family.js';
import { kinshipDegrees } from '@/utils/kinship.js';
import TreeFilter from '@/components/tree/TreeFilter.vue';
import { fullName } from '@/utils/names.js';
import PersonNode from '@/components/tree/PersonNode.vue';
import TreeSearch from '@/components/tree/TreeSearch.vue';
import ShortcutsDialog from '@/components/tree/ShortcutsDialog.vue';
import ContextMenu from '@/components/ContextMenu.vue';
import FamilyEdge from '@/components/tree/FamilyEdge.vue';
import PersonPanel from '@/components/tree/PersonPanel.vue';
import PersonFormDialog from '@/components/tree/PersonFormDialog.vue';
import LinkDialog from '@/components/tree/LinkDialog.vue';
import ShareDialog from '@/components/tree/ShareDialog.vue';
import TreeSettingsDialog from '@/components/tree/TreeSettingsDialog.vue';
import UnionDialog from '@/components/tree/UnionDialog.vue';
import KinshipDialog from '@/components/tree/KinshipDialog.vue';
import KinPathEdge from '@/components/tree/KinPathEdge.vue';
import SourcesDialog from '@/components/tree/SourcesDialog.vue';
import HistoryDialog from '@/components/tree/HistoryDialog.vue';
import AppIcon from '@/components/AppIcon.vue';
import { confirmDialog, confirmState } from '@/services/confirm.js';

const { t } = useI18n();
const prefs = usePreferencesStore();
const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const tree = ref(null);
const persons = ref([]);
const relationships = ref([]);
// Árboles combinados: árboles incluidos en este (sus personas llegan en `persons`, siempre al día)
const sources = ref([]);
const sourcesOpen = ref(false);
const historyOpen = ref(false);
const sourceById = computed(() => new Map(sources.value.map((s) => [s.id, s])));
/** Árbol del que viene la persona si no es de este árbol ({ id, name }), o null. */
const sourceOf = (p) => (p && tree.value && p.treeId && p.treeId !== tree.value.id ? sourceById.value.get(p.treeId) || { id: p.treeId, name: '' } : null);
const loading = ref(true);
const loadError = ref('');
const selectedId = ref(null);
const flow = shallowRef(null);

// Diálogos
const personDialog = ref(null); // { person } | { relation, relative, partners } | {}
const linkOpen = ref(false);
const shareOpen = ref(false);
const settingsOpen = ref(false);
const unionDialog = ref(null); // { union, a, b }
const kinshipDialog = ref(null); // { initialA }
// Menú con todas las opciones del árbol (botón «⋯» de la barra)
const treeMenu = ref(null); // { x, y }
const treeMenuBtn = ref(null);
let treeMenuClosedAt = 0;
function toggleTreeMenu() {
  // El clic que cierra el menú (fuera de él) no debe volver a abrirlo
  if (treeMenu.value || Date.now() - treeMenuClosedAt < 250) {
    treeMenu.value = null;
    return;
  }
  const rect = treeMenuBtn.value.getBoundingClientRect();
  treeMenu.value = { x: rect.right, y: rect.bottom + 6 };
}
function closeTreeMenu() {
  treeMenu.value = null;
  treeMenuClosedAt = Date.now();
}
// Camino de parentesco resaltado en el árbol (ids de persona, en orden)
const kinPath = ref([]);

const treeId = computed(() => route.params.id);
const canEdit = computed(() => tree.value && tree.value.role !== 'viewer');
const selected = computed(() => persons.value.find((p) => p.id === selectedId.value) || null);

const minimapColors = computed(() =>
  prefs.resolvedTheme === 'dark'
    ? { node: '#3a3a3c', mask: 'rgba(0, 0, 0, 0.55)' }
    : { node: '#d1d1d6', mask: 'rgba(245, 245, 247, 0.65)' },
);

/* ---------- Filtro por grado de parentesco ---------- */
// Por defecto se ve todo; se recuerda por árbol en este dispositivo
const filter = ref({ degree: null, centerId: '', affinity: true });
const filterOpen = ref(false);
const filterKey = () => `gentree.filter.${treeId.value}`;
function loadFilter() {
  try {
    const saved = JSON.parse(localStorage.getItem(filterKey()) || 'null');
    filter.value = { degree: null, centerId: '', affinity: true, ...(saved || {}) };
  } catch {
    filter.value = { degree: null, centerId: '', affinity: true };
  }
}
function updateFilter(patch) {
  filter.value = { ...filter.value, ...patch };
  try {
    localStorage.setItem(filterKey(), JSON.stringify(filter.value));
  } catch {
    /* modo privado */
  }
  // Se encaja cuando Vue Flow ya ha medido a las personas que aparecen o desaparecen
  setTimeout(() => fitAll(), 80);
}
// Persona central: la elegida, o la raíz del árbol, o la primera
const filterCenter = computed(() => {
  const ids = new Set(persons.value.map((p) => p.id));
  return [filter.value.centerId, tree.value?.rootPersonId, persons.value[0]?.id].find((id) => id && ids.has(id)) || '';
});
const filterActive = computed(() => filter.value.degree !== null && Boolean(filterCenter.value));
const visibleIds = computed(() => {
  if (!filterActive.value) return null;
  const degrees = kinshipDegrees(filterCenter.value, persons.value, relationships.value, { affinity: filter.value.affinity });
  return new Set([...degrees].filter(([, d]) => d <= filter.value.degree).map(([id]) => id));
});
const visiblePersons = computed(() => (visibleIds.value ? persons.value.filter((p) => visibleIds.value.has(p.id)) : persons.value));
const visibleRels = computed(() =>
  visibleIds.value
    ? relationships.value.filter((r) => visibleIds.value.has(r.personAId) && visibleIds.value.has(r.personBId))
    : relationships.value,
);
const isHidden = (id) => Boolean(visibleIds.value) && !visibleIds.value.has(id);
const filterLabel = computed(() => {
  if (!filterActive.value) return t('filter.button');
  const center = personById(filterCenter.value);
  return t('filter.active', { n: t(`filter.ord.${filter.value.degree}`), name: center?.name || '' });
});

const autoLayout = computed(() => layoutFamily(visiblePersons.value, visibleRels.value, { rootId: tree.value?.rootPersonId }));

/* ---------- Mover personas (arrastrar) ---------- */
// Posiciones guardadas + la de la persona que se está arrastrando (para que las líneas la sigan)
const dragPos = ref(new Map());
const overrides = computed(() => {
  const map = new Map();
  for (const p of persons.value) if (p.position) map.set(p.id, p.position);
  for (const [id, pos] of dragPos.value) map.set(id, pos);
  return map;
});
const layout = computed(() => positionedLayout(autoLayout.value, overrides.value));
const hasManual = computed(() => persons.value.some((p) => p.position));
// Con ratón se arrastra directamente; en pantallas táctiles, arrastrar mueve el lienzo,
// así que hay un modo «Mover» para no recolocar a nadie sin querer.
const finePointer = window.matchMedia('(pointer: fine)').matches;
const moveMode = ref(false);
const draggable = computed(() => canEdit.value && (finePointer || moveMode.value));
let lastDragEnd = 0;

function onNodeDrag({ node }) {
  dragPos.value = new Map(dragPos.value).set(node.id, { ...node.position });
}
async function onNodeDragStop({ node }) {
  lastDragEnd = Date.now();
  const person = personById(node.id);
  const prev = person?.position || null;
  const next = { x: Math.round(node.position.x), y: Math.round(node.position.y) };
  const rest = new Map(dragPos.value);
  rest.delete(node.id);
  dragPos.value = rest;
  if (!person || (prev && prev.x === next.x && prev.y === next.y)) return;
  person.position = next;
  await savePositions([{ id: person.id, ...next }], () => (person.position = prev));
}
async function savePositions(positions, revert, extra = {}) {
  try {
    await treesApi.layout(treeId.value, { positions, ...extra });
  } catch (e) {
    revert?.();
    toast.error(errorMessage(e));
  }
}
function resetPosition(id) {
  const person = personById(id);
  if (!person?.position) return;
  const prev = person.position;
  person.position = null;
  savePositions([{ id, x: null, y: null }], () => (person.position = prev));
}
async function resetLayout() {
  const ok = await confirmDialog({
    title: t('editor.move.resetTitle'),
    message: t('editor.move.resetMsg'),
    confirmLabel: t('editor.move.reset'),
  });
  if (!ok) return;
  const prev = persons.value.map((p) => [p, p.position]);
  persons.value.forEach((p) => (p.position = null));
  moveMode.value = false;
  await savePositions([], () => prev.forEach(([p, pos]) => (p.position = pos)), { reset: true });
  nextTick(() => fitAll());
}
const nodes = computed(() =>
  layout.value.nodes.map((n) =>
    n.type === 'person'
      ? {
          ...n,
          data: {
            ...n.data,
            isSelected: n.id === selectedId.value,
            sourceName: sourceOf(n.data.person)?.name || '',
            dimmed: kinPath.value.length > 0 && !kinPath.value.includes(n.id),
            onMenu: openPersonMenu,
          },
        }
      : n,
  ),
);
const edges = computed(() => {
  const path = kinPath.value.filter((id) => layout.value.nodes.some((n) => n.id === id));
  if (path.length < 2) return layout.value.edges;
  const center = (id) => {
    const p = layout.value.nodes.find((n) => n.id === id).position;
    return `${p.x + PERSON_W / 2},${p.y + PERSON_H / 2}`;
  };
  const d = `M${path.map(center).join(' L')}`;
  return [
    ...layout.value.edges,
    { id: 'kin-path', type: 'kinpath', source: path[0], target: path.at(-1), selectable: false, focusable: false, data: { d } },
  ];
});

function showKinPath(path) {
  kinshipDialog.value = null;
  kinPath.value = path;
  selectedId.value = null;
  nextTick(() => flow.value?.fitView({ nodes: path, padding: 0.3, maxZoom: 1, duration: 400 }));
}

/* ---------- Buscador, menú contextual, atajos y hoja móvil ---------- */
const searchOpen = ref(false);
const helpOpen = ref(false);
const menu = ref(null); // { personId, x, y }
const sheetLarge = ref(false);
const inspector = ref(null);
let ignoreClickUntil = 0;
const personById = (id) => persons.value.find((p) => p.id === id);

function onSearchSelect(id) {
  searchOpen.value = false;
  select(id, { center: true });
}

function openPersonMenu(personId, x, y) {
  ignoreClickUntil = Date.now() + 700; // la pulsación larga no debe seleccionar además
  menu.value = { personId, x, y };
}

const menuPerson = computed(() => (menu.value ? personById(menu.value.personId) : null));
const menuItems = computed(() => {
  const p = menuPerson.value;
  if (!p) return [];
  const items = [
    { id: 'open', label: t('editor.menu.open'), icon: 'person' },
    { id: 'kinship', label: t('kinship.withMenu'), icon: 'people' },
  ];
  const source = sourceOf(p);
  if (source) items.push({ id: 'openSource', label: t('combine.openIn', { name: source.name }), icon: 'tree' });
  if (!canEdit.value) return [...items, { id: 'center', label: t('editor.menu.center'), icon: 'fit' }];
  const rel = getRelatives(p.id, persons.value, relationships.value);
  return [
    ...items,
    // Las personas de un árbol combinado se editan y se borran en su propio árbol
    ...(source ? [] : [{ id: 'edit', label: t('common.edit'), icon: 'pencil' }]),
    { divider: true },
    { id: 'add:parent', label: t('person.form.parent', { name: p.name }), icon: 'parent', disabled: rel.parents.length >= 2 },
    { id: 'add:partner', label: t('person.form.partner', { name: p.name }), icon: 'heart' },
    { id: 'add:child', label: t('person.form.child', { name: p.name }), icon: 'child' },
    { id: 'add:sibling', label: t('person.form.sibling', { name: p.name }), icon: 'sibling' },
    { id: 'link', label: t('person.linkExisting'), icon: 'link' },
    { id: 'root', label: t('person.makeRoot'), icon: 'star', disabled: p.id === tree.value.rootPersonId },
    ...(p.position ? [{ id: 'unmove', label: t('editor.move.backToPlace'), icon: 'undo' }] : []),
    ...(source ? [] : [{ divider: true }, { id: 'delete', label: t('person.deleteFromTree'), icon: 'trash', danger: true }]),
  ];
});

const treeMenuItems = computed(() => {
  const items = [];
  if (canEdit.value) items.push({ id: 'add', label: t('person.form.addTitle'), icon: 'plus' });
  items.push(
    { id: 'search', label: t('search.title'), icon: 'search' },
    { id: 'kinship', label: t('kinship.title'), icon: 'people' },
    { id: 'history', label: t('history.title'), icon: 'history' },
  );
  const manage = [];
  if (tree.value?.role === 'owner') manage.push({ id: 'share', label: t('editor.share'), icon: 'share' });
  if (canEdit.value || sources.value.length) manage.push({ id: 'sources', label: t('combine.title'), icon: 'link' });
  if (canEdit.value) manage.push({ id: 'settings', label: t('treeSettings.title'), icon: 'gear' });
  if (manage.length) items.push({ divider: true }, ...manage);
  const layoutItems = [];
  if (canEdit.value && !finePointer && persons.value.length) {
    layoutItems.push({ id: 'move', label: moveMode.value ? t('editor.move.stop') : t('editor.move.mode'), icon: 'move' });
  }
  if (canEdit.value && hasManual.value) layoutItems.push({ id: 'autoLayout', label: t('editor.move.reset'), icon: 'autoLayout' });
  if (finePointer) layoutItems.push({ id: 'shortcuts', label: t('shortcuts.title'), icon: 'keyboard' });
  if (layoutItems.length) items.push({ divider: true }, ...layoutItems);
  return items;
});
function onTreeMenuSelect(action) {
  closeTreeMenu();
  if (action === 'add') personDialog.value = {};
  else if (action === 'search') searchOpen.value = true;
  else if (action === 'kinship') kinshipDialog.value = { initialA: selectedId.value || tree.value.rootPersonId || '' };
  else if (action === 'share') shareOpen.value = true;
  else if (action === 'settings') settingsOpen.value = true;
  else if (action === 'sources') sourcesOpen.value = true;
  else if (action === 'history') historyOpen.value = true;
  else if (action === 'move') moveMode.value = !moveMode.value;
  else if (action === 'autoLayout') resetLayout();
  else if (action === 'shortcuts') helpOpen.value = true;
}

function onMenuSelect(action) {
  const id = menu.value.personId;
  menu.value = null;
  select(id, { center: action === 'open' || action === 'center' });
  if (action === 'edit') personDialog.value = { person: personById(id) };
  else if (action.startsWith('add:')) openAdd(action.slice(4), id);
  else if (action === 'link') linkOpen.value = true;
  else if (action === 'root') makeRoot();
  else if (action === 'unmove') resetPosition(id);
  else if (action === 'kinship') kinshipDialog.value = { initialA: id };
  else if (action === 'delete') deletePerson();
  else if (action === 'openSource') router.push(`/trees/${personById(id).treeId}`);
}

/** Mueve la selección por la familia con las flechas. */
function navigate(key) {
  if (!selectedId.value) {
    const start = tree.value.rootPersonId || persons.value[0]?.id;
    if (start) select(start, { center: true });
    return;
  }
  const rel = getRelatives(selectedId.value, persons.value, relationships.value);
  let target = null;
  if (key === 'ArrowUp') target = rel.parents[0]?.person;
  else if (key === 'ArrowDown') target = rel.children[0]?.person;
  else {
    // Izquierda/derecha: la persona más cercana en la misma generación (misma fila del dibujo)
    const pos = (id) => layout.value.nodes.find((n) => n.id === id)?.position;
    const me = pos(selectedId.value);
    const row = layout.value.nodes
      .filter((n) => n.type === 'person' && Math.abs(n.position.y - me.y) < PERSON_H / 2 && n.id !== selectedId.value)
      .filter((n) => (key === 'ArrowLeft' ? n.position.x < me.x : n.position.x > me.x))
      .sort((a, b) => Math.abs(a.position.x - me.x) - Math.abs(b.position.x - me.x));
    target = row[0] && personById(row[0].id);
  }
  if (target) select(target.id, { center: true });
}

const anyDialogOpen = () =>
  Boolean(
    personDialog.value ||
      linkOpen.value ||
      shareOpen.value ||
      settingsOpen.value ||
      sourcesOpen.value ||
      historyOpen.value ||
      helpOpen.value ||
      confirmState.open,
  );

function onKeydown(e) {
  if (e.defaultPrevented || !tree.value || anyDialogOpen()) return;
  const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    searchOpen.value = true;
    return;
  }
  if (typing || mod || e.altKey || menu.value) return;
  if (searchOpen.value) return;
  const sel = selected.value;
  const actions = {
    '/': () => (searchOpen.value = true),
    '?': () => (helpOpen.value = true),
    Escape: () => (filterOpen.value ? (filterOpen.value = false) : (selectedId.value = null)),
    '+': zoomIn,
    '=': zoomIn,
    '-': zoomOut,
    0: () => fitAll(),
    ArrowUp: () => navigate('ArrowUp'),
    ArrowDown: () => navigate('ArrowDown'),
    ArrowLeft: () => navigate('ArrowLeft'),
    ArrowRight: () => navigate('ArrowRight'),
  };
  if (canEdit.value) {
    Object.assign(actions, {
      n: () => (personDialog.value = {}),
      e: () => sel && !sourceOf(sel) && (personDialog.value = { person: sel }),
      r: () => sel && sel.id !== tree.value.rootPersonId && makeRoot(),
      l: () => sel && (linkOpen.value = true),
      Delete: () => sel && !sourceOf(sel) && deletePerson(),
      Backspace: () => sel && !sourceOf(sel) && deletePerson(),
    });
  }
  const run = actions[e.key] || actions[e.key.toLowerCase()];
  if (run) {
    e.preventDefault();
    run();
  }
}
window.addEventListener('keydown', onKeydown);

/** Arrastre de la hoja de la ficha en móvil: subir = grande, bajar = mediana o cerrar. */
function onSheetDrag(e) {
  const el = inspector.value?.$el;
  if (!el || !isNarrow()) return;
  const startY = e.clientY;
  const startT = performance.now();
  let dy = 0;
  el.style.transition = 'none';
  const move = (ev) => {
    dy = ev.clientY - startY;
    el.style.transform = `translateY(${dy > 0 ? dy : dy * 0.3}px)`;
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    el.style.transition = '';
    el.style.transform = '';
    const fast = Math.abs(dy) / (performance.now() - startT) > 0.6;
    if (dy < -40 || (fast && dy < 0)) sheetLarge.value = true;
    else if (dy > 110 || (fast && dy > 0)) {
      if (sheetLarge.value) sheetLarge.value = false;
      else selectedId.value = null;
    }
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}
watch(selectedId, (id) => !id && (sheetLarge.value = false));

async function load({ silent = false } = {}) {
  if (!silent) loading.value = true;
  try {
    const res = await treesApi.get(treeId.value);
    tree.value = res.tree;
    persons.value = res.persons;
    relationships.value = res.relationships;
    sources.value = res.sources || [];
    loadError.value = '';
    if (selectedId.value && !res.persons.some((p) => p.id === selectedId.value)) selectedId.value = null;
  } catch (e) {
    loadError.value = errorMessage(e, t('editor.loadFailed'));
  } finally {
    loading.value = false;
  }
}

const isNarrow = () => window.matchMedia('(max-width: 767px)').matches;
const INSPECTOR_W = 380;

/**
 * Centra a una persona en la parte visible del lienzo: en móvil la ficha tapa la mitad inferior
 * y en escritorio el inspector ocupa la derecha, así que desplazamos el centro para compensarlo.
 */
function centerOn(personId, zoom) {
  const node = layout.value.nodes.find((n) => n.id === personId);
  if (!node || !flow.value) return;
  const z = zoom ?? Math.max(flow.value.getViewport().zoom, 0.8);
  let dx = 0;
  let dy = 0;
  if (isNarrow()) dy = (window.innerHeight * 0.56) / 2 / z;
  else dx = INSPECTOR_W / 2 / z;
  flow.value.setCenter(node.position.x + PERSON_W / 2 + dx, node.position.y + PERSON_H / 2 + dy, { zoom: z, duration: 450 });
}

const zoomIn = () => flow.value?.zoomIn({ duration: 200 });
const zoomOut = () => flow.value?.zoomOut({ duration: 200 });

function onInit(instance) {
  flow.value = instance;
  fitAll(0);
}

const NAVBAR_H = 56;

/** Encaja todo el árbol y lo baja lo que mide la barra translúcida, para que no quede debajo. */
function fitAll(duration = 300) {
  nextTick(async () => {
    if (!flow.value) return;
    await flow.value.fitView({ padding: 0.18, maxZoom: 1, duration });
    const { x, y, zoom } = flow.value.getViewport();
    flow.value.setViewport({ x, y: y + NAVBAR_H / 2, zoom }, { duration: duration ? 150 : 0 });
  });
}

// La pista de ayuda desaparece sola a los pocos segundos o al seleccionar a alguien
const showHint = ref(true);
let hintTimer = null;
function armHint() {
  showHint.value = true;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => (showHint.value = false), 5000);
}

function select(id, { center = false } = {}) {
  selectedId.value = id;
  if (isHidden(id)) {
    const p = personById(id);
    toast.show(t('filter.hiddenSelected', { name: p ? fullName(p) : '' }), {
      icon: 'filter',
      action: { label: t('filter.showAll'), run: () => updateFilter({ degree: null }) },
    });
  }
  showHint.value = false;
  if (center) centerOn(id);
}

function onNodeClick({ node }) {
  if (Date.now() < ignoreClickUntil || Date.now() - lastDragEnd < 250) return;
  // Centramos la persona para que no quede debajo de la ficha
  if (node.type === 'person') select(node.id, { center: true });
}

/* ---------- Acciones ---------- */

function openAdd(relation, personId = selectedId.value) {
  const relative = personById(personId);
  const rel = getRelatives(relative.id, persons.value, relationships.value);
  personDialog.value = {
    relation,
    relative,
    partners: rel.partners.map((r) => r.person),
    parents: rel.parents.map((r) => r.person),
    // Al añadir una pareja: hijos de esta persona que no tienen otro progenitor (pueden ser también suyos)
    soleChildren: soleChildrenOf(relative.id),
  };
}
/** Hijos cuyo único progenitor en el árbol es `personId`. */
function soleChildrenOf(personId) {
  const parentCount = (id) => relationships.value.filter((r) => r.type === 'parent' && r.personBId === id).length;
  return getRelatives(personId, persons.value, relationships.value)
    .children.map((c) => c.person)
    .filter((c) => c && parentCount(c.id) === 1);
}

async function onPersonSaved(person, { surnamesUpdated = 0 } = {}) {
  const isNew = !personDialog.value?.person;
  personDialog.value = null;
  await load({ silent: true });
  if (surnamesUpdated) toast.success(t('person.surnames.updated', { n: surnamesUpdated }, surnamesUpdated));
  if (isNew && isHidden(person.id)) {
    toast.show(t('filter.hiddenNew', { name: fullName(person) }), {
      icon: 'filter',
      action: { label: t('filter.showAll'), run: () => updateFilter({ degree: null }) },
    });
    return;
  }
  if (isNew) {
    toast.success(t('editor.added', { name: fullName(person) }));
    await nextTick();
    select(person.id, { center: true });
  }
}

async function onLinkSaved() {
  linkOpen.value = false;
  await load({ silent: true });
  toast.success(t('editor.linked'));
}

async function onUnionSaved() {
  unionDialog.value = null;
  await load({ silent: true });
  toast.success(t('union.saved'));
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
  const ok = await confirmDialog({
    title: t('editor.confirmDeletePersonTitle', { name: fullName(p) }),
    message: t('editor.confirmDeletePersonText'),
    confirmLabel: t('common.delete'),
    destructive: true,
  });
  if (!ok) return;
  try {
    await treesApi.removePerson(treeId.value, p.id);
    selectedId.value = null;
    await load({ silent: true });
    toast.success(t('editor.removed', { name: fullName(p) }));
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

async function onSourcesChanged() {
  await load({ silent: true });
  nextTick(() => fitAll());
}

async function onSettingsSaved() {
  settingsOpen.value = false;
  await load({ silent: true });
}

function onTreeDeleted() {
  settingsOpen.value = false;
  toast.success(t('trees.deleted'));
  router.push('/trees');
}

/* ---------- Tiempo real ---------- */
const offs = [
  onSocket('tree:changed', ({ treeId: id }) => {
    if (id === treeId.value) load({ silent: true });
  }),
  onSocket('tree:removed', ({ treeId: id }) => {
    if (id === treeId.value) {
      toast.error(t('editor.accessLost'));
      router.push('/trees');
    }
  }),
];
onBeforeUnmount(() => {
  offs.forEach((off) => off());
  clearTimeout(hintTimer);
  window.removeEventListener('keydown', onKeydown);
});

watch(
  treeId,
  async () => {
    selectedId.value = null;
    filterOpen.value = false;
    loadFilter();
    await load();
    fitAll(0);
    armHint();
  },
  { immediate: true },
);
</script>

<template>
  <div class="editor">
    <div v-if="loading" class="editor__state" aria-busy="true">
      <span class="spinner" />
      <span class="muted">{{ t('editor.loading') }}</span>
    </div>
    <div v-else-if="loadError" class="editor__state">
      <AppIcon name="tree" :size="44" :stroke="1.5" class="muted" />
      <h2>{{ loadError }}</h2>
      <RouterLink to="/trees" class="btn btn-tinted btn-pill">{{ t('editor.backToTrees') }}</RouterLink>
    </div>

    <template v-else>
      <div class="canvas">
        <VueFlow
          :nodes="nodes"
          :edges="edges"
          :nodes-draggable="draggable"
          :node-drag-threshold="4"
          :snap-to-grid="true"
          :snap-grid="[8, 8]"
          :nodes-connectable="false"
          :elements-selectable="false"
          :min-zoom="0.1"
          :max-zoom="2"
          @init="onInit"
          @node-click="onNodeClick"
          @node-drag="onNodeDrag"
          @node-drag-stop="onNodeDragStop"
          @pane-click="selectedId = null"
        >
          <template #node-person="props"><PersonNode :data="props.data" /></template>
          <template #edge-family="props"><FamilyEdge :data="props.data" /></template>
          <template #edge-kinpath="props"><KinPathEdge :data="props.data" /></template>
          <MiniMap
            pannable
            zoomable
            position="bottom-left"
            class="minimap"
            :node-color="minimapColors.node"
            :mask-color="minimapColors.mask"
            :node-border-radius="24"
          />
        </VueFlow>

        <div class="zoom glass" role="group" :aria-label="t('editor.zoom')">
          <button class="zoom__btn" :aria-label="t('editor.zoomIn')" :title="t('editor.zoomIn')" @click="zoomIn">
            <AppIcon name="plus" :size="18" :stroke="2.2" />
          </button>
          <button class="zoom__btn" :aria-label="t('editor.zoomOut')" :title="t('editor.zoomOut')" @click="zoomOut">
            <AppIcon name="minus" :size="18" :stroke="2.2" />
          </button>
          <button class="zoom__btn" data-action="fit" :aria-label="t('editor.fitViewTitle')" :title="t('editor.fitViewTitle')" @click="fitAll()">
            <AppIcon name="fit" :size="18" :stroke="2" />
          </button>
        </div>
        <Transition name="fade">
          <div v-if="kinPath.length" class="move-banner material" role="status">
            <span>{{ t('kinship.showing', { a: personById(kinPath[0])?.name, b: personById(kinPath.at(-1))?.name }) }}</span>
            <button class="btn btn-sm btn-primary btn-pill" @click="kinPath = []">{{ t('kinship.clear') }}</button>
          </div>
        </Transition>
        <Transition name="fade">
          <div v-if="moveMode" class="move-banner material" role="status">
            <span>{{ t('editor.move.banner') }}</span>
            <button class="btn btn-sm btn-primary btn-pill" @click="moveMode = false">{{ t('editor.move.done') }}</button>
          </div>
        </Transition>

        <div v-if="!persons.length" class="canvas__empty card">
          <AppIcon name="people" :size="36" :stroke="1.6" class="muted" />
          <p>{{ t('editor.empty') }}</p>
          <button v-if="canEdit" class="btn btn-primary btn-pill" @click="personDialog = {}">{{ t('editor.addFirst') }}</button>
        </div>
        <Transition name="fade">
          <p v-if="persons.length && !selected && showHint && !moveMode && !kinPath.length" class="canvas__hint material">
            <span class="hint-long">{{ canEdit ? t('editor.hintEdit') : t('editor.hint') }}</span>
            <span class="hint-short">{{ t('editor.hint') }}</span>
          </p>
        </Transition>
      </div>

      <header class="navbar">
        <RouterLink to="/trees" class="navbar__back glass-btn" :aria-label="t('common.back')">
          <AppIcon name="chevronLeft" :size="24" :stroke="2.2" />
          <span class="navbar__back-label">{{ t('nav.trees') }}</span>
        </RouterLink>
        <div class="navbar__title glass">
          <h1>{{ tree.name }}</h1>
          <p>
            <template v-if="tree.role !== 'owner'">{{ t('editor.ownedBy', { name: tree.owner.displayName }) }} · </template>
            {{ t(`trees.roles.${tree.role}`) }} · {{ t('common.persons', persons.length) }}<template v-if="sources.length">
              · {{ t('combine.combines', sources.length) }}</template>
          </p>
        </div>
        <div class="navbar__actions">
          <button
            class="glass-btn navbar__filter"
            :class="{ 'navbar__filter--on': filterActive }"
            data-action="filter"
            :aria-expanded="filterOpen"
            :title="filterLabel"
            @click="filterOpen = !filterOpen"
          >
            <AppIcon name="filter" :size="19" :stroke="2" />
            <span class="navbar__filter-label">{{ filterLabel }}</span>
          </button>
          <button
            ref="treeMenuBtn"
            class="glass-btn navbar__menu"
            data-action="tree-menu"
            aria-haspopup="menu"
            :aria-expanded="Boolean(treeMenu)"
            :title="t('editor.menu.more')"
            :aria-label="t('editor.menu.more')"
            @click="toggleTreeMenu"
          >
            <AppIcon name="ellipsisCircle" :size="24" />
          </button>
        </div>
      </header>

      <Transition name="pop">
        <TreeFilter
          v-if="filterOpen"
          class="filter-pop"
          :persons="persons"
          :root-id="tree.rootPersonId || ''"
          :selected-id="selectedId || ''"
          :center-id="filterCenter"
          :degree="filter.degree"
          :affinity="filter.affinity"
          :shown="visiblePersons.length"
          @update="updateFilter"
          @close="filterOpen = false"
        />
      </Transition>
      <Transition name="pop">
        <TreeSearch v-if="searchOpen" class="search-pop" :persons="persons" @select="onSearchSelect" @close="searchOpen = false" />
      </Transition>

      <Transition name="inspector">
        <PersonPanel
          v-if="selected"
          :key="selected.id"
          ref="inspector"
          class="inspector"
          :class="{ 'inspector--large': sheetLarge }"
          :person="selected"
          :persons="persons"
          :relationships="relationships"
          :is-root="selected.id === tree.rootPersonId"
          :can-edit="canEdit"
          :tree-id="tree.id"
          :source="sourceOf(selected)"
          @close="selectedId = null"
          @select="(id) => select(id, { center: true })"
          @edit="personDialog = { person: selected }"
          @add="openAdd"
          @link="linkOpen = true"
          @unlink="unlink"
          @edit-union="(r) => (unionDialog = { union: r.union, a: selected, b: r.person })"
          @make-root="makeRoot"
          @delete="deletePerson"
          @drag-start="onSheetDrag"
          @toggle-size="sheetLarge = !sheetLarge"
        />
      </Transition>

      <ContextMenu
        v-if="menu && menuPerson"
        :x="menu.x"
        :y="menu.y"
        :title="fullName(menuPerson)"
        :items="menuItems"
        @select="onMenuSelect"
        @close="menu = null"
      />
      <ContextMenu
        v-if="treeMenu"
        :x="treeMenu.x"
        :y="treeMenu.y"
        :title="tree.name"
        :items="treeMenuItems"
        align-right
        @select="onTreeMenuSelect"
        @close="closeTreeMenu"
      />
      <KinshipDialog
        v-if="kinshipDialog"
        :persons="persons"
        :relationships="relationships"
        :initial-a="kinshipDialog.initialA"
        @close="kinshipDialog = null"
        @show="showKinPath"
      />
      <UnionDialog
        v-if="unionDialog"
        :tree-id="treeId"
        :union="unionDialog.union"
        :a="unionDialog.a"
        :b="unionDialog.b"
        @close="unionDialog = null"
        @saved="onUnionSaved"
      />
      <ShortcutsDialog v-if="helpOpen" :can-edit="canEdit" @close="helpOpen = false" />

      <PersonFormDialog
        v-if="personDialog"
        :tree-id="tree.id"
        :person="personDialog.person"
        :relation="personDialog.relation"
        :relative="personDialog.relative"
        :partners="personDialog.partners"
        :parents="personDialog.parents"
        :sole-children="personDialog.soleChildren || []"
        :has-parents="Boolean(personDialog.person && relationships.some((r) => r.type === 'parent' && r.personBId === personDialog.person.id))"
        @close="personDialog = null"
        @saved="onPersonSaved"
      />
      <LinkDialog
        v-if="linkOpen && selected"
        :tree-id="tree.id"
        :person="selected"
        :persons="persons"
        :sole-children-of="soleChildrenOf"
        @close="linkOpen = false"
        @saved="onLinkSaved"
      />
      <ShareDialog v-if="shareOpen" :tree="tree" @close="shareOpen = false" />
      <HistoryDialog
        v-if="historyOpen"
        :tree-id="tree.id"
        :persons="persons"
        @close="historyOpen = false"
        @select="(id) => ((historyOpen = false), select(id, { center: true }))"
      />
      <SourcesDialog
        v-if="sourcesOpen"
        :tree="tree"
        :sources="sources"
        :can-edit="canEdit"
        @close="sourcesOpen = false"
        @changed="onSourcesChanged"
      />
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
  position: relative;
  height: 100%;
  overflow: hidden;
}
.editor__state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 24px;
  text-align: center;
}
.canvas {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(var(--c-dots) 1.2px, transparent 1.2px);
  background-size: 24px 24px;
}

/* Barra de navegación: sin fondo; solo botones y título en cápsulas de cristal flotantes (iOS 27) */
.navbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: calc(12px + var(--safe-top)) 14px 6px;
  pointer-events: none;
}
.navbar > * {
  pointer-events: auto;
}
.navbar__back {
  justify-self: start;
  padding: 0 14px 0 6px;
  font-size: 1rem;
}
.navbar__title {
  min-width: 0;
  max-width: 46vw;
  padding: 5px 20px;
  border-radius: 999px;
  text-align: center;
}
.navbar__title h1 {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.navbar__title p {
  margin: 0;
  font-size: 0.75rem;
  color: var(--c-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.navbar__actions {
  justify-self: end;
  display: flex;
  gap: 8px;
}
.navbar__menu {
  padding: 0;
}
.navbar__filter {
  padding: 0 14px 0 12px;
  font-size: 0.875rem;
  max-width: 300px;
}
.navbar__filter-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.navbar__filter--on {
  background: var(--c-primary);
  color: var(--c-on-primary);
}
.navbar__filter--on:hover {
  background: var(--c-primary-hover);
}
.filter-pop {
  position: absolute;
  z-index: 15;
  top: calc(64px + var(--safe-top));
  right: 12px;
}

/* Controles de zoom */
.zoom {
  position: absolute;
  right: 16px;
  bottom: calc(16px + var(--safe-bottom));
  z-index: 5;
  display: flex;
  flex-direction: column;
  border-radius: 999px;
  overflow: hidden;
}
.zoom__btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: none;
  background: transparent;
  color: var(--c-text);
  cursor: pointer;
}
.zoom__btn + .zoom__btn {
  border-top: 1px solid var(--c-border);
}
.zoom__btn:hover {
  background: var(--c-fill);
}
.zoom__btn + .zoom__btn {
  border-color: color-mix(in srgb, var(--c-border) 60%, transparent);
}
.move-banner {
  position: absolute;
  top: calc(70px + var(--safe-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 6px 6px 16px;
  border-radius: 999px;
  font-size: 0.875rem;
  white-space: nowrap;
}
/* Las personas se pueden arrastrar */
.canvas :deep(.vue-flow__node.draggable) {
  cursor: grab;
}
.canvas :deep(.vue-flow__node.dragging) {
  cursor: grabbing;
  z-index: 1000 !important;
}
.canvas :deep(.vue-flow__node.dragging .pnode) {
  transform: scale(1.04);
  filter: drop-shadow(0 12px 22px rgb(0 0 0 / 0.18));
}
.minimap {
  display: block;
}
.canvas__empty {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 32px;
  text-align: center;
}
.canvas__empty p {
  margin: 0 0 8px;
}
.canvas__hint {
  position: absolute;
  top: calc(70px + var(--safe-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  margin: 0;
  padding: 7px 16px;
  border-radius: 999px;
  font-size: 0.8125rem;
  color: var(--c-muted);
  white-space: nowrap;
  pointer-events: none;
}

/* Inspector (ficha de la persona) */
.inspector {
  position: absolute;
  z-index: 12;
  top: calc(68px + var(--safe-top));
  right: 12px;
  bottom: 12px;
  width: 368px;
  height: auto;
  border-radius: 28px;
  background: var(--glass-strong);
  -webkit-backdrop-filter: var(--glass-blur);
  backdrop-filter: var(--glass-blur);
  box-shadow: var(--glass-ring), var(--shadow-lg);
}
.inspector :deep(.group__body),
.inspector :deep(.quick__btn) {
  background: color-mix(in srgb, var(--c-surface) 70%, transparent);
}
.inspector-enter-active,
.inspector-leave-active {
  transition: opacity 0.25s, transform 0.35s var(--ease);
}
.inspector-enter-from,
.inspector-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
.hint-short {
  display: none;
}
.search-pop {
  position: absolute;
  z-index: 15;
  top: calc(64px + var(--safe-top));
  right: 12px;
}
.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.18s, transform 0.25s var(--ease);
  transform-origin: top right;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: scale(0.96) translateY(-6px);
}
.inspector {
  transition: height 0.35s var(--ease);
}
@media (pointer: coarse) {
  .hide-touch {
    display: none;
  }
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 767px) {
  .navbar {
    padding-left: 4px;
    padding-right: 4px;
  }
  .navbar__back-label {
    display: none;
  }
  .navbar__back {
    padding: 0;
  }
  /* En móvil el filtro es solo el icono (resaltado si está activo) */
  .navbar__filter {
    padding: 0;
  }
  .navbar__filter-label {
    display: none;
  }
  .filter-pop {
    left: 12px;
    right: 12px;
  }
  .filter-pop.tfilter {
    width: auto;
  }
  .navbar__title {
    max-width: 44vw;
  }
  .search-pop {
    left: 12px;
    right: 12px;
    width: auto;
  }
  .minimap {
    display: none;
  }
  .zoom {
    flex-direction: row;
    right: 12px;
    bottom: calc(12px + var(--safe-bottom));
  }
  .zoom__btn + .zoom__btn {
    border-top: none;
    border-left: 1px solid var(--c-border);
  }
  .canvas__hint {
    max-width: calc(100vw - 32px);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hint-long {
    display: none;
  }
  .hint-short {
    display: inline;
  }
  /* En móvil, la ficha es una hoja inferior */
  .inspector {
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    width: auto;
    height: 58%;
    border-radius: 28px 28px 0 0;
  }
  .inspector--large {
    height: calc(100% - 52px - var(--safe-top));
    border-width: 1px 0 0;
    padding-bottom: var(--safe-bottom);
  }
  .inspector-enter-from,
  .inspector-leave-to {
    transform: translateY(100%);
    opacity: 1;
  }
}
</style>

<style>
/* Personas del árbol (Vue Flow); las líneas las dibuja FamilyEdge */
.vue-flow__node-person {
  background: transparent;
  border: none;
  padding: 0;
  width: auto;
}
.vue-flow__edge {
  pointer-events: none;
}
.vue-flow__minimap {
  border-radius: 20px;
  overflow: hidden;
  background: var(--glass-strong);
  box-shadow: var(--glass-ring), var(--glass-lift);
}
.vue-flow__panel.bottom.left {
  margin: 0 0 calc(16px + var(--safe-bottom)) 16px;
}
</style>
