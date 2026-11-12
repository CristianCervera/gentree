<script setup>
import { computed } from 'vue';
import { Handle, Position } from '@vue-flow/core';
import { useI18n } from 'vue-i18n';
import { assetUrl } from '@/api/http.js';
import { initials } from '@/utils/family.js';

const props = defineProps({ data: { type: Object, required: true } });
const { t } = useI18n();
const person = computed(() => props.data.person);
const photo = computed(() => assetUrl(person.value.photoUrl));
const hue = computed(() => [...person.value.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
</script>

<template>
  <div class="pnode" :class="{ 'pnode--root': data.isRoot, 'pnode--selected': data.isSelected }">
    <Handle type="target" :position="Position.Top" class="pnode__handle" :connectable="false" />
    <span v-if="data.isRoot" class="pnode__root" :title="t('editor.rootPerson')">★</span>
    <div class="pnode__photo hue-bg" :style="{ '--hue': hue }">
      <img v-if="photo" :src="photo" :alt="person.name" draggable="false" />
      <span v-else>{{ initials(person.name) }}</span>
    </div>
    <div class="pnode__name" :title="person.name">{{ person.name }}</div>
    <div v-if="person.description" class="pnode__desc" :title="person.description">{{ person.description }}</div>
    <Handle type="source" :position="Position.Bottom" class="pnode__handle" :connectable="false" />
  </div>
</template>

<style scoped>
.pnode {
  width: 180px;
  height: 196px;
  padding: 14px 12px 12px;
  background: var(--c-surface);
  border: 2px solid var(--c-border);
  border-radius: 16px;
  box-shadow: var(--shadow);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  cursor: pointer;
  position: relative;
  transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
}
.pnode:hover {
  border-color: #c9c3b3;
  transform: translateY(-1px);
}
.pnode--root {
  border-color: var(--c-accent);
}
.pnode--selected {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 4px var(--c-primary-soft), var(--shadow-lg);
}
.pnode__root {
  position: absolute;
  top: 8px;
  right: 10px;
  color: var(--c-accent);
  font-size: 0.9rem;
}
.pnode__photo {
  width: 84px;
  height: 84px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  font-size: 1.8rem;
  font-weight: 700;
  flex-shrink: 0;
  margin-bottom: 10px;
}
.pnode__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pnode__name {
  font-weight: 700;
  font-size: 0.95rem;
  line-height: 1.2;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pnode__desc {
  margin-top: 4px;
  font-size: 0.78rem;
  color: var(--c-muted);
  line-height: 1.3;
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
