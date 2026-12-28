<!--
  What two maps of the State say of the point the advert publishes (classes/terrenos/soil.ts). Neither covers
  the whole country: silence is «Sin dato», never «no se inunda». The intendencia's report is what decides.
-->
<template>
  <div class="land-risks">
    <FactsGrid :facts="facts" />
    <p v-if="floodNote">{{ floodNote }}</p>
    <p v-if="category === 'rural'">
      En suelo rural las reglas para dividir y construir son otras: preguntá en la intendencia si es
      un padrón propio y qué se puede hacer ahí.
    </p>
    <p v-if="!land.soil">
      {{
        land.geo?.precision === 'approximate'
          ? 'Todavía no consultamos los mapas para el punto de este aviso.'
          : 'El aviso no publica un punto propio, así que no hay qué buscar en los mapas.'
      }}
    </p>
    <p v-else-if="land.geo?.around">
      El aviso marca una zona y no el punto exacto: consultamos los mapas en el centro de esa zona.
    </p>
    <KeyNote icon="mdi-file-document-check-outline" tone="warning" label="Lo que vale">
      El informe del padrón que da la intendencia: dice qué categoría tiene el suelo, qué se puede
      construir y si se inunda. Pedilo antes de señar.
    </KeyNote>
    <p class="text-body-2 text-medium-emphasis">
      Los mapas son del Ministerio de Vivienda (categoría del suelo) y de DINAGUA (inundación), y no
      cubren todo el país: sin dato no quiere decir que no haya un problema.
    </p>
    <p v-if="land.soil" class="text-body-2 text-medium-emphasis land-risks__read">
      <span v-if="land.soil.instrument" translate="no">{{ land.soil.instrument }}</span>
      <span>Consultados el {{ formatIsoDay(land.soil.readAt, locale) }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import { formatIsoDay } from '~/utils/format'
import { LAND_SOILS, landCategory, type LandCard } from '~/utils/land'
import type { LandFact } from '~/utils/landDetail'
import { LAND_FLOOD_TEXT } from '~/utils/landText'

const props = defineProps<{ land: LandCard }>()
const { locale } = useI18n({ useScope: 'global' })

const labelOf = (value: string | null | undefined) =>
  LAND_SOILS.find(({ id }) => id === value)?.label ?? 'Sin dato'
const category = computed(() => landCategory(props.land)?.value ?? null)
const flood = computed(() => props.land.soil?.flood ?? null)
const floodNote = computed(() => (flood.value ? LAND_FLOOD_TEXT[flood.value].note : ''))
const facts = computed<LandFact[]>(() => [
  { label: 'Categoría del suelo, en el mapa', value: labelOf(props.land.soil?.category) },
  { label: 'Categoría, según el aviso', value: labelOf(props.land.facts.category) },
  {
    label: 'Inundación, en el mapa',
    value: flood.value ? LAND_FLOOD_TEXT[flood.value].text : 'Sin dato',
  },
])
</script>

<style scoped>
.land-risks {
  display: grid;
  gap: var(--cu-space-4);
}
@layer vuetify-overrides.cu-reset {
  :where(.land-risks) :where(p) {
    margin: 0;
  }
}
.land-risks__read {
  display: grid;
  gap: var(--cu-space-1);
}
</style>
