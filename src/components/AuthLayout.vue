<script setup>
import { useI18n } from 'vue-i18n';
import PrefsSwitcher from './PrefsSwitcher.vue';
import AppLogo from './AppLogo.vue';

defineProps({ title: String, subtitle: String });
const { t } = useI18n();
</script>

<template>
  <div class="auth">
    <div class="auth__glow" aria-hidden="true" />
    <PrefsSwitcher compact class="auth__prefs" />
    <main class="auth__column">
      <AppLogo :size="76" class="auth__logo" />
      <h1 class="auth__title">{{ title }}</h1>
      <p class="auth__subtitle">{{ subtitle }}</p>
      <slot />
    </main>
    <p class="auth__tagline">{{ t('app.tagline') }}</p>
  </div>
</template>

<style scoped>
.auth {
  position: relative;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: calc(72px + var(--safe-top)) 20px calc(24px + var(--safe-bottom));
  overflow: hidden;
  isolation: isolate;
}
.auth__glow {
  position: absolute;
  inset: -20% -10% auto;
  height: 70%;
  z-index: -1;
  background: radial-gradient(40% 50% at 30% 40%, rgba(67, 224, 160, 0.28), transparent 70%),
    radial-gradient(35% 45% at 70% 30%, rgba(10, 107, 96, 0.22), transparent 70%);
  filter: blur(40px);
}
:root[data-theme='dark'] .auth__glow {
  opacity: 0.55;
}
.auth__prefs {
  position: absolute;
  top: calc(16px + var(--safe-top));
  right: 16px;
}
.auth__column {
  width: 100%;
  max-width: 380px;
  margin: auto 0;
  text-align: center;
}
.auth__logo {
  margin-bottom: 20px;
}
.auth__logo :deep(svg) {
  filter: drop-shadow(0 8px 24px rgba(11, 132, 87, 0.35));
}
.auth__title {
  font-size: 2rem;
  margin: 0 0 6px;
}
.auth__subtitle {
  color: var(--c-muted);
  font-size: 1.0625rem;
  margin: 0 0 28px;
}
.auth__column :deep(form),
.auth__column :deep(.google),
.auth__column :deep(.unreachable) {
  text-align: left;
}
.auth__tagline {
  margin: 32px 0 0;
  font-size: 0.8125rem;
  color: var(--c-muted);
}
@media (max-width: 767px) {
  .auth {
    padding-top: calc(64px + var(--safe-top));
  }
  .auth__title {
    font-size: 1.75rem;
  }
}
</style>
