<!-- The notice of `useUndo()`: what was deleted and «Deshacer», for six seconds. -->
<template>
  <VSnackbar
    :key="undo.round.value"
    :model-value="undo.open.value"
    :timeout="6000"
    location="bottom"
    @update:model-value="undo.close()"
  >
    {{ undo.text.value }}
    <template v-if="undo.canUndo.value" #actions>
      <VBtn variant="text" :data-testid="testid" @click="undo.undo()">{{ t('undo') }}</VBtn>
    </template>
  </VSnackbar>
</template>

<script setup lang="ts">
defineProps<{ undo: ReturnType<typeof useUndo>; testid?: string }>()
const { t } = useI18n({
  useScope: 'local',
  messages: { es: { undo: 'Deshacer' }, en: { undo: 'Undo' }, pt: { undo: 'Desfazer' } },
})
</script>
