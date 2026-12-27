<!-- Dónde queda un negocio, con los más cercanos alrededor. Tocar otro avisa cuál es (`open`). -->
<template>
  <div class="place-map">
    <ClientOnly>
      <LocationsMap
        v-if="own"
        :branches="[...points]"
        :center="[own.lat, own.lng]"
        :zoom="15"
        :popups="false"
        :marker-hit-size="44"
        :highlight-id="selected"
        :cluster-radius="1"
        height="100%"
        @marker-click="$event.id !== selected && emit('open', $event.id)"
      />
      <template #fallback><LoadingState variant="block" label="Cargando el mapa" /></template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import type { Branch } from '~/utils/branches'

const props = defineProps<{ points: readonly Branch[]; selected: string }>()
const emit = defineEmits<{ open: [id: string] }>()
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const own = computed(() => props.points.find(point => point.id === props.selected))
</script>

<style scoped>
.place-map {
  height: 360px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
</style>
