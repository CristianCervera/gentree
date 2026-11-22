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

/* ---------- Enlaces de invitación ---------- */
const invites = ref([]);
const linkRole = ref('viewer');
const linkExpiry = ref('30d');
const creating = ref(false);
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
const inviteUrl = (i) => `${window.location.origin}/invite/${i.token}`;
const inviteText = (i) =>
  t(i.role === 'editor' ? 'share.link.messageEdit' : 'share.link.messageView', { tree: props.tree.name, url: inviteUrl(i) });

async function loadInvites() {
  try {
    invites.value = (await treesApi.invites(props.tree.id)).invites;
  } catch {
    /* el resto del diálogo sigue funcionando */
  }
}
async function createLink() {
  creating.value = true;
  error.value = '';
  try {
    const { invite } = await treesApi.createInvite(props.tree.id, { role: linkRole.value, expiresIn: linkExpiry.value });
    invites.value = [invite, ...invites.value];
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    creating.value = false;
  }
}
async function copyLink(i) {
  try {
    await navigator.clipboard.writeText(inviteUrl(i));
    toast.success(t('share.link.copied'));
  } catch {
    window.prompt(t('share.link.copyManually'), inviteUrl(i));
  }
}
const whatsappUrl = (i) => `https://wa.me/?text=${encodeURIComponent(inviteText(i))}`;
const mailUrl = (i) =>
  `mailto:?subject=${encodeURIComponent(t('share.link.mailSubject', { tree: props.tree.name }))}&body=${encodeURIComponent(inviteText(i))}`;
async function nativeShare(i) {
  try {
    await navigator.share({ title: props.tree.name, text: inviteText(i), url: inviteUrl(i) });
  } catch {
    /* el usuario canceló */
  }
}
async function revokeLink(i) {
  try {
    await treesApi.revokeInvite(props.tree.id, i.id);
    invites.value = invites.value.filter((x) => x.id !== i.id);
    toast.success(t('share.link.revoked'));
  } catch (e) {
    error.value = errorMessage(e);
  }
}
const expiryText = (i) => {
  if (!i.expiresAt) return t('share.link.noExpiry');
  const days = Math.max(1, Math.ceil((new Date(i.expiresAt) - Date.now()) / 86400_000));
  return t('share.link.expiresIn', { n: days }, days);
};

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

onMounted(() => {
  load();
  loadInvites();
});
</script>

<template>
  <BaseModal :title="t('share.title', { name: tree.name })" width="540px" @close="emit('close')">
    <div v-if="error" class="form-error">{{ error }}</div>
    <p class="intro muted">{{ t('share.intro') }}</p>

    <!-- Invitar con un enlace (WhatsApp, correo, cualquier app) -->
    <section class="links">
      <h3 class="group__header">{{ t('share.link.title') }}</h3>
      <div class="links__new">
        <div class="segmented" role="radiogroup" :aria-label="t('share.permission')">
          <label><input v-model="linkRole" type="radio" name="link-role" value="viewer" />{{ t('share.roleView') }}</label>
          <label><input v-model="linkRole" type="radio" name="link-role" value="editor" />{{ t('share.roleEdit') }}</label>
        </div>
        <div class="links__row">
          <select v-model="linkExpiry" class="input links__expiry" :aria-label="t('share.link.expiry')">
            <option value="1d">{{ t('share.link.expiry1d') }}</option>
            <option value="7d">{{ t('share.link.expiry7d') }}</option>
            <option value="30d">{{ t('share.link.expiry30d') }}</option>
            <option value="never">{{ t('share.link.expiryNever') }}</option>
          </select>
          <button class="btn btn-primary" type="button" :disabled="creating" @click="createLink">
            <AppIcon name="link" :size="16" :stroke="2.2" />{{ t('share.link.create') }}
          </button>
        </div>
        <p class="hint-text">{{ linkRole === 'editor' ? t('share.link.hintEdit') : t('share.link.hintView') }}</p>
      </div>

      <div v-for="i in invites" :key="i.id" class="link card">
        <div class="link__head">
          <span class="badge" :class="i.role === 'editor' ? 'badge-primary' : ''">
            <AppIcon :name="i.role === 'editor' ? 'pencil' : 'eye'" :size="12" :stroke="2.2" />
            {{ i.role === 'editor' ? t('share.roleEdit') : t('share.roleView') }}
          </span>
          <span class="link__meta">{{ expiryText(i) }} · {{ t('share.link.uses', { n: i.uses }, i.uses) }}</span>
          <button class="btn btn-plain btn-sm link__revoke" type="button" @click="revokeLink(i)">{{ t('share.link.revoke') }}</button>
        </div>
        <code class="link__url">{{ inviteUrl(i) }}</code>
        <div class="link__actions">
          <button class="btn btn-sm" type="button" @click="copyLink(i)"><AppIcon name="copy" :size="15" :stroke="2" />{{ t('share.link.copy') }}</button>
          <a class="btn btn-sm link__wa" :href="whatsappUrl(i)" target="_blank" rel="noopener">
            <AppIcon name="chat" :size="15" :stroke="2" />WhatsApp
          </a>
          <a class="btn btn-sm" :href="mailUrl(i)"><AppIcon name="mail" :size="15" :stroke="2" />{{ t('share.link.email') }}</a>
          <button v-if="canNativeShare" class="btn btn-sm" type="button" @click="nativeShare(i)">
            <AppIcon name="share" :size="15" :stroke="2" />{{ t('share.link.more') }}
          </button>
        </div>
      </div>
    </section>

    <h3 class="group__header">{{ t('share.byUser') }}</h3>
    <div class="add">
      <UserSearch class="add__search" :exclude="excluded" :placeholder="t('share.addPlaceholder', { at: '@' })" @select="add" />
      <div class="segmented add__role" role="radiogroup" :aria-label="t('share.permission')">
        <label><input v-model="newRole" type="radio" name="user-role" value="viewer" />{{ t('share.roleView') }}</label>
        <label><input v-model="newRole" type="radio" name="user-role" value="editor" />{{ t('share.roleEdit') }}</label>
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
          <option value="viewer">{{ t('share.roleView') }}</option>
          <option value="editor">{{ t('share.roleEdit') }}</option>
        </select>
        <button class="icon-btn icon-btn--sm revoke" :title="t('share.revoke')" :aria-label="`${t('share.revoke')}: ${s.user.displayName}`" @click="remove(s)">
          <AppIcon name="minus" :size="14" :stroke="3" />
        </button>
      </div>
    </div>
  </BaseModal>
</template>

<style scoped>
.links {
  margin-bottom: 24px;
}
.links__new {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
}
.links__row {
  display: flex;
  gap: 8px;
}
.links__expiry {
  flex: 1;
  min-width: 0;
}
.hint-text {
  margin: 0;
  color: var(--c-muted);
  font-size: 0.8125rem;
}
.link {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding: 12px 14px;
  box-shadow: none;
  border: 1px solid var(--c-border);
}
.link__head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.link__meta {
  color: var(--c-muted);
  font-size: 0.8125rem;
}
.link__revoke {
  margin-left: auto;
  color: var(--c-danger);
}
.link__url {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--c-fill);
  font-size: 0.8125rem;
  overflow-wrap: anywhere;
  user-select: all;
}
.link__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.link__wa {
  --btn-bg: #25d366;
  --btn-fg: #0b2e17;
}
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
