<!--
  A place picked on the land map: three out of four adverts publish no point, so the map groups them by
  place. Its first adverts are read here, without leaving the map; the rest, in the list.
-->
<template>
  <MapDetailPanel
    testid="land-map-zone"
    :title="zone.place"
    :close-label="docked ? 'Volver a la lista' : 'Cerrar'"
    :busy="pending"
    :fullscreen="fullscreen"
    :docked="docked"
    :reset-on="zone.key"
    @close="emit('close')"
  >
    <div class="land-map-zone">
      <p>{{ withoutPoint }}</p>
      <p v-if="zone.medianUsdM2 !== null">
        Los lotes sin construir piden <b>{{ landUnitPrice(zone.medianUsdM2, 'terreno') }}</b
        >, la mitad menos y la mitad más.
      </p>
      <VAlert v-if="failed" type="error" variant="tonal">
        No pudimos cargar los avisos.
        <VBtn variant="text" @click="read()">Reintentar</VBtn>
      </VAlert>
      <LoadingState
        v-else-if="!found"
        variant="skeleton"
        type="article, article, article"
        label="Cargando los avisos"
      />
      <ul v-else class="land-map-zone__cards cu-list-reset">
        <li v-for="land in found.items" :key="land.key">
          <LandListingCard :land="land" layout="row" />
        </li>
      </ul>
    </div>
    <template #footer>
      <VBtn color="primary" variant="tonal" block @click="emit('list')">{{ listLabel }}</VBtn>
    </template>
  </MapDetailPanel>
</template>

<script setup lang="ts">
import type { LandListResponse, LandQuery, LandZoneMarker } from '~/utils/land'
import { landNumber as formatNumber, landUnitPrice } from '~/utils/landText'

const props = withDefaults(
  defineProps<{
    zone: LandZoneMarker
    /** The search of the page: the panel is that search in this place. */
    query: LandQuery
    fullscreen?: boolean
    docked?: boolean
  }>(),
  { fullscreen: false, docked: false }
)
const emit = defineEmits<{ close: []; list: [] }>()

const withoutPoint = computed(() =>
  props.zone.count === 1
    ? 'Un aviso de acá no publica su punto en el mapa.'
    : `${formatNumber(props.zone.count)} avisos de acá no publican su punto en el mapa.`
)
const listLabel = computed(() => {
  const total = found.value?.total ?? 0
  return total > 1 ? `Ver los ${formatNumber(total)} avisos en la lista` : 'Ver en la lista'
})

const found = shallowRef<LandListResponse | null>(null)
const pending = ref(false)
const failed = ref(false)
let request: AbortController | null = null
async function read() {
  request?.abort()
  const current = new AbortController()
  request = current
  found.value = null
  failed.value = false
  pending.value = true
  try {
    const answer = await loadLand(
      { ...props.query, zona: props.zone.key, pagina: 1 },
      current.signal
    )
    if (request === current) found.value = answer
  } catch {
    if (request === current) failed.value = true
  } finally {
    if (request === current) pending.value = false
  }
}
watch(() => props.zone.key, read, { immediate: true })
onScopeDispose(() => {
  request?.abort()
  request = null
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.land-map-zone) :where(p) {
    margin: 0;
  }
}
.land-map-zone {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.land-map-zone__cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
</style>
