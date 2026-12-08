<!-- «Avisarme si se vende» en la vista rápida de un aviso de Facebook (docs/app/RENTAL_ALERTS.md,
     tipo `listing-watch`). Sólo arma lo que el aviso muestra y se lo da al diálogo de alertas, que
     ya sabe pedir la sesión, los canales y retomar el borrador después del login. Seguir un aviso
     también lo guarda (spec §5): al tocar y no al crearse la alerta, porque el login recarga la
     página y la vista rápida ya no está para guardarlo. Nunca lo saca de guardados. -->
<template>
  <template v-if="visible">
    <VBtn
      :id="id"
      variant="text"
      color="link"
      prepend-icon="mdi-bell-outline"
      class="cu-btn-flush watch-sale-button"
      aria-haspopup="dialog"
      data-testid="watch-sale"
      data-cta="listing-watch-alert-open"
      @click="start"
      >{{ t('watch') }}</VBtn
    >
    <VSnackbar v-model="failed" timeout="6000">{{ t('failed') }}</VSnackbar>
  </template>
</template>

<script setup lang="ts">
import type { CardPrice } from '~/utils/sellerText'
import { buildListingWatchFilters, isListingWatchFeed } from '~/utils/listingWatch'

const props = defineProps<{
  /** El id del aviso en Marketplace; sin él (un aviso de otro portal) no hay nada que seguir. */
  item: string | null
  /** El directorio donde se vio, como lo nombra `LISTING_WATCH_FEEDS`; sin él no hay a dónde volver. */
  feed: string | null | undefined
  title: string
  /** Lo que pedía cuando la persona lo siguió: el aviso de salida dice si cambió. */
  price?: CardPrice | null
  /** La foto que la vista rápida ya muestra. */
  picture?: string | null
  /** Facebook ya lo dio por vendido, reservado o pausado: seguirlo no avisaría de nada. */
  unavailable?: boolean
  /** El aviso ya está en guardados: tocar no lo guarda otra vez (guardar alterna). */
  saved?: boolean
}>()
const emit = defineEmits<{
  /** Pide guardar el aviso; quien tiene su Guardar lo hace por el mismo camino. */
  save: []
}>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      watch: 'Avisarme si se vende',
      failed: 'No pudimos preparar el aviso. Volvé a intentar.',
    },
    en: {
      watch: 'Notify me if it sells',
      failed: 'We could not set up the notice. Try again.',
    },
    pt: {
      watch: 'Avisar se for vendido',
      failed: 'Não foi possível preparar o aviso. Tente novamente.',
    },
  },
})
const alerts = useRentalAlerts()
// El diálogo devuelve el foco a este botón al cerrarse (`begin` lo lee del elemento activo).
const id = useId()
const failed = ref(false)

const visible = computed(
  () => Boolean(props.item) && isListingWatchFeed(props.feed) && !props.unavailable
)

function start() {
  if (!props.saved) emit('save')
  alerts
    .begin(
      'listing-watch',
      buildListingWatchFilters({
        item: props.item!,
        feed: props.feed!,
        title: props.title,
        price: props.price,
        picture: props.picture,
      })
    )
    .catch(() => {
      failed.value = true
    })
}
</script>

<style scoped>
/* Un botón de texto en una columna que estira a sus hijos: que mida lo que dice. */
.watch-sale-button {
  align-self: flex-start;
  min-height: 44px;
}
</style>
