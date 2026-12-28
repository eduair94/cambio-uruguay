<!-- The advert picked on the land map: its card, inside the common frame of the maps. -->
<template>
  <MapDetailPanel
    testid="land-map-detail"
    title="Aviso elegido"
    :close-label="docked ? 'Volver a la lista' : 'Cerrar'"
    :busy="!land && !failed"
    :fullscreen="fullscreen"
    :docked="docked"
    :reset-on="point.key"
    @close="emit('close')"
  >
    <template v-if="land">
      <LandListingCard :land="land" :layout="smAndDown && !docked ? 'row' : 'tile'" />
      <ul class="land-map-detail__notes cu-list-reset">
        <li v-if="compare">
          <VIcon size="16" icon="mdi-scale-balance" aria-hidden="true" />{{ compare }}
        </li>
        <li v-if="soil">
          <VIcon size="16" icon="mdi-layers-outline" aria-hidden="true" />{{ soil }}
        </li>
        <li>
          <VIcon size="16" icon="mdi-map-marker-radius-outline" aria-hidden="true" />{{ exactness }}
        </li>
      </ul>
    </template>
    <div v-else-if="failed" class="land-map-detail__state" role="alert">
      <p>No pudimos cargar este aviso.</p>
      <VBtn color="primary" variant="tonal" @click="emit('retry')">Reintentar</VBtn>
    </div>
    <p v-else-if="land === null">Este aviso ya no está publicado.</p>
    <div v-else class="land-map-detail__state">
      <!-- The price and the place are already in the pin: they are read while the rest arrives. -->
      <p class="land-map-detail__price cu-num">{{ landPointPrice(point) }}</p>
      <p translate="no">{{ point.place }}</p>
      <LoadingState variant="skeleton" type="image, paragraph" label="Cargando el aviso" />
    </div>
  </MapDetailPanel>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import type { LandCard, LandPoint } from '~/utils/land'
import { landCompareLine, landPointPrice, landSoilText } from '~/utils/landText'

const props = withDefaults(
  defineProps<{
    /** The pin: the little that is known before the advert arrives. */
    point: LandPoint
    /** `undefined` while it loads; `null` when it is no longer on offer. */
    land: LandCard | null | undefined
    failed?: boolean
    fullscreen?: boolean
    /** Fills the column of the list instead of floating over the map. */
    docked?: boolean
  }>(),
  { failed: false, fullscreen: false, docked: false }
)
const emit = defineEmits<{ close: []; retry: [] }>()
const { smAndDown } = useDisplay()

/** The card already says it when it is one of the reasons of an opportunity. */
const compare = computed(() =>
  props.land && !props.land.opportunity?.reasons.includes('price')
    ? landCompareLine(props.land)
    : ''
)
const exactness = computed(() =>
  props.land?.geo?.around
    ? 'El aviso marca una zona aproximada, no el punto exacto.'
    : 'El punto es el que publica el aviso: puede no ser el lugar exacto.'
)
const soil = computed(() => (props.land ? landSoilText(props.land) : ''))
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.land-map-detail__state) :where(p) {
    margin: 0;
  }
}
.land-map-detail__notes {
  display: grid;
  gap: var(--cu-space-2);
  margin-top: var(--cu-space-3);
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.land-map-detail__notes > li {
  display: flex;
  gap: 6px;
}
.land-map-detail__notes .v-icon {
  flex: none;
  margin-top: 2px;
}
.land-map-detail__state {
  display: grid;
  gap: var(--cu-space-2);
  justify-items: start;
}
.land-map-detail__state > :deep(.loading-state) {
  width: 100%;
}
.land-map-detail__price {
  font-size: var(--cu-font-lead);
  font-weight: 700;
}
</style>
