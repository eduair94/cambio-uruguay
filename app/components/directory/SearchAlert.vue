<!--
  «Avisarme» de un directorio: la alerta de la búsqueda que se está mirando (docs/app/RENTAL_ALERTS.md).
  Va al lado del orden, y otra vez, con su texto entero, donde la búsqueda no encontró nada. La página
  tiene que montar un `RentalAlertDialogHost`; `DirectoryReviewDialogs` ya trae el suyo.
-->
<template>
  <RentalAlertButton
    :kind="kind"
    :filters="filters"
    :compact="!whenFound && smAndDown"
    :when-found="whenFound"
    notify
  />
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import type { ListingAlertKind } from '~/utils/listingAlerts'

const props = defineProps<{
  kind: ListingAlertKind
  /** Los filtros de la dirección de la página: el orden y la página se descartan solos. */
  filters: Record<string, string>
  /** El botón de una lista vacía: «Avisarme cuando aparezca». */
  whenFound?: boolean
}>()

const { smAndDown } = useDisplay()
// La invitación del final (experimento A/B `seguimiento`) ofrece la alerta de ESTA búsqueda.
if (!props.whenFound)
  declareFollowUpAlert(() => ({ kind: props.kind, filters: props.filters, hasHost: true }))
</script>
