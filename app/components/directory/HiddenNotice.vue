<!--
  Los avisos que esta persona ocultó al repasar la lista (docs/app/MODO_REPASO.md): una línea
  sobre los resultados con cuántos son, y una lista para volver a mostrar uno o todos. Ocultar
  nunca es para siempre ni a ciegas: lo oculto se ve y se recupera desde acá.
-->
<template>
  <p v-if="items.length" class="hidden-notice" data-testid="hidden-notice">
    <VIcon icon="mdi-eye-off-outline" size="18" aria-hidden="true" />
    <span>{{ t('count', { n: items.length }, items.length) }}</span>
    <VBtn
      variant="text"
      size="small"
      color="link"
      data-testid="hidden-notice-open"
      @click="open = true"
      >{{ t('see') }}</VBtn
    >
  </p>
  <VDialog
    v-model="open"
    max-width="520"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
  >
    <VCard>
      <DialogHeader
        :title="t('title')"
        :title-id="titleId"
        :close-label="t('close')"
        @close="open = false"
      />
      <VCardText>
        <p class="text-body-2 text-medium-emphasis mb-3">{{ t('lead') }}</p>
        <ul class="hidden-notice__list">
          <DirectoryListingRow
            v-for="item in items"
            :key="item.key"
            :picture="item.picture"
            :price="item.price"
            :meta="item.meta"
            :title="item.title"
          >
            <template #end>
              <VBtn
                variant="text"
                color="link"
                :aria-label="t('showOne', { title: item.title })"
                @click="emit('restore', item.key)"
                >{{ t('show') }}</VBtn
              >
            </template>
          </DirectoryListingRow>
        </ul>
      </VCardText>
      <VCardActions class="cu-actions">
        <VBtn variant="outlined" data-testid="hidden-notice-all" @click="showAll">{{
          t('showAll')
        }}</VBtn>
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import type { ListingMark } from '~/utils/listingMarks'

const props = defineProps<{ items: readonly ListingMark[] }>()
const emit = defineEmits<{ restore: [key: string]; 'restore-all': [] }>()
const open = ref(false)
const titleId = useId()
// Atrás cierra la lista en vez de salir del directorio.
useOverlayHistory(open, { close: () => (open.value = false) })
watch(
  () => props.items.length,
  length => {
    if (!length) open.value = false
  }
)
function showAll() {
  emit('restore-all')
  open.value = false
}

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      close: 'Cerrar',
      count: 'Ocultaste {n} aviso. | Ocultaste {n} avisos.',
      see: 'Ver ocultos',
      title: 'Avisos ocultos',
      lead: 'No aparecen en la lista mientras estén acá. Se guardan sólo en este navegador.',
      show: 'Mostrar',
      showOne: 'Volver a mostrar: {title}',
      showAll: 'Mostrar todos',
    },
    en: {
      close: 'Close',
      count: 'You hid {n} listing. | You hid {n} listings.',
      see: 'See hidden',
      title: 'Hidden listings',
      lead: 'They stay out of the list while they are here. Kept only in this browser.',
      show: 'Show',
      showOne: 'Show again: {title}',
      showAll: 'Show all',
    },
    pt: {
      close: 'Fechar',
      count: 'Você ocultou {n} anúncio. | Você ocultou {n} anúncios.',
      see: 'Ver ocultos',
      title: 'Anúncios ocultos',
      lead: 'Não aparecem na lista enquanto estiverem aqui. Ficam só neste navegador.',
      show: 'Mostrar',
      showOne: 'Mostrar de novo: {title}',
      showAll: 'Mostrar todos',
    },
  },
})
</script>

<style scoped>
.hidden-notice {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin: 0 0 12px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.hidden-notice__list {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
