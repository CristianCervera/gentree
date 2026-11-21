<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { adminApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { confirmDialog } from '@/services/confirm.js';
import BaseModal from '@/components/BaseModal.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import AppIcon from '@/components/AppIcon.vue';
import { formatDateTime, relativeTime } from './adminFormat.js';

const props = defineProps({ userId: { type: String, required: true } });
const emit = defineEmits(['close', 'changed', 'deleted']);
const { t, locale } = useI18n();
const auth = useAuthStore();
const toast = useToastStore();

const detail = ref(null);
const error = ref('');
const busy = ref('');
const tempPassword = ref('');

onMounted(async () => {
  try {
    detail.value = await adminApi.user(props.userId);
  } catch (e) {
    error.value = errorMessage(e);
  }
});

const user = computed(() => detail.value?.user);
const isSelf = computed(() => user.value?.id === auth.user.id);
const isStaff = computed(() => ['admin', 'superadmin'].includes(user.value?.role));
/** Un admin gestiona usuarios normales; los superadmins gestionan a todos salvo a sí mismos. */
const canManage = computed(() => user.value && !isSelf.value && (auth.isSuperadmin || !isStaff.value));

async function run(key, fn) {
  busy.value = key;
  try {
    await fn();
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    busy.value = '';
  }
}

function setUser(u) {
  detail.value.user = { ...detail.value.user, ...u };
  emit('changed', detail.value.user);
}

const changeRole = (role) =>
  run('role', async () => {
    if (role === user.value.role) return;
    if (role === 'superadmin') {
      const ok = await confirmDialog({
        title: t('admin.confirmSuperTitle', { name: user.value.displayName }),
        message: t('admin.confirmSuperMsg'),
        confirmLabel: t('admin.makeSuper'),
      });
      if (!ok) return;
    }
    const { user: u } = await adminApi.updateUser(user.value.id, { role });
    setUser(u);
    toast.success(t('admin.roleChanged'));
  });

const toggleDisabled = () =>
  run('disable', async () => {
    const disabling = !user.value.disabled;
    if (disabling) {
      const ok = await confirmDialog({
        title: t('admin.confirmDisableTitle', { name: user.value.displayName }),
        message: t('admin.confirmDisableMsg'),
        confirmLabel: t('admin.disable'),
        destructive: true,
      });
      if (!ok) return;
    }
    const { user: u } = await adminApi.updateUser(user.value.id, { disabled: disabling });
    setUser(u);
    toast.success(disabling ? t('admin.disabledOk') : t('admin.enabledOk'));
  });

const resetPassword = () =>
  run('reset', async () => {
    const ok = await confirmDialog({
      title: t('admin.confirmResetTitle', { name: user.value.displayName }),
      message: t('admin.confirmResetMsg'),
      confirmLabel: t('admin.resetPassword'),
    });
    if (!ok) return;
    const { password } = await adminApi.resetPassword(user.value.id);
    tempPassword.value = password;
    setUser({ hasPassword: true });
  });

async function copyPassword() {
  try {
    await navigator.clipboard.writeText(tempPassword.value);
    toast.success(t('admin.copied'));
  } catch {
    /* sin permiso de portapapeles: la contraseña sigue visible para copiarla a mano */
  }
}

const removeUser = () =>
  run('delete', async () => {
    const ok = await confirmDialog({
      title: t('admin.confirmDeleteUserTitle', { name: user.value.displayName }),
      message: t('admin.confirmDeleteUserMsg', { n: detail.value.trees.length }),
      confirmLabel: t('common.delete'),
      destructive: true,
    });
    if (!ok) return;
    await adminApi.deleteUser(user.value.id);
    toast.success(t('admin.userDeleted'));
    emit('deleted', user.value.id);
  });
</script>

<template>
  <BaseModal :title="t('admin.userDetail')" width="560px" @close="emit('close')">
    <p v-if="error" class="empty">{{ error }}</p>
    <div v-else-if="!detail" class="center"><span class="spinner" /></div>
    <template v-else>
      <section class="head">
        <UserAvatar :name="user.displayName" :src="user.avatarUrl" :size="64" />
        <div class="head__text">
          <h3>{{ user.displayName }}</h3>
          <p class="muted">@{{ user.username }}<template v-if="user.email"> · {{ user.email }}</template></p>
          <div class="badges">
            <span class="badge" :class="{ 'badge-primary': isStaff }">{{ t(`admin.roles.${user.role}`) }}</span>
            <span v-if="user.disabled" class="badge badge-danger">{{ t('admin.disabled') }}</span>
            <span v-if="user.hasPassword" class="badge"><AppIcon name="lock" :size="12" :stroke="2.2" />{{ t('profile.withPassword') }}</span>
            <span v-if="user.hasGoogle" class="badge"><AppIcon name="globe" :size="12" :stroke="2.2" />{{ t('profile.withGoogle') }}</span>
          </div>
        </div>
      </section>

      <dl class="facts">
        <div><dt>{{ t('admin.memberSince') }}</dt><dd>{{ formatDateTime(user.createdAt, locale) }}</dd></div>
        <div><dt>{{ t('admin.lastSeen') }}</dt><dd>{{ relativeTime(user.lastLoginAt, locale, t) }}</dd></div>
        <div><dt>{{ t('admin.kpi.trees') }}</dt><dd>{{ detail.trees.length }}</dd></div>
        <div><dt>{{ t('admin.sharedWithUser') }}</dt><dd>{{ detail.sharedWith }}</dd></div>
        <div><dt>{{ t('admin.messagesSent') }}</dt><dd>{{ detail.messages }}</dd></div>
      </dl>

      <section v-if="detail.trees.length" class="group">
        <h4 class="group__header">{{ t('admin.ownedTrees') }}</h4>
        <div class="group__body">
          <RouterLink v-for="tr in detail.trees" :key="tr.id" :to="`/trees/${tr.id}`" class="row-item" @click="emit('close')">
            <span class="row-item__body">
              <span class="row-item__title">{{ tr.name }}</span>
              <span class="row-item__subtitle">{{ t('common.persons', { n: Number(tr.personCount) }, Number(tr.personCount)) }}</span>
            </span>
            <AppIcon name="chevronRight" :size="16" :stroke="2.4" class="row-item__chevron" />
          </RouterLink>
        </div>
      </section>

      <div v-if="tempPassword" class="temp" role="status">
        <p class="temp__title">{{ t('admin.tempPassword') }}</p>
        <div class="temp__row">
          <code>{{ tempPassword }}</code>
          <button class="btn btn-sm btn-tinted" @click="copyPassword">{{ t('admin.copy') }}</button>
        </div>
        <p class="temp__hint">{{ t('admin.tempPasswordHint') }}</p>
      </div>

      <template v-if="canManage">
        <section v-if="auth.isSuperadmin" class="group">
          <h4 class="group__header">{{ t('admin.role') }}</h4>
          <div class="segmented segmented--fit" role="radiogroup" :aria-label="t('admin.role')">
            <label v-for="r in ['user', 'admin', 'superadmin']" :key="r">
              <input type="radio" name="role" :value="r" :checked="user.role === r" :disabled="!!busy" @change="changeRole(r)" />
              {{ t(`admin.roles.${r}`) }}
            </label>
          </div>
          <p class="group__footer">{{ t('admin.roleHint') }}</p>
        </section>

        <section class="group">
          <div class="group__body">
            <button class="row-item action" :disabled="!!busy" @click="resetPassword">
              <span class="row-item__icon" style="background: #ff9f0a"><AppIcon name="lock" :size="18" :stroke="2" /></span>
              <span class="row-item__body"><span class="row-item__title">{{ t('admin.resetPassword') }}</span></span>
              <span v-if="busy === 'reset'" class="spinner small" />
            </button>
            <button class="row-item action" :disabled="!!busy" @click="toggleDisabled">
              <span class="row-item__icon" :style="{ background: user.disabled ? '#30d158' : '#8e8e93' }">
                <AppIcon :name="user.disabled ? 'check' : 'close'" :size="18" :stroke="2.2" />
              </span>
              <span class="row-item__body"><span class="row-item__title">{{ user.disabled ? t('admin.enable') : t('admin.disable') }}</span></span>
              <span v-if="busy === 'disable'" class="spinner small" />
            </button>
          </div>
        </section>

        <section v-if="auth.isSuperadmin" class="group">
          <div class="group__body">
            <button class="row-item row-item--danger row-item--center action" :disabled="!!busy" @click="removeUser">
              {{ t('admin.deleteUser') }}
            </button>
          </div>
          <p class="group__footer">{{ t('admin.deleteUserHint') }}</p>
        </section>
      </template>
      <p v-else class="note">{{ isSelf ? t('admin.cannotSelf') : t('admin.needSuper') }}</p>
    </template>
  </BaseModal>
</template>

<style scoped>
.center {
  display: flex;
  justify-content: center;
  padding: 40px;
}
.head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.head__text {
  min-width: 0;
}
.head h3 {
  margin: 0;
  font-size: 1.25rem;
}
.head p {
  margin: 2px 0 6px;
  overflow-wrap: anywhere;
}
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.muted {
  color: var(--c-muted);
}
.facts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
  margin: 0 0 24px;
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--c-fill);
}
.facts dt {
  color: var(--c-muted);
  font-size: 0.8125rem;
}
.facts dd {
  margin: 2px 0 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.action {
  width: 100%;
  border: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.action.row-item--danger {
  color: var(--c-danger);
  text-align: center;
}
.action:disabled {
  opacity: 0.6;
  cursor: default;
}
.spinner.small {
  width: 16px;
  height: 16px;
}
.temp {
  margin-bottom: 24px;
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--c-accent-soft);
}
.temp__title {
  margin: 0 0 8px;
  font-weight: 600;
}
.temp__row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.temp code {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--c-surface);
  font-size: 1rem;
  letter-spacing: 0.04em;
  overflow-wrap: anywhere;
  user-select: all;
}
.temp__hint {
  margin: 8px 0 0;
  font-size: 0.8125rem;
  color: var(--c-muted);
}
.note {
  color: var(--c-muted);
  font-size: 0.875rem;
  text-align: center;
}
</style>
