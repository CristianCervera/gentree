<script setup>
import { useI18n } from 'vue-i18n';
import PrefsSwitcher from './PrefsSwitcher.vue';

defineProps({ title: String, subtitle: String });
const { t } = useI18n();
</script>

<template>
  <div class="auth">
    <section class="auth__hero">
      <div class="auth__brand">
        <img src="/favicon.svg" alt="" width="44" height="44" />
        <span>{{ t('app.name') }}</span>
      </div>
      <h1>{{ t('app.tagline') }}</h1>
      <p>{{ t('app.pitch') }}</p>
      <svg class="auth__art" viewBox="0 0 320 180" aria-hidden="true">
        <g stroke="currentColor" stroke-width="3" fill="none" opacity=".55">
          <path d="M80 50v25h80V50M240 50v25h-80M160 75v35M160 110H100v25M160 110h60v25" />
        </g>
        <g>
          <circle cx="80" cy="35" r="16" fill="#f4d58d" />
          <circle cx="160" cy="35" r="16" fill="#e8b48a" />
          <circle cx="240" cy="35" r="16" fill="#f4d58d" />
          <circle cx="100" cy="150" r="16" fill="#cfe5d6" />
          <circle cx="220" cy="150" r="16" fill="#cfe5d6" />
        </g>
      </svg>
    </section>
    <section class="auth__panel">
      <PrefsSwitcher compact class="auth__prefs" />
      <div class="auth__box">
        <h2>{{ title }}</h2>
        <p class="muted">{{ subtitle }}</p>
        <slot />
      </div>
    </section>
  </div>
</template>

<style scoped>
.auth {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: 1.1fr 1fr;
}
.auth__hero {
  background: linear-gradient(160deg, #2f6b4f, #1f4a36);
  padding-top: max(48px, env(safe-area-inset-top));
  color: #f3f1ea;
  padding: 48px clamp(24px, 6vw, 80px);
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.auth__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 800;
  font-size: 1.4rem;
  margin-bottom: 40px;
}
.auth__hero h1 {
  font-size: clamp(1.8rem, 3.4vw, 2.6rem);
  max-width: 16ch;
}
.auth__hero p {
  max-width: 44ch;
  opacity: 0.85;
  font-size: 1.05rem;
}
.auth__art {
  margin-top: 32px;
  width: min(360px, 100%);
  color: #f3f1ea;
}
.auth__panel {
  position: relative;
  display: grid;
  place-items: center;
  padding: 72px 20px calc(32px + var(--safe-bottom));
}
.auth__prefs {
  position: absolute;
  top: 16px;
  right: 16px;
}
.auth__box {
  width: 100%;
  max-width: 380px;
}
@media (max-width: 860px) {
  .auth {
    grid-template-columns: 1fr;
  }
  .auth__hero {
    padding: calc(20px + env(safe-area-inset-top, 0px)) 24px 20px;
  }
  .auth__hero h1 {
    font-size: 1.3rem;
    margin: 0;
  }
  .auth__panel {
    place-items: start center;
    padding-top: 64px;
  }
  .auth__hero p,
  .auth__art {
    display: none;
  }
  .auth__brand {
    margin-bottom: 12px;
  }
}
</style>
