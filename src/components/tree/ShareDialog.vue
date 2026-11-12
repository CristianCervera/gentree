<script setup>
import { onMounted, ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import UserSearch from '@/components/UserSearch.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useToastStore } from '@/stores/toast.js';

const props = defineProps({ tree: { type: Object, required: true } });
const emit = defineEmits(['close']);
const { t } = useI18n();
const toast = useToastStore();

const shares = ref([]);
const loading = ref(true);
const newRole = ref('viewer');
const error = ref('');

const excluded = computed(() => [props.tree.ownerId, ...shares.value.map((s) => s.user.id)]);

async function load() {
  try {
    shares.value = (await treesApi.shares(props.tree.id)).shares;
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    loading.value = false;
  }
}

async function add(user) {
  error.value = '';
  try {
    await treesApi.share(props.tree.id, user.id, newRole.value);
    toast.success(t('share.done', { name: user.displayName }));
    await load();
  } catch (e) {
    error.value = errorMessage(e);
  }
}

async function changeRole(share, role) {
  try {
    await treesApi.share(props.tree.id, share.user.id, role);
    share.role = role;
  } catch (e) {
    error.value = errorMessage(e);
  }
}

async function remove(share) {
  try {
    await treesApi.unshare(props.tree.id, share.user.id);
    shares.value = shares.value.filter((s) => s !== share);
  } catch (e) {
    error.value = errorMessage(e);
  }
}

onMounted(load);
</script>

<template>
  <BaseModal :title="t('share.title', { name: tree.name })" width="540px" @close="emit('close')">
    <div v-if="error" class="form-error">{{ error }}</div>
    <p class="muted">{{ t('share.intro') }}</p>

    <div class="add">
      <UserSearch class="add__search" :exclude="excluded" :placeholder="t('share.addPlaceholder', { at: '@' })" @select="add" />
      <select v-model="newRole" class="input add__role" :aria-label="t('share.permission')">
        <option value="viewer">{{ t('trees.roles.viewer') }}</option>
        <option value="editor">{{ t('trees.roles.editor') }}</option>
      </select>
    </div>

    <p v-if="loading" class="muted">{{ t('common.loading') }}</p>
    <ul v-else class="list">
      <li class="list__item">
        <UserAvatar :name="tree.owner.displayName" :src="tree.owner.avatarUrl" :size="34" />
        <div class="list__who">
          <strong>{{ tree.owner.displayName }}</strong>
          <span class="muted">{{ '@' + tree.owner.username }}</span>
        </div>
        <span class="badge badge-accent">{{ t('trees.roles.owner') }}</span>
      </li>
      <li v-for="s in shares" :key="s.user.id" class="list__item">
        <UserAvatar :name="s.user.displayName" :src="s.user.avatarUrl" :size="34" />
        <div class="list__who">
          <strong>{{ s.user.displayName }}</strong>
          <span class="muted">{{ '@' + s.user.username }}</span>
        </div>
        <select :value="s.role" class="input list__role" @change="changeRole(s, $event.target.value)">
          <option value="viewer">{{ t('trees.roles.viewer') }}</option>
          <option value="editor">{{ t('trees.roles.editor') }}</option>
        </select>
        <button class="icon-btn" :title="t('share.revoke')" @click="remove(s)">✕</button>
      </li>
    </ul>
  </BaseModal>
</template>

<style scoped>
.add {
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
}
.add__search {
  flex: 1;
}
.add__role {
  width: auto;
}
@media (max-width: 640px) {
  .add {
    flex-direction: column;
  }
  .add__role {
    width: 100%;
  }
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.list__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid var(--c-border);
}
.list__who {
  flex: 1;
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  font-size: 0.92rem;
  min-width: 0;
}
.list__role {
  width: auto;
  padding: 5px 8px;
  font-size: 0.85rem;
}
</style>
