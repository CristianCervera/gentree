<script setup>
import { computed } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { useI18n } from 'vue-i18n';
import { assetUrl } from '@/api/http.js';
import { initials } from '@/utils/family.js';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ data: { type: Object, required: true } });
const { t } = useI18n();
const person = computed(() => props.data.person);
const photo = computed(() => assetUrl(person.value.photoUrl));
</script>

<template>
  <div class="pnode" :class="{ 'pnode--root': data.isRoot, 'pnode--selected': data.isSelected }">
    <Handle type="target" :position="Position.Top" class="pnode__handle" :connectable="false" />
    <span v-if="data.isRoot" class="pnode__root" :title="t('editor.rootPerson')">
      <AppIcon name="starFill" :size="13" />
      <span class="sr-only">{{ t('editor.rootPerson') }}</span>
    </span>
    <div class="pnode__photo monogram">
      <img v-if="photo" :src="photo" :alt="person.name" draggable="false" loading="lazy" />
      <span v-else>{{ initials(person.name) }}</span>
    </div>
    <div class="pnode__name" :title="person.name">{{ person.name }}</div>
    <div v-if="person.description" class="pnode__desc" :title="person.description">{{ person.description }}</div>
    <Handle type="source" :position="Position.Bottom" class="pnode__handle" :connectable="false" />
  </div>
</template>

<style scoped>
.pnode {
  position: relative;
  width: 180px;
  height: 196px;
  padding: 18px 14px 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  border-radius: 24px;
  background: var(--c-surface);
  box-shadow: var(--shadow);
  cursor: pointer;
  transition: transform 0.3s var(--ease), box-shadow 0.3s var(--ease);
}
:root[data-theme='dark'] .pnode {
  box-shadow: var(--shadow), inset 0 0 0 1px rgba(255, 255, 255, 0.07);
}
.pnode:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
}
.pnode--selected {
  box-shadow: 0 0 0 3px var(--c-primary), var(--shadow-lg);
}
:root[data-theme='dark'] .pnode--selected {
  box-shadow: 0 0 0 3px var(--c-primary), var(--shadow-lg);
}
.pnode__root {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--c-accent-soft);
  color: var(--c-star);
}
.pnode__photo {
  width: 92px;
  height: 92px;
  margin-bottom: 12px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-size: 2rem;
  font-weight: 600;
  box-shadow: 0 0 0 3px var(--c-surface), 0 4px 12px rgba(0, 0, 0, 0.12);
}
.pnode__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pnode__name {
  max-width: 100%;
  font-size: 0.9375rem;
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pnode__desc {
  margin-top: 3px;
  font-size: 0.75rem;
  line-height: 1.35;
  color: var(--c-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.pnode__handle {
  opacity: 0;
  pointer-events: none;
}
</style>
