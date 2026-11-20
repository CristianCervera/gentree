<script setup>
import { computed } from 'vue';
import { assetUrl } from '@/api/http.js';
import { initials } from '@/utils/family.js';

const props = defineProps({
  name: { type: String, default: '' },
  src: { type: String, default: null },
  size: { type: Number, default: 36 },
});

const url = computed(() => assetUrl(props.src));
</script>

<template>
  <span class="avatar monogram" :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.4}px` }">
    <img v-if="url" :src="url" :alt="name" referrerpolicy="no-referrer" loading="lazy" />
    <template v-else>{{ initials(name) }}</template>
  </span>
</template>

<style scoped>
.avatar {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 50%;
  overflow: hidden;
  font-weight: 600;
  letter-spacing: 0.01em;
  user-select: none;
}
.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
