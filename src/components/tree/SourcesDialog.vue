<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';
import AppIcon from '@/components/AppIcon.vue';
import { treesApi } from '@/api/index.js';
import { errorMessage } from '@/api/http.js';
import { useToastStore } from '@/stores/toast.js';
import { confirmDialog } from '@/services/confirm.js';

/**
 * Árboles combinados: los árboles que este árbol incluye. Sus personas se muestran aquí siempre al día
 * (no se copian); en este árbol se pueden unir personas de distintos árboles, por ejemplo como pareja.
 */
const props = defineProps({
  tree: { type: Object, required: true },
  sources: { type: Array, required: true },
  canEdit: Boolean,
});
const emit = defineEmits(['close', 'changed']);
const { t } = useI18n();
const toast = useToastStore();

const mine = ref([]);
const pick = ref('');
const busy = ref(false);
onMounted(async () => {
  if (!props.canEdit) return;
  try {
    const { owned, shared } = await treesApi.list();
    mine.value = [...owned, ...shared];
  } catch {
    mine.value = [];
  }
});
// Árboles que se pueden añadir: los tuyos o compartidos contigo que aún no están incluidos
const candidates = computed(() => {
  const taken = new Set([props.tree.id, ...props.sources.map((s) => s.id)]);
  return mine.value.filter((x) => !taken.has(x.id));
});

async function add() {
  if (!pick.value) return;
  busy.value = true;
  try {
    await treesApi.addSource(props.tree.id, pick.value);
    const name = candidates.value.find((x) => x.id === pick.value)?.name;
    pick.value = '';
    toast.success(t('combine.added', { name }));
    emit('changed');
  } catch (e) {
    toast.error(errorMessage(e));
  } finally {
    busy.value = false;
  }
}

async function remove(source) {
  const ok = await confirmDialog({
    title: t('combine.removeTitle', { name: source.name || t('combine.noAccess') }),
    message: t('combine.removeMsg'),
    confirmLabel: t('combine.remove'),
    destructive: true,
  });
  if (!ok) return;
  try {
    await treesApi.removeSource(props.tree.id, source.id);
    emit('changed');
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
</script>

<template>
  <BaseModal :title="t('combine.title')" width="520px" @close="emit('close')">
    <p class="intro">{{ t('combine.intro') }}</p>

    <section class="group">
      <h3 class="group__header">{{ t('combine.included') }}</h3>
      <p v-if="!sources.length" class="empty-line">{{ t('combine.empty') }}</p>
      <div v-else class="group__body">
        <div v-for="s in sources" :key="s.id" class="row-item">
          <span class="row-item__icon" :class="{ 'row-item__icon--off': !s.accessible }">
            <AppIcon :name="s.accessible ? 'tree' : 'lock'" :size="17" :stroke="2" />
          </span>
          <span class="row-item__body">
            <span class="row-item__title">{{ s.accessible ? s.name : t('combine.noAccess') }}</span>
            <span class="row-item__subtitle">
              <template v-if="s.accessible">{{ t('common.persons', s.personCount) }} · {{ s.ownerName }}</template>
              <template v-else>{{ t('combine.noAccessHint') }}</template>
            </span>
          </span>
          <RouterLink v-if="s.accessible" :to="`/trees/${s.id}`" class="btn btn-sm btn-plain" @click="emit('close')">
            {{ t('common.open') }}
          </RouterLink>
          <button
            v-if="canEdit"
            class="icon-btn icon-btn--sm unlink"
            :aria-label="`${t('combine.remove')}: ${s.name || t('combine.noAccess')}`"
            :title="t('combine.remove')"
            @click="remove(s)"
          >
            <AppIcon name="minus" :size="14" :stroke="3" />
          </button>
        </div>
      </div>
    </section>

    <section v-if="canEdit" class="group">
      <h3 class="group__header">{{ t('combine.addTitle') }}</h3>
      <div v-if="candidates.length" class="add-row">
        <select v-model="pick" class="input" :aria-label="t('combine.addTitle')">
          <option value="" disabled>{{ t('combine.choosePlaceholder') }}</option>
          <option v-for="c in candidates" :key="c.id" :value="c.id">
            {{ c.name }} · {{ t('common.persons', c.personCount) }}
          </option>
        </select>
        <button class="btn btn-primary" :disabled="!pick || busy" @click="add">{{ t('combine.add') }}</button>
      </div>
      <p v-else class="empty-line">{{ t('combine.nothingToAdd') }}</p>
      <p class="group__footer">{{ t('combine.addHint') }}</p>
    </section>
  </BaseModal>
</template>

<style scoped>
.intro {
  margin: 0 0 18px;
  color: var(--c-muted);
  font-size: 0.9375rem;
}
.row-item__icon--off {
  background: var(--c-label-3);
}
.unlink {
  color: #fff;
  background: var(--c-danger);
  width: 24px;
  height: 24px;
}
.empty-line {
  margin: 0;
  padding: 0 16px;
  color: var(--c-muted);
  font-size: 0.9375rem;
}
.add-row {
  display: flex;
  gap: 8px;
}
.add-row select {
  flex: 1;
  min-width: 0;
}
</style>
