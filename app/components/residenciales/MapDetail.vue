<!-- El residencial elegido en el mapa: su tarjeta, dentro del marco común de los mapas. -->
<template>
  <MapDetailPanel
    testid="residenciales-map-detail"
    :title="entry.name"
    :close-label="docked ? 'Volver a la lista' : 'Cerrar'"
    :fullscreen="fullscreen"
    :docked="docked"
    :reset-on="entry.id"
    @close="emit('close')"
  >
    <ResidencialesCard bare :entry="entry" :editions="editions" :km="km" />
  </MapDetailPanel>
</template>

<script setup lang="ts">
import type { ResidencialEntry, ResidencialesEditions } from '~/utils/residenciales'

defineProps<{
  entry: ResidencialEntry
  editions: ResidencialesEditions
  km: number | null
  fullscreen?: boolean
  /** Ocupa la columna de la lista en vez de flotar sobre el mapa. */
  docked?: boolean
}>()
const emit = defineEmits<{ close: [] }>()
</script>
