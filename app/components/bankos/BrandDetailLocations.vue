<template>
  <!-- Los locales de la marca: en el mapa y en una lista, cada uno con su página (dirección
       aproximada, cómo llegar y qué más hay cerca). -->
  <section v-if="points.length" aria-labelledby="brand-locations-title">
    <h2 id="brand-locations-title" class="cu-block-title mb-1">
      Dónde están los locales de {{ name }}
    </h2>
    <p class="text-body-2 text-medium-emphasis mt-0 mb-3">
      {{ points.length === 1 ? '1 local en el mapa' : `${points.length} locales en el mapa` }} de
      Uruguay. Tocá un punto o un local de la lista para ver su dirección, cómo llegar y qué otros
      descuentos hay cerca.
    </p>
    <!-- El mapa se pide sólo en el navegador: Leaflet no tiene por qué pesar en el primer pintado
         de una página que se lee. -->
    <div class="mb-4">
      <ClientOnly>
        <LocationsMap
          :branches="branches"
          height="52vh"
          :zoom="points.length > 20 ? 7 : 12"
          :center="center"
          :fit-to-markers="points.length > 1"
          :popup-for="popupFor"
        />
        <template #fallback>
          <LoadingState
            label="Cargando el mapa de locales"
            variant="skeleton"
            type="image"
            min-height="52vh"
          />
        </template>
      </ClientOnly>
    </div>

    <!-- Con muchos locales la pregunta es «¿cuál me queda más cerca?»: la lista venía en el orden
         del catálogo (Farmashop, 105 locales). La posición se usa una vez, en el navegador. -->
    <div v-if="points.length > 1" class="mb-3" data-testid="brand-nearest">
      <VAlert
        v-if="nearest"
        type="info"
        variant="tonal"
        density="compact"
        icon="mdi-map-marker-radius-outline"
      >
        El más cercano:
        <NuxtLink :to="localePath(bankosLocationPath(nearest.locationId))" class="cu-link">
          {{ nearest.address || 'ver el local' }}</NuxtLink
        >, {{ distanceLabel(nearest.distanceM) }}. La lista de abajo quedó ordenada por cercanía.
      </VAlert>
      <VBtn
        v-else
        variant="tonal"
        color="primary"
        prepend-icon="mdi-crosshairs-gps"
        class="text-none"
        :loading="locating"
        @click="locate"
      >
        ¿Cuál me queda más cerca?
      </VBtn>
      <p v-if="geoError" class="text-body-2 text-medium-emphasis mt-2 mb-0" role="status">
        {{ geoError }}
      </p>
    </div>

    <CollapsibleSection
      v-model:open="listOpen"
      :title="points.length === 1 ? 'Ver el local' : `Ver los ${points.length} locales`"
      icon="mdi-map-marker-multiple-outline"
      class="mb-2"
    >
      <VList density="compact" class="py-0" data-testid="brand-location-list">
        <VListItem
          v-for="(p, i) in listed"
          :key="p.locationId"
          :to="localePath(bankosLocationPath(p.locationId))"
          prepend-icon="mdi-map-marker-outline"
        >
          <VListItemTitle class="text-wrap">{{ p.address || `Local ${i + 1}` }}</VListItemTitle>
          <VListItemSubtitle>
            <template v-if="p.distanceM !== undefined"
              >{{ distanceLabel(p.distanceM) }} ·
            </template>
            <template v-if="ratingLabel(p.rating)">★ {{ ratingLabel(p.rating) }} · </template>
            {{ p.address ? 'Dirección aproximada' : 'Ver dirección y cómo llegar' }}
          </VListItemSubtitle>
        </VListItem>
      </VList>
    </CollapsibleSection>
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import {
  bankosLocationPath,
  directionsUrl,
  pointsByDistance,
  ratingLabel,
} from '~/utils/bankosBrandDetail'
import { distanceLabel } from '~/utils/bankosNearby'

// Explícito y perezoso: components/map/ no está en el namespace plano de auto-imports, y Leaflet
// no tiene por qué entrar en el primer pintado.
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))

interface Props {
  name: string
  brandId: string
  points: Array<{
    locationId: string
    lat: number
    lng: number
    rating: number | null
    address?: string | null
  }>
}
const props = defineProps<Props>()

const localePath = useLocalePath()

const { here, locating, error: geoError, locate } = useHere()
const listOpen = ref(false)
watch(here, () => {
  listOpen.value = true
})

/** Con la posición, del más cercano al más lejano (con la distancia); sin ella, como vienen. */
const listed = computed<Array<Props['points'][number] & { distanceM?: number }>>(() =>
  here.value ? pointsByDistance(props.points, here.value) : props.points
)
const nearest = computed(() => (here.value ? (listed.value[0] ?? null) : null))

const branches = computed(() =>
  props.points.map(p => ({
    origin: props.brandId,
    id: p.locationId,
    name: props.name,
    dept: '',
    locality: '',
    address: p.address || '',
    phone: '',
    hours: '',
    lat: p.lat,
    lng: p.lng,
    mapUrl: directionsUrl(p.lat, p.lng),
    source: 'bankos',
  }))
)

/** Centro en la media de los puntos: una cadena de Maldonado no se ve bien centrada en Montevideo. */
const center = computed<[number, number]>(() => {
  const pts = props.points
  if (!pts.length) return [-34.9011, -56.1645]
  return [
    pts.reduce((s, p) => s + p.lat, 0) / pts.length,
    pts.reduce((s, p) => s + p.lng, 0) / pts.length,
  ]
})

const esc = (s: string) =>
  String(s).replace(
    /[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
  )

/** El globo de cada punto lleva a la página del local; "Cómo llegar" abre Google Maps. */
const popupFor = (b: { id: string; name: string; address: string; lat: number; lng: number }) =>
  `<strong>${esc(b.name)}</strong>` +
  (b.address ? `<br>${esc(b.address)}` : '') +
  `<br><a href="${esc(localePath(bankosLocationPath(b.id)))}">Ver este local →</a>` +
  `<br><a href="${esc(directionsUrl(b.lat, b.lng))}" target="_blank" rel="noopener">Cómo llegar →</a>`
</script>
