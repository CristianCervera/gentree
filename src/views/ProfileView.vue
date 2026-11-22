<script setup>
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import { confirmDialog } from '@/services/confirm.js';
import UserAvatar from '@/components/UserAvatar.vue';
import PrefsSwitcher from '@/components/PrefsSwitcher.vue';
import AppIcon from '@/components/AppIcon.vue';
import ChangePasswordDialog from '@/components/ChangePasswordDialog.vue';
import AppearanceSettings from '@/components/AppearanceSettings.vue';

const { t } = useI18n();
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const displayName = ref(auth.user.displayName);
const saving = ref(false);
const showPassword = ref(false);
watch(
  () => auth.user?.displayName,
  (v) => v && (displayName.value = v),
);

async function save() {
  if (!displayName.value.trim() || displayName.value === auth.user.displayName) return;
  saving.value = true;
  try {
    await auth.updateProfile({ displayName: displayName.value.trim() });
    toast.success(t('profile.updated'));
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    saving.value = false;
  }
}

async function logout() {
  const ok = await confirmDialog({ title: t('profile.confirmLogout'), confirmLabel: t('nav.logout'), destructive: true });
  if (!ok) return;
  auth.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <div class="page settings">
    <h1>{{ t('nav.settings') }}</h1>

    <section class="profile-card">
      <UserAvatar :name="auth.user.displayName" :src="auth.user.avatarUrl" :size="84" />
      <h2 class="profile-card__name">{{ auth.user.displayName }}</h2>
      <p class="profile-card__user">{{ '@' + auth.user.username }}<template v-if="auth.user.email"> · {{ auth.user.email }}</template></p>
      <div class="profile-card__badges">
        <span v-if="auth.user.hasPassword" class="badge"><AppIcon name="lock" :size="12" :stroke="2.2" />{{ t('profile.withPassword') }}</span>
        <span v-if="auth.user.hasGoogle" class="badge badge-primary"><AppIcon name="globe" :size="12" :stroke="2.2" />{{ t('profile.withGoogle') }}</span>
      </div>
    </section>

    <form class="group" @submit.prevent="save">
      <h3 class="group__header">{{ t('profile.account') }}</h3>
      <div class="group__body">
        <label class="row-item name-row">
          <span class="name-row__label">{{ t('profile.displayName') }}</span>
          <input
            v-model="displayName"
            class="name-row__input"
            required
            maxlength="100"
            autocomplete="name"
            @blur="save"
            @keydown.enter.prevent="$event.target.blur()"
          />
          <span v-if="saving" class="spinner" aria-hidden="true" />
        </label>
      </div>
      <p class="group__footer">{{ t('profile.displayNameHint') }}</p>
    </form>

    <section class="group">
      <h3 class="group__header">{{ t('password.security') }}</h3>
      <div class="group__body" style="--sep-inset: 58px">
        <button class="row-item row-button" @click="showPassword = true">
          <span class="row-item__icon" style="background: #ff9f0a"><AppIcon name="lock" :size="18" :stroke="2" /></span>
          <span class="row-item__body">
            <span class="row-item__title">{{ auth.user.hasPassword ? t('password.change') : t('password.create') }}</span>
          </span>
          <AppIcon name="chevronRight" :size="16" :stroke="2.4" class="row-item__chevron" />
        </button>
      </div>
    </section>

    <section class="group">
      <h3 class="group__header">{{ t('prefs.title') }}</h3>
      <div class="group__body prefs-body">
        <PrefsSwitcher />
      </div>
      <p class="group__footer">{{ t('prefs.hint') }}</p>
    </section>

    <section class="group">
      <h3 class="group__header">{{ t('appearance.title') }}</h3>
      <div class="group__body prefs-body">
        <AppearanceSettings />
      </div>
      <p class="group__footer">{{ t('appearance.hint') }}</p>
    </section>

    <section class="group">
      <h3 class="group__header">{{ t('profile.legal') }}</h3>
      <div class="group__body" style="--sep-inset: 58px">
        <RouterLink to="/privacy" class="row-item">
          <span class="row-item__icon" style="background: #0a84ff"><AppIcon name="shield" :size="18" :stroke="2" /></span>
          <span class="row-item__body"><span class="row-item__title">{{ t('profile.privacy') }}</span></span>
          <AppIcon name="chevronRight" :size="16" :stroke="2.4" class="row-item__chevron" />
        </RouterLink>
        <RouterLink to="/terms" class="row-item">
          <span class="row-item__icon" style="background: #8e8e93"><AppIcon name="doc" :size="18" :stroke="2" /></span>
          <span class="row-item__body"><span class="row-item__title">{{ t('profile.terms') }}</span></span>
          <AppIcon name="chevronRight" :size="16" :stroke="2.4" class="row-item__chevron" />
        </RouterLink>
      </div>
    </section>

    <ChangePasswordDialog v-if="showPassword" @close="showPassword = false" />

    <section class="group">
      <div class="group__body">
        <button class="row-item row-item--danger row-item--center" @click="logout">{{ t('nav.logout') }}</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.settings {
  max-width: 640px;
}
.profile-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin: 8px 0 32px;
  text-align: center;
}
.profile-card__name {
  margin: 10px 0 0;
  font-size: 1.5rem;
}
.profile-card__user {
  margin: 0;
  color: var(--c-muted);
  overflow-wrap: anywhere;
}
.profile-card__badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: 8px;
}
.name-row {
  cursor: text;
}
.name-row__label {
  flex-shrink: 0;
}
.name-row__input {
  flex: 1;
  min-width: 0;
  min-height: 32px;
  border: none;
  background: transparent;
  color: var(--c-muted);
  font: inherit;
  text-align: right;
}
.name-row__input:focus {
  outline: none;
  color: var(--c-text);
}
.name-row .spinner {
  width: 16px;
  height: 16px;
}
.row-button {
  width: 100%;
  border: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.prefs-body {
  padding: 16px;
}
@media (max-width: 767px) {
  .name-row__input {
    font-size: 17px;
  }
}
</style>
