<script setup>
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { API_URL } from '@/api/http.js';
import AppIcon from '@/components/AppIcon.vue';
import AppLogo from '@/components/AppLogo.vue';

/**
 * Diagnóstico de conexión con el backend, pensado para verse desde el móvil.
 * Distingue: dirección mal configurada, servidor caído, bloqueo CORS (CLIENT_URL) y base de datos.
 */
const { t } = useI18n();
const origin = window.location.origin;
const apiBase = API_URL || origin;
const checks = ref([]);
const verdict = ref(null); // { level: 'ok'|'warn'|'error', key, params }
const running = ref(false);

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function run() {
  running.value = true;
  checks.value = [];
  verdict.value = null;
  const add = (key, ok, detail = '') => checks.value.push({ key, ok, detail });

  // 1) ¿Está configurada la dirección del servidor?
  add('configured', Boolean(API_URL), API_URL || t('status.sameOrigin'));
  if (/^https?:\/\/gentree\.onrender\.com$/i.test(API_URL)) {
    verdict.value = { level: 'error', key: 'status.v.otherServer' };
  }

  // 2) Petición normal (con CORS)
  let health = null;
  let corsFailed = false;
  const started = performance.now();
  try {
    const res = await withTimeout(fetch(`${apiBase}/api/health`, { cache: 'no-store' }), 75000);
    const text = await res.text();
    try {
      health = JSON.parse(text);
    } catch {
      health = null;
    }
    const secs = ((performance.now() - started) / 1000).toFixed(1);
    if (!res.ok || !health || health.ok !== true) {
      add('reach', false, `HTTP ${res.status} · ${text.slice(0, 80)}`);
      verdict.value ||= { level: 'error', key: 'status.v.notGenTree' };
    } else {
      add('reach', true, t('status.answeredIn', { s: secs }));
    }
  } catch (e) {
    if (e.message === 'timeout') {
      add('reach', false, t('status.timeout'));
      verdict.value ||= { level: 'error', key: 'status.v.down' };
    } else {
      corsFailed = true;
    }
  }

  // 3) Si falló sin respuesta, ¿es el servidor o es CORS? (no-cors llega aunque CORS bloquee)
  if (corsFailed) {
    try {
      await withTimeout(fetch(`${apiBase}/api/health`, { mode: 'no-cors', cache: 'no-store' }), 75000);
      // Responde "algo", pero sin permiso CORS: o CLIENT_URL no coincide, o es Render diciendo que
      // no hay ningún servicio en esa dirección (eso también llega sin CORS). Damos las dos pistas.
      add('reach', false, t('status.answersWithoutCors'));
      verdict.value ||= { level: 'error', key: 'status.v.corsOrNoService', params: { origin, health: `${apiBase}/api/health` } };
    } catch {
      add('reach', false, t('status.unreachable'));
      verdict.value ||= { level: 'error', key: 'status.v.unreachable' };
    }
  } else if (health) {
    add('cors', true, origin);
  }

  // 4) Base de datos y configuración
  if (health?.ok) {
    if (health.db === 'ok') add('db', true, t('status.dbOk'));
    else if (health.db === 'starting') add('db', false, t('status.dbStarting'));
    else if (health.db === 'error') add('db', false, health.dbError || '');
    else add('db', true, t('status.dbUnknown'));
    if (health.db === 'error') verdict.value ||= { level: 'error', key: 'status.v.db', params: { detail: health.dbError || '' } };
    else if (health.db === 'starting') verdict.value ||= { level: 'warn', key: 'status.v.dbStarting' };
    try {
      const cfg = await (await fetch(`${apiBase}/api/config`, { cache: 'no-store' })).json();
      add('google', Boolean(cfg.googleClientId), cfg.googleClientId ? t('status.googleOn') : t('status.googleOff'));
    } catch {
      /* ya informado arriba */
    }
    verdict.value ||= { level: 'ok', key: 'status.v.ok' };
  }
  running.value = false;
}

onMounted(run);
</script>

<template>
  <div class="page status">
    <AppLogo :size="56" class="status__logo" />
    <h1>{{ t('status.title') }}</h1>
    <p class="muted">{{ t('status.intro') }}</p>

    <div v-if="verdict" class="verdict" :class="`verdict--${verdict.level}`" role="status">
      <AppIcon :name="verdict.level === 'ok' ? 'check' : 'close'" :size="18" :stroke="2.6" />
      <span>{{ t(verdict.key, verdict.params || {}) }}</span>
    </div>
    <div v-else-if="running" class="verdict verdict--wait" role="status">
      <span class="spinner" aria-hidden="true" />
      <span>{{ t('status.running') }}</span>
    </div>

    <section class="group">
      <h3 class="group__header">{{ t('status.checks') }}</h3>
      <div class="group__body">
        <div v-for="c in checks" :key="c.key + c.detail" class="row-item">
          <span class="dot" :class="c.ok ? 'dot--ok' : 'dot--bad'"><AppIcon :name="c.ok ? 'check' : 'close'" :size="13" :stroke="3" /></span>
          <span class="row-item__body">
            <span class="row-item__title">{{ t(`status.c.${c.key}`) }}</span>
            <span class="detail">{{ c.detail }}</span>
          </span>
        </div>
        <div v-if="running" class="row-item"><span class="spinner" /></div>
      </div>
      <p class="group__footer">{{ t('status.thisPage', { origin }) }}</p>
    </section>

    <div class="actions">
      <button class="btn btn-tinted btn-pill" :disabled="running" @click="run">{{ t('auth.retry') }}</button>
      <RouterLink to="/login" class="btn btn-plain">{{ t('common.back') }}</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.status {
  max-width: 620px;
}
.status__logo {
  margin-bottom: 12px;
}
.verdict {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 20px 0 28px;
  padding: 14px 16px;
  border-radius: var(--radius);
  font-weight: 500;
  line-height: 1.45;
}
.verdict .icon {
  margin-top: 2px;
}
.verdict--ok {
  background: var(--c-primary-soft);
  color: var(--c-primary);
}
.verdict--warn,
.verdict--wait {
  background: var(--c-accent-soft);
  color: var(--c-text);
}
.verdict--error {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}
.dot {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: #fff;
  flex-shrink: 0;
}
.dot--ok {
  background: #34c759;
}
.dot--bad {
  background: #ff3b30;
}
.detail {
  font-size: 0.8125rem;
  color: var(--c-muted);
  overflow-wrap: anywhere;
}
.actions {
  display: flex;
  gap: 8px;
}
</style>
