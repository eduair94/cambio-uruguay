<!-- Dónde queda un residencial, con los más cercanos alrededor. Tocar otro abre su página. -->
<template>
  <div class="rs-home-map">
    <ClientOnly>
      <LocationsMap
        :branches="branches"
        :center="[entry.lat, entry.lng]"
        :zoom="15"
        :popups="false"
        :marker-hit-size="44"
        :highlight-id="entry.id"
        :cluster-radius="1"
        height="100%"
        @marker-click="open($event.id)"
      />
      <template #fallback><LoadingState variant="block" label="Cargando el mapa" /></template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import {
  type LocatedResidencial,
  type NearbyResidencial,
  residencialPath,
  residencialPin,
} from '~/utils/residenciales'

const props = defineProps<{ entry: LocatedResidencial; nearby: readonly NearbyResidencial[] }>()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const localePath = useLocalePath()
const branches = computed(() =>
  [props.entry, ...props.nearby.map(near => near.entry)].map(residencialPin)
)
function open(id: string) {
  const path = residencialPath(
    props.nearby.find(near => near.entry.id === id)?.entry ?? { slug: null }
  )
  if (path) void navigateTo(localePath(path))
}
</script>

<style scoped>
.rs-home-map {
  height: 360px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
</style>
