<!--
  Asks before deleting what cannot come back: a search alert, an API key. The only place with solid
  red. What can be undone is not asked about: `useUndo()`.
-->
<template>
  <VDialog
    v-model="open"
    max-width="440"
    role="alertdialog"
    :aria-labelledby="titleId"
    :persistent="loading"
  >
    <VCard variant="elevated">
      <DialogHeader :title="title" :title-id="titleId" />
      <VCardText>
        <p class="ma-0">{{ text }}</p>
        <div class="confirm-remove__actions">
          <VBtn variant="text" color="link" :disabled="loading" @click="open = false">
            {{ t('cancel') }}
          </VBtn>
          <VBtn color="danger" variant="flat" :loading="loading" @click="emit('confirm')">
            {{ action }}
          </VBtn>
        </div>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    /** What stops working and what stays. */
    text: string
    /** The verb and its object: «Eliminar alerta». */
    action: string
    loading?: boolean
  }>(),
  { loading: false }
)
const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>({ required: true })
const titleId = useId()
const { t } = useI18n({
  useScope: 'local',
  messages: { es: { cancel: 'Cancelar' }, en: { cancel: 'Cancel' }, pt: { cancel: 'Cancelar' } },
})
</script>

<style scoped>
.confirm-remove__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 20px;
}
.confirm-remove__actions .v-btn {
  min-height: 44px;
}
</style>
