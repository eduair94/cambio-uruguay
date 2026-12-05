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
      <VCardText class="hidden-notice__body">
        <p class="hidden-notice__lead">{{ t('lead') }}</p>
        <ul class="hidden-notice__list">
          <li v-for="item in items" :key="item.key" class="hidden-notice__row">
            <img
              v-if="item.picture"
              :src="item.picture"
              alt=""
              loading="lazy"
              referrerpolicy="no-referrer"
              class="hidden-notice__photo"
            />
            <span v-else class="hidden-notice__photo" aria-hidden="true" />
            <span class="hidden-notice__text">
              <span class="hidden-notice__title">{{ item.title }}</span>
              <span class="hidden-notice__meta">{{
                [item.price, item.meta].filter(Boolean).join(' · ')
              }}</span>
            </span>
            <VBtn
              variant="text"
              size="small"
              color="link"
              :aria-label="t('showOne', { title: item.title })"
              @click="emit('restore', item.key)"
              >{{ t('show') }}</VBtn
            >
          </li>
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
.hidden-notice__lead {
  margin: 0 0 12px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.hidden-notice__list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.hidden-notice__row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.hidden-notice__row:last-child {
  border-bottom: 0;
}
.hidden-notice__photo {
  width: 64px;
  height: 48px;
  border-radius: 4px;
  object-fit: cover;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.hidden-notice__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.hidden-notice__title {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hidden-notice__meta {
  font-size: 0.8125rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
