<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import { useToastStore } from '@/stores/toast.js';
import { errorMessage } from '@/api/http.js';
import UserAvatar from '@/components/UserAvatar.vue';
import PrefsSwitcher from '@/components/PrefsSwitcher.vue';

const { t } = useI18n();
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();
const displayName = ref(auth.user.displayName);
const saving = ref(false);

async function save() {
  saving.value = true;
  try {
    await auth.updateProfile({ displayName: displayName.value });
    toast.success(t('profile.updated'));
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    saving.value = false;
  }
}

function logout() {
  auth.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <div class="page profile">
    <h1>{{ t('profile.title') }}</h1>

    <section class="card profile__card">
      <div class="row profile__head">
        <UserAvatar :name="auth.user.displayName" :src="auth.user.avatarUrl" :size="64" />
        <div class="profile__id">
          <strong>{{ '@' + auth.user.username }}</strong>
          <div class="muted">{{ auth.user.email || t('profile.noEmail') }}</div>
          <div class="row profile__badges">
            <span v-if="auth.user.hasPassword" class="badge">{{ t('profile.withPassword') }}</span>
            <span v-if="auth.user.hasGoogle" class="badge badge-primary">{{ t('profile.withGoogle') }}</span>
          </div>
        </div>
      </div>
      <form @submit.prevent="save">
        <div class="field">
          <label for="dn">{{ t('profile.displayName') }}</label>
          <input id="dn" v-model="displayName" required maxlength="100" />
        </div>
        <button class="btn btn-primary" :disabled="saving">{{ t('common.save') }}</button>
      </form>
    </section>

    <section class="card profile__card">
      <h2>{{ t('prefs.title') }}</h2>
      <p class="hint">{{ t('prefs.hint') }}</p>
      <PrefsSwitcher />
    </section>

    <p class="muted profile__legal">
      <RouterLink to="/privacy">{{ t('auth.privacy') }}</RouterLink> · <RouterLink to="/terms">{{ t('auth.terms') }}</RouterLink>
    </p>

    <button class="btn btn-danger btn-block profile__logout" @click="logout">{{ t('nav.logout') }}</button>
  </div>
</template>

<style scoped>
.profile {
  max-width: 560px;
}
.profile__card {
  padding: 24px;
  margin-bottom: 16px;
}
.profile__head {
  gap: 16px;
  margin-bottom: 24px;
}
.profile__id {
  min-width: 0;
  overflow-wrap: anywhere;
}
.profile__badges {
  margin-top: 6px;
  flex-wrap: wrap;
}
.profile__logout {
  display: none;
}
.profile__legal {
  font-size: 0.85rem;
  text-align: center;
}
@media (max-width: 640px) {
  .profile__card {
    padding: 18px;
  }
  .profile__logout {
    display: flex;
  }
}
</style>
