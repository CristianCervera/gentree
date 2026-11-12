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
// Color estable a partir del nombre
const hue = computed(() => [...props.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
</script>

<template>
  <span
    class="avatar"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.38}px`, '--hue': hue }"
    :title="name"
  >
    <img v-if="url" :src="url" :alt="name" referrerpolicy="no-referrer" />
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
  font-weight: 700;
  color: hsl(var(--hue) 35% 30%);
  background: hsl(var(--hue) 40% 88%);
  user-select: none;
}
.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
