<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { onSocket } from '@/services/socket.js';
import CreateTreeDialog from '@/components/CreateTreeDialog.vue';
import UserAvatar from '@/components/UserAvatar.vue';

const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const owned = ref([]);
const shared = ref([]);
const loading = ref(true);
const creating = ref(false);

async function load() {
  try {
    const res = await treesApi.list();
    owned.value = res.owned;
    shared.value = res.shared;
  } catch (e) {
    toast.error(errorMessage(e, 'No se pudieron cargar los árboles'));
  } finally {
    loading.value = false;
  }
}

function onCreated(tree) {
  creating.value = false;
  router.push(`/trees/${tree.id}`);
}

async function removeTree(tree) {
  if (!confirm(`¿Eliminar el árbol «${tree.name}» y todas sus personas? Esta acción no se puede deshacer.`)) return;
  try {
    await treesApi.remove(tree.id);
    owned.value = owned.value.filter((t) => t.id !== tree.id);
    toast.success('Árbol eliminado');
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

async function leaveTree(tree) {
  if (!confirm(`¿Dejar de tener acceso al árbol «${tree.name}»?`)) return;
  try {
    await treesApi.unshare(tree.id, auth.user.id);
    shared.value = shared.value.filter((t) => t.id !== tree.id);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

const roleLabel = { owner: 'Propietario', editor: 'Puede editar', viewer: 'Solo lectura' };
const fmtDate = (d) => new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

const offs = [onSocket('tree:shared', load), onSocket('tree:removed', load)];
onMounted(load);
onBeforeUnmount(() => offs.forEach((off) => off()));
</script>

<template>
  <div class="page">
    <div class="row head">
      <div>
        <h1>Mis árboles</h1>
        <p class="muted">Cada árbol es privado hasta que decidas compartirlo.</p>
      </div>
      <span class="spacer" />
      <button class="btn btn-primary" @click="creating = true">＋ Nuevo árbol</button>
    </div>

    <p v-if="loading" class="muted">Cargando…</p>

    <template v-else>
      <div v-if="!owned.length" class="card empty">
        <h2>Aún no tienes árboles</h2>
        <p>Empieza por ti mismo o por cualquier antepasado y ve añadiendo familiares.</p>
        <button class="btn btn-primary" @click="creating = true">Crear mi primer árbol</button>
      </div>
      <div v-else class="grid">
        <article v-for="t in owned" :key="t.id" class="card tree-card">
          <RouterLink :to="`/trees/${t.id}`" class="tree-card__link">
            <div class="tree-card__icon">🌳</div>
            <h3>{{ t.name }}</h3>
            <p v-if="t.description" class="tree-card__desc">{{ t.description }}</p>
            <div class="row tree-card__meta muted">
              <span>{{ t.personCount }} {{ t.personCount === 1 ? 'persona' : 'personas' }}</span>
              <span>·</span>
              <span>{{ fmtDate(t.updatedAt) }}</span>
            </div>
          </RouterLink>
          <button class="icon-btn tree-card__del" title="Eliminar árbol" @click="removeTree(t)">🗑</button>
        </article>
      </div>

      <h2 class="section-title">Compartidos conmigo</h2>
      <p v-if="!shared.length" class="muted">Nadie ha compartido todavía un árbol contigo.</p>
      <div v-else class="grid">
        <article v-for="t in shared" :key="t.id" class="card tree-card">
          <RouterLink :to="`/trees/${t.id}`" class="tree-card__link">
            <div class="row">
              <UserAvatar :name="t.owner.displayName" :src="t.owner.avatarUrl" :size="28" />
              <span class="muted owner-name">{{ t.owner.displayName }}</span>
              <span class="spacer" />
              <span class="badge" :class="t.role === 'editor' ? 'badge-primary' : ''">{{ roleLabel[t.role] }}</span>
            </div>
            <h3 style="margin-top: 12px">{{ t.name }}</h3>
            <p v-if="t.description" class="tree-card__desc">{{ t.description }}</p>
            <div class="row tree-card__meta muted">
              <span>{{ t.personCount }} {{ t.personCount === 1 ? 'persona' : 'personas' }}</span>
            </div>
          </RouterLink>
          <div class="row tree-card__actions">
            <RouterLink :to="`/messages/${t.owner.id}`" class="btn btn-sm btn-ghost">💬 Escribir</RouterLink>
            <button class="btn btn-sm btn-ghost" @click="leaveTree(t)">Abandonar</button>
          </div>
        </article>
      </div>
    </template>

    <CreateTreeDialog v-if="creating" @close="creating = false" @created="onCreated" />
  </div>
</template>

<style scoped>
.head {
  align-items: flex-start;
  margin-bottom: 20px;
  flex-wrap: wrap;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 16px;
}
.section-title {
  margin-top: 40px;
}
.tree-card {
  position: relative;
  display: flex;
  flex-direction: column;
  transition: transform 0.15s, box-shadow 0.15s;
}
.tree-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
}
.tree-card__link {
  display: block;
  padding: 18px;
  color: inherit;
  text-decoration: none;
  flex: 1;
}
.tree-card__icon {
  font-size: 1.8rem;
  margin-bottom: 8px;
}
.tree-card h3 {
  font-size: 1.1rem;
}
.tree-card__desc {
  color: var(--c-muted);
  font-size: 0.9rem;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.tree-card__meta {
  font-size: 0.82rem;
}
.owner-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
.tree-card__actions {
  border-top: 1px solid var(--c-border);
  padding: 6px 10px;
  justify-content: flex-end;
}
@media (hover: none) {
  .tree-card__del {
    opacity: 1;
  }
}
</style>
