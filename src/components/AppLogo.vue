<script setup>
/** Logo de GenTree: icono (copa de árbol formada por nodos conectados) y, opcionalmente, el nombre. */
defineProps({
  size: { type: Number, default: 32 },
  wordmark: Boolean,
});
const uid = `gt${Math.random().toString(36).slice(2, 8)}`;
</script>

<template>
  <span class="logo">
    <svg :width="size" :height="size" viewBox="0 0 1024 1024" role="img" aria-label="GenTree" class="logo__icon">
      <defs>
        <linearGradient :id="`${uid}-bg`" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stop-color="#43E0A0" />
          <stop offset="0.5" stop-color="#16A57B" />
          <stop offset="1" stop-color="#0A6B60" />
        </linearGradient>
        <linearGradient :id="`${uid}-gl`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".25" />
          <stop offset=".45" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="232" :fill="`url(#${uid}-bg)`" />
      <rect width="1024" height="1024" rx="232" :fill="`url(#${uid}-gl)`" />
      <g fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round">
        <path d="M512 380 V812" />
        <path d="M512 668 C512 600 400 600 352 528" stroke-opacity=".85" />
        <path d="M512 668 C512 600 624 600 672 528" stroke-opacity=".85" />
      </g>
      <circle cx="512" cy="364" r="136" fill="#fff" />
      <circle cx="344" cy="514" r="100" fill="#fff" fill-opacity=".84" />
      <circle cx="680" cy="514" r="100" fill="#fff" fill-opacity=".84" />
    </svg>
    <span v-if="wordmark" class="logo__word" :style="{ fontSize: `${size * 0.6}px` }">GenTree</span>
  </span>
</template>

<style scoped>
.logo {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
}
.logo__icon {
  flex-shrink: 0;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.12));
}
.logo__word {
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--c-text);
}
</style>
