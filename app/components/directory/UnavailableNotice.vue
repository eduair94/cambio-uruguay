<!--
  «2 de tus guardados ya no están disponibles en Facebook»: el aviso, una sola vez por cambio, de
  lo que esta persona guardó desde la vista rápida y Facebook ya vendió, reservó o pausó
  (docs/app/FB_FOTOS.md). Va arriba de la lista, junto a «Ocultaste N avisos». Abrir la lista de
  guardados o cerrar el aviso lo da por visto (useDirectoryReview): el estado de cada uno queda
  en la lista, donde se puede volver a mirar. Un directorio sin guardados propios (ventas) no lo pone.
-->
<template>
  <VAlert
    v-if="unseen > 0"
    type="info"
    variant="tonal"
    density="comfortable"
    closable
    :close-label="t('dismiss')"
    class="mb-3"
    data-testid="unavailable-notice"
    @click:close="props.review.availability?.markSeen()"
  >
    <p class="mb-2">{{ t('count', { n: unseen }, unseen) }}</p>
    <VBtn
      size="small"
      variant="text"
      color="link"
      data-testid="unavailable-notice-open"
      @click="props.review.setSavedOpen(true)"
      >{{ t('see') }}</VBtn
    >
  </VAlert>
</template>

<script setup lang="ts">
import { useClosed } from '~/composables/useClosedMode'
import type { DirectoryReview } from '~/composables/useDirectoryReview'

const props = defineProps<{
  review: Pick<DirectoryReview<unknown>, 'availability' | 'setSavedOpen'>
}>()
// En la página de lo que ya no se ofrece, todo está vendido: no hay nada que avisar.
const closed = useClosed()
const unseen = computed(() => (closed ? 0 : (props.review.availability?.unseen.value ?? 0)))

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      count:
        '{n} de tus guardados ya no está disponible en Facebook. | {n} de tus guardados ya no están disponibles en Facebook.',
      see: 'Ver guardados',
      dismiss: 'Cerrar el aviso',
    },
    en: {
      count:
        '{n} of your saved listings is no longer available on Facebook. | {n} of your saved listings are no longer available on Facebook.',
      see: 'See saved',
      dismiss: 'Dismiss',
    },
    pt: {
      count:
        '{n} dos seus salvos já não está disponível no Facebook. | {n} dos seus salvos já não estão disponíveis no Facebook.',
      see: 'Ver salvos',
      dismiss: 'Fechar o aviso',
    },
  },
})
</script>
