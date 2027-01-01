<!--
  Buscador de locales donde se cobran en persona las prestaciones del BPS, sobre sus dos listas oficiales. El
  servidor manda cuántos hay en cada lugar; las direcciones se piden al elegir uno.
-->
<template>
  <section v-if="index" id="locales-de-pago" class="mb-6" data-testid="bps-locales">
    <h2 class="cu-block-title mb-2">Buscá un local de pago del BPS cerca tuyo</h2>
    <p class="text-body-2 text-medium-emphasis mb-3">
      La lista oficial tiene {{ count(index.total) }} locales de Abitab, Redpagos, Anda y El Dorado
      en los 19 departamentos. Elegí uno o varios lugares.
    </p>
    <DirectoryManySelect
      v-model="chosen"
      search
      :items="options"
      label="Barrio, localidad o departamento"
      placeholder="Ej.: Pando, Cordón, Todo Rocha"
      class="mb-3"
      data-testid="bps-locales-lugar"
    />

    <div aria-live="polite">
      <LoadingState v-if="status === 'loading'" label="Buscando los locales…" />
      <LoadError v-else-if="status === 'error'" @retry="load" />
      <p v-else-if="places.length" class="text-body-2 font-weight-medium mb-2">
        {{ places.length === 1 ? '1 local' : `${count(places.length)} locales` }}
      </p>
    </div>
    <template v-if="status === 'ready' && places.length">
      <VTable density="comfortable" class="cu-mobile-cards mb-3">
        <thead>
          <tr>
            <th scope="col">Dirección</th>
            <th scope="col">Red</th>
            <th scope="col">Barrio o localidad</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="place in places.slice(0, shown)" :key="Object.values(place).join('|')">
            <td data-label="" class="cu-cell-prose">
              <a
                :href="bpsPlaceMapUrl(place)"
                target="_blank"
                rel="noopener noreferrer"
                class="cu-link"
                :aria-label="`${place.address}, ver en el mapa`"
                >{{ place.address }}</a
              >
            </td>
            <td data-label="Red">{{ place.network }}</td>
            <td data-label="Barrio o localidad">{{ place.area }}, {{ place.department }}</td>
          </tr>
        </tbody>
      </VTable>
      <VBtn v-if="shown < places.length" variant="tonal" class="mb-3" @click="shown += PAGE">
        Ver {{ Math.min(PAGE, places.length - shown) }} más
      </VBtn>
    </template>

    <p class="text-body-2 text-medium-emphasis mb-0">
      El BPS fechó la lista el {{ dateLabel(index.listedOn) }}. Es la que enlazaba
      <a :href="index.source" target="_blank" rel="noopener noreferrer" class="cu-link">su web</a>
      el 1 de enero de 2027. Un local pudo mudarse o cerrar: antes de ir, confirmá tu fecha y tu
      lugar con la cédula.
    </p>
  </section>
</template>

<script setup lang="ts">
import {
  type BpsPaymentPlace,
  type BpsPlacesResponse,
  bpsPlaceMapUrl,
  bpsPlaceOptions,
} from '~/utils/bpsPaymentPlaces'
import { dateLabel } from '~/utils/entityPages'

const PAGE = 20
const track = useTrack()

const { data: index } = await useFetch<BpsPlacesResponse>('/api/bps/locales')
const options = computed(() => bpsPlaceOptions(index.value?.departments ?? []))
const count = (value: number) => value.toLocaleString('es-UY')

const chosen = ref<string[]>([])
const places = ref<BpsPaymentPlace[]>([])
const status = ref<'idle' | 'loading' | 'error' | 'ready'>('idle')
const shown = ref(PAGE)

let asked = 0
async function load() {
  // Elegir otro lugar antes de la respuesta deja afuera la del anterior.
  const request = ++asked
  shown.value = PAGE
  if (!chosen.value.length) {
    places.value = []
    status.value = 'idle'
    return
  }
  status.value = 'loading'
  try {
    const answer = await $fetch<BpsPlacesResponse>('/api/bps/locales', {
      query: { lugar: [...chosen.value].sort().join(',') },
    })
    if (request !== asked) return
    places.value = answer.places
    status.value = 'ready'
    track('bps_places_search', { results: answer.places.length })
  } catch {
    if (request === asked) status.value = 'error'
  }
}
watch(chosen, load)
</script>
