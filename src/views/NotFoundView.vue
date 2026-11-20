<script setup>
import { useI18n } from 'vue-i18n';
import AppIcon from '@/components/AppIcon.vue';

const { t } = useI18n();
</script>

<template>
  <div class="page notfound">
    <span class="notfound__icon"><AppIcon name="tree" :size="48" :stroke="1.5" /></span>
    <h1>{{ t('notFound.title') }}</h1>
    <p class="muted">{{ t('notFound.text') }}</p>
    <RouterLink to="/" class="btn btn-primary btn-lg btn-pill">{{ t('notFound.home') }}</RouterLink>
  </div>
</template>

<style scoped>
.notfound {
  min-height: 70dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.notfound__icon {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  margin-bottom: 20px;
  border-radius: 28px;
  background: var(--c-primary-soft);
  color: var(--c-primary);
}
.notfound p {
  margin-bottom: 24px;
}
</style>
