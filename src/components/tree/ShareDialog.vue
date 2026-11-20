<script setup>
import { onMounted, ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import UserSearch from '@/components/UserSearch.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import AppIcon from '@/components/AppIcon.vue';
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
    <p class="intro muted">{{ t('share.intro') }}</p>

    <div class="add">
      <UserSearch class="add__search" :exclude="excluded" :placeholder="t('share.addPlaceholder', { at: '@' })" @select="add" />
      <div class="segmented add__role" role="radiogroup" :aria-label="t('share.permission')">
        <label><input v-model="newRole" type="radio" value="viewer" />{{ t('trees.roles.viewer') }}</label>
        <label><input v-model="newRole" type="radio" value="editor" />{{ t('trees.roles.editor') }}</label>
      </div>
    </div>

    <h3 class="group__header">{{ t('share.people') }}</h3>
    <div v-if="loading" class="loading"><span class="spinner" /></div>
    <div v-else class="group__body list" style="--sep-inset: 66px">
      <div class="row-item">
        <UserAvatar :name="tree.owner.displayName" :src="tree.owner.avatarUrl" :size="38" />
        <span class="row-item__body">
          <span class="row-item__title">{{ tree.owner.displayName }}</span>
          <span class="row-item__subtitle">{{ '@' + tree.owner.username }}</span>
        </span>
        <span class="badge badge-accent">{{ t('trees.roles.owner') }}</span>
      </div>
      <div v-for="s in shares" :key="s.user.id" class="row-item">
        <UserAvatar :name="s.user.displayName" :src="s.user.avatarUrl" :size="38" />
        <span class="row-item__body">
          <span class="row-item__title">{{ s.user.displayName }}</span>
          <span class="row-item__subtitle">{{ '@' + s.user.username }}</span>
        </span>
        <select
          :value="s.role"
          class="input list__role"
          :aria-label="`${t('share.permission')}: ${s.user.displayName}`"
          @change="changeRole(s, $event.target.value)"
        >
          <option value="viewer">{{ t('trees.roles.viewer') }}</option>
          <option value="editor">{{ t('trees.roles.editor') }}</option>
        </select>
        <button class="icon-btn icon-btn--sm revoke" :title="t('share.revoke')" :aria-label="`${t('share.revoke')}: ${s.user.displayName}`" @click="remove(s)">
          <AppIcon name="minus" :size="14" :stroke="3" />
        </button>
      </div>
    </div>
  </BaseModal>
</template>

<style scoped>
.intro {
  margin: 0 0 16px;
  font-size: 0.9375rem;
}
.add {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 24px;
}
.list {
  background: var(--c-surface-2);
  box-shadow: none;
}
:root[data-theme='dark'] .list {
  background: #2c2c2e;
}
.list__role {
  width: auto;
  min-height: 34px;
  padding: 4px 30px 4px 10px;
  font-size: 0.8125rem;
  background-color: var(--c-fill);
  background-position: right 6px center;
  background-size: 16px;
}
.revoke {
  width: 26px;
  height: 26px;
  background: var(--c-danger);
  color: #fff;
}
.revoke:hover {
  background: var(--c-danger);
  opacity: 0.85;
}
.loading {
  display: grid;
  place-items: center;
  padding: 24px;
}
@media (max-width: 767px) {
  .list__role {
    font-size: 15px;
  }
}
</style>
