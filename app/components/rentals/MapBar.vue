<!--
  La barra del mapa de alquileres a pantalla completa: lo que hasta el 5/12/2026 obligaba a salir
  del mapa. A pantalla completa sólo había mapa, zoom y «Salir»: para cambiar un filtro había que
  volver a la página, tocar Filtros, aplicar y entrar otra vez.

  La barra en sí es la común (`DirectoryMapBar`, que también usa el mapa de ventas): acá van sólo
  los textos de alquileres, sus `data-testid` y el panel de filtros que abre.
-->
<template>
  <DirectoryMapBar
    class="rental-map-bar"
    testid="rental-map"
    filters-controls="rental-mobile-filters-dialog"
    :chips="chips"
    :shown="shown"
    :located="located"
    :summary="summary"
    :pending="pending"
    :filters-open="filtersOpen"
    :labels="labels"
    :of-label="ofLabel"
    :remove-label="removeLabel"
    :format="number"
    @filters="emit('filters', $event)"
    @remove="emit('remove', $event.keys)"
    @list="emit('list')"
  />
</template>

<script setup lang="ts">
import { rentalMessages } from '~/utils/rentalMessages'
import { rentalNumber } from '~/utils/rentalPresentation'

defineProps<{
  /** Los filtros puestos, como los chips de la página. */
  chips: ReadonlyArray<{ key: string; keys: string[]; label: string }>
  /** Avisos dibujados en el mapa; `null` mientras llega la primera respuesta. */
  shown: number | null
  /** Avisos con ubicación de la búsqueda (pueden ser más de los que se dibujan). */
  located: number
  /** La frase completa de cobertura («39.334 de 54.412 propiedades tienen ubicación…»). */
  summary: string
  pending: boolean
  filtersOpen: boolean
}>()
const emit = defineEmits<{
  filters: [event: MouseEvent]
  remove: [keys: string[]]
  list: []
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
const number = (value: number) => rentalNumber(value, locale.value)
const labels = computed(() => ({
  bar: t('mapBar'),
  filters: t('mobileFilters'),
  empty: t('mapBarEmpty'),
  noun: t('mapBarNoun'),
  list: t('mapBarList'),
  loading: t('mapBarLoading'),
  activeFilters: t('activeFilters'),
}))
const ofLabel = (n: string) => t('mapBarOf', { n })
const removeLabel = (name: string) => t('remove', { name })
</script>
