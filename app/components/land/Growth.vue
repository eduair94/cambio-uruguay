<!-- What the census and the cadastre say of the place. Dated facts: none of them says what a price will do. -->
<template>
  <div class="land-growth">
    <p class="land-growth__place">
      <span>{{ growth.own ? 'Datos de' : 'Su localidad no tiene datos propios: son los de' }}</span>
      <strong translate="no">{{ growth.place }}</strong>
    </p>
    <StatRow :stats="stats" />
    <p>
      Cuentan lo que ya pasó en el lugar, no en este terreno, y no dicen qué va a hacer el precio.
    </p>
    <p class="text-body-2 text-medium-emphasis land-growth__sources">
      <span>Viviendas: censos del INE de 2011 y 2023.</span>
      <span>Construcción y baldíos: padrón urbano de Catastro de diciembre de 2026.</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { LandGrowth } from '~/utils/land'
import { landNumber as formatNumber } from '~/utils/landText'

const props = defineProps<{ growth: LandGrowth }>()
const stats = computed(() => {
  const { dwellings2011, dwellings2023, dwellingsPct, builtSince2015Pct, emptyPct, emptyMedianM2 } =
    props.growth
  return [
    ...(dwellings2011 !== null && dwellings2023 !== null && dwellingsPct !== null
      ? [
          {
            label: 'Viviendas en 2023',
            value: formatNumber(dwellings2023),
            note:
              dwellingsPct > 0
                ? `${formatNumber(dwellingsPct)} % más que en 2011, cuando eran ${formatNumber(dwellings2011)}`
                : dwellingsPct < 0
                  ? `${formatNumber(-dwellingsPct)} % menos que en 2011, cuando eran ${formatNumber(dwellings2011)}`
                  : 'Casi las mismas que en 2011',
          },
        ]
      : []),
    ...(builtSince2015Pct !== null
      ? [
          {
            label: 'Construido desde 2015',
            value: `${formatNumber(builtSince2015Pct)} %`,
            note: 'De todos los m² construidos en el lugar',
          },
        ]
      : []),
    ...(emptyPct !== null
      ? [
          {
            label: 'Padrones baldíos',
            value: `${formatNumber(emptyPct)} %`,
            note:
              emptyMedianM2 !== null
                ? `El del medio mide ${formatNumber(emptyMedianM2)} m²`
                : 'Cuántos quedan sin construir',
          },
        ]
      : []),
  ]
})
</script>

<style scoped>
.land-growth {
  display: grid;
  gap: var(--cu-space-4);
}
@layer vuetify-overrides.cu-reset {
  :where(.land-growth) :where(p) {
    margin: 0;
  }
}
.land-growth__place,
.land-growth__sources {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--cu-space-1);
}
</style>
