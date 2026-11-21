<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Gráfica de barras de una sola serie (sin leyenda: el título la nombra).
 * Barras finas (≤ 24 px) con la punta redondeada 4 px, 2 px de separación, rejilla fina,
 * tooltip por barra al pasar el ratón o con las flechas, y tabla accesible.
 */
const props = defineProps({
  title: { type: String, required: true },
  data: { type: Array, required: true }, // [{ day: 'YYYY-MM-DD', n }]
  unit: { type: String, default: '' },
});
const { t, locale } = useI18n();

const H = 168;
const PAD = { top: 12, right: 4, bottom: 24, left: 32 };
const root = ref(null);
const width = ref(600);
const active = ref(-1);
let ro;
onMounted(() => {
  ro = new ResizeObserver(([e]) => (width.value = Math.max(240, e.contentRect.width)));
  ro.observe(root.value);
});
onBeforeUnmount(() => ro?.disconnect());

function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s * 4 >= v);
  return step * 4;
}

const total = computed(() => props.data.reduce((s, d) => s + d.n, 0));
const max = computed(() => niceMax(Math.max(0, ...props.data.map((d) => d.n))));
const ticks = computed(() => [0, 1, 2, 3, 4].map((i) => (max.value / 4) * i));
const plotW = computed(() => width.value - PAD.left - PAD.right);
const plotH = H - PAD.top - PAD.bottom;
const slot = computed(() => plotW.value / Math.max(1, props.data.length));
const barW = computed(() => Math.max(2, Math.min(24, slot.value - 2)));
const y = (v) => PAD.top + plotH - (v / max.value) * plotH;

/** Barra con solo la punta (arriba) redondeada; la base queda recta sobre el eje. */
function barPath(i, n) {
  const x = PAD.left + i * slot.value + (slot.value - barW.value) / 2;
  const top = y(n);
  const base = PAD.top + plotH;
  const h = base - top;
  if (h <= 0) return '';
  const r = Math.min(4, barW.value / 2, h);
  const w = barW.value;
  return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`;
}

const fmtDay = (day, opts = { day: 'numeric', month: 'short' }) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(locale.value, opts);

const xLabels = computed(() => {
  const n = props.data.length;
  if (!n) return [];
  return [0, Math.floor((n - 1) / 2), n - 1].map((i) => ({ i, text: fmtDay(props.data[i].day) }));
});

const tip = computed(() => {
  const d = props.data[active.value];
  if (!d) return null;
  const cx = PAD.left + active.value * slot.value + slot.value / 2;
  return { d, left: Math.min(Math.max(cx, 60), width.value - 60), top: y(d.n) };
});

function onKey(e) {
  const n = props.data.length;
  if (!n) return;
  if (e.key === 'ArrowRight') active.value = Math.min(n - 1, active.value + 1);
  else if (e.key === 'ArrowLeft') active.value = active.value < 0 ? n - 1 : Math.max(0, active.value - 1);
  else if (e.key === 'Home') active.value = 0;
  else if (e.key === 'End') active.value = n - 1;
  else return;
  e.preventDefault();
}
</script>

<template>
  <figure class="chart card">
    <figcaption class="chart__head">
      <span class="chart__title">{{ title }}</span>
      <span class="chart__total">{{ total.toLocaleString(locale) }}</span>
    </figcaption>
    <div ref="root" class="chart__plot">
      <svg
        :width="width"
        :height="H"
        role="img"
        :aria-label="t('admin.chartAria', { title, total })"
        tabindex="0"
        @keydown="onKey"
        @blur="active = -1"
        @mouseleave="active = -1"
      >
        <g class="chart__grid">
          <g v-for="v in ticks" :key="v">
            <line :x1="PAD.left" :x2="width - PAD.right" :y1="y(v)" :y2="y(v)" :class="{ base: v === 0 }" />
            <text :x="PAD.left - 8" :y="y(v)" dy="0.32em" text-anchor="end">{{ v.toLocaleString(locale) }}</text>
          </g>
        </g>
        <g>
          <path
            v-for="(d, i) in data"
            :key="d.day"
            :d="barPath(i, d.n)"
            class="chart__bar"
            :class="{ dim: active >= 0 && active !== i }"
          />
        </g>
        <text
          v-for="l in xLabels"
          :key="l.i"
          class="chart__xlabel"
          :x="PAD.left + l.i * slot + slot / 2"
          :y="H - 6"
          :text-anchor="l.i === 0 ? 'start' : l.i === data.length - 1 ? 'end' : 'middle'"
        >{{ l.text }}</text>
        <!-- Zonas de acierto: toda la columna, más grande que la barra -->
        <rect
          v-for="(d, i) in data"
          :key="'hit' + d.day"
          :x="PAD.left + i * slot"
          :y="PAD.top"
          :width="slot"
          :height="plotH"
          fill="transparent"
          @mouseenter="active = i"
        />
      </svg>
      <div v-if="tip" class="chart__tip" :style="{ left: tip.left + 'px', top: tip.top + 'px' }" role="status">
        <strong>{{ tip.d.n.toLocaleString(locale) }} {{ unit }}</strong>
        <span>{{ fmtDay(tip.d.day, { weekday: 'short', day: 'numeric', month: 'long' }) }}</span>
      </div>
    </div>
    <details class="chart__table">
      <summary>{{ t('admin.showTable') }}</summary>
      <table>
        <thead><tr><th scope="col">{{ t('admin.day') }}</th><th scope="col">{{ title }}</th></tr></thead>
        <tbody>
          <tr v-for="d in data" :key="d.day"><td>{{ fmtDay(d.day) }}</td><td>{{ d.n }}</td></tr>
        </tbody>
      </table>
    </details>
  </figure>
</template>

<style scoped>
.chart {
  margin: 0;
  padding: 16px 16px 8px;
  min-width: 0;
}
.chart__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.chart__title {
  font-weight: 600;
}
.chart__total {
  font-size: 1.375rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.chart__plot {
  position: relative;
  width: 100%;
}
.chart__plot svg {
  display: block;
  border-radius: 6px;
}
.chart__grid line {
  stroke: var(--c-border);
  stroke-width: 1;
  shape-rendering: crispEdges;
}
.chart__grid line.base {
  stroke: var(--c-label-3);
  opacity: 0.5;
}
.chart__grid text,
.chart__xlabel {
  fill: var(--c-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.chart__bar {
  fill: var(--c-chart);
  transition: opacity 0.15s;
}
.chart__bar.dim {
  opacity: 0.35;
}
.chart__tip {
  position: absolute;
  transform: translate(-50%, calc(-100% - 10px));
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--c-material-strong);
  box-shadow: var(--shadow);
  font-size: 0.8125rem;
  white-space: nowrap;
  pointer-events: none;
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  backdrop-filter: saturate(180%) blur(20px);
}
.chart__tip span {
  color: var(--c-muted);
}
.chart__table {
  margin-top: 4px;
  font-size: 0.8125rem;
}
.chart__table summary {
  cursor: pointer;
  color: var(--c-muted);
  padding: 6px 0;
}
.chart__table table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 8px;
}
.chart__table th,
.chart__table td {
  text-align: left;
  padding: 4px 0;
  border-bottom: 1px solid var(--c-border);
  font-variant-numeric: tabular-nums;
}
</style>
