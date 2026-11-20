<script setup>
import { useI18n } from 'vue-i18n';
import BaseModal from '@/components/BaseModal.vue';

defineProps({ canEdit: Boolean });
const emit = defineEmits(['close']);
const { t } = useI18n();
const mod = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl';

// [teclas, clave de texto]; los grupos con `edit` solo se muestran a quien puede editar
const GROUPS = [
  {
    title: 'shortcuts.navigation',
    items: [
      [[`${mod} F`, '/'], 'shortcuts.search'],
      [['↑'], 'shortcuts.up'],
      [['↓'], 'shortcuts.down'],
      [['← →'], 'shortcuts.sideways'],
      [['Esc'], 'shortcuts.escape'],
    ],
  },
  {
    title: 'shortcuts.view',
    items: [
      [['+'], 'editor.zoomIn'],
      [['−'], 'editor.zoomOut'],
      [['0'], 'editor.fitViewTitle'],
    ],
  },
  {
    title: 'shortcuts.editing',
    edit: true,
    items: [
      [['N'], 'person.form.addTitle'],
      [['E'], 'shortcuts.edit'],
      [['R'], 'person.makeRoot'],
      [['L'], 'person.linkExisting'],
      [[/Mac/.test(navigator.platform) ? '⌫' : 'Supr'], 'shortcuts.delete'],
    ],
  },
  { title: 'shortcuts.other', items: [[['?'], 'shortcuts.help'], [['__rightclick'], 'shortcuts.menu']] },
];
</script>

<template>
  <BaseModal :title="t('shortcuts.title')" width="460px" @close="emit('close')">
    <section v-for="g in GROUPS.filter((x) => !x.edit || canEdit)" :key="g.title" class="group">
      <h3 class="group__header">{{ t(g.title) }}</h3>
      <div class="group__body list">
        <div v-for="[keys, label] in g.items" :key="label + keys.join()" class="row-item">
          <span class="row-item__body">{{ t(label) }}</span>
          <span class="keys">
            <template v-for="(k, i) in keys" :key="k">
              <span v-if="i" class="keys__or">{{ t('shortcuts.or') }}</span>
              <kbd>{{ k === '__rightclick' ? t('shortcuts.rightClick') : k }}</kbd>
            </template>
          </span>
        </div>
      </div>
    </section>
  </BaseModal>
</template>

<style scoped>
.list {
  background: var(--c-surface-2);
  box-shadow: none;
}
:root[data-theme='dark'] .list {
  background: #2c2c2e;
}
.keys {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.keys__or {
  font-size: 0.75rem;
  color: var(--c-muted);
}
kbd {
  min-width: 26px;
  padding: 2px 7px;
  border-radius: 6px;
  border: 1px solid var(--c-border-strong);
  border-bottom-width: 2px;
  background: var(--c-surface);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  text-align: center;
}
</style>
