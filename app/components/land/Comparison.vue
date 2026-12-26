<!--
  The asking price against similar land on sale (classes/terrenos/compare.ts): how many adverts of how many
  sellers, the half in the middle drawn with this land's own mark, what that comes to for the whole land and
  the adverts themselves. Asking prices, never a valuation. Without a comparison, a sentence says why.
-->
<template>
  <p v-if="!compare || !scale">{{ landNoComparison(land) }}</p>
  <div v-else class="land-compare">
    <p class="land-compare__answer">{{ landCompareLine(land) }}.</p>
    <p>
      Lo comparamos con {{ formatNumber(compare.n) }} avisos de
      {{ formatNumber(compare.sellers) }} anunciantes distintos, de esta zona o de al lado y de
      tamaño parecido.
    </p>
    <RangeScale
      :min="scale.min"
      :max="scale.max"
      :band="scale.band"
      :median="scale.median"
      :value="scale.value"
      :value-label="own"
      :band-text="band"
      :label="spoken"
    />
    <StatRow :stats="stats" />
    <p v-if="land.building">
      El precio de este aviso incluye lo que hay construido; los otros son terrenos vacíos.
    </p>
    <p v-if="land.conditions.length">
      Los otros no tienen las condiciones que avisamos arriba: la diferencia puede venir de ahí.
    </p>
    <p v-if="compare.spread > LAND_SPREAD_LOOSE">
      Los parecidos piden precios bastante distintos entre sí: tomalo como una orientación.
    </p>
    <p v-if="compare.gapPct > LAND_GAP_ODD">
      Una diferencia tan grande suele tener un motivo que el aviso no cuenta: preguntá por qué.
    </p>
    <p class="text-body-2 text-medium-emphasis">
      Son precios pedidos en avisos, ajustados al tamaño de este terreno: cuanto más grande, menos
      se pide por cada m². No es una tasación y nadie publica a cuánto se cerró cada venta.
    </p>
    <CollapsibleSection
      v-if="comparables.length"
      :title="`Ver los ${formatNumber(comparables.length)} avisos más parecidos`"
      icon="mdi-format-list-bulleted"
    >
      <div class="cu-listing-grid cu-listing-grid--homes">
        <LandListingCard v-for="item in comparables" :key="item.key" :land="item" />
      </div>
    </CollapsibleSection>
  </div>
</template>

<script setup lang="ts">
import type { LandCard } from '~/utils/land'
import {
  LAND_SPREAD_LOOSE,
  landCompareScale,
  landComparison,
  landNoComparison,
} from '~/utils/landDetail'
import {
  LAND_GAP_ODD,
  landCompareLine,
  landNumber as formatNumber,
  landUnitPrice,
  landUsd,
} from '~/utils/landText'

const props = defineProps<{ land: LandCard; comparables: readonly LandCard[] }>()
const compare = computed(() => landComparison(props.land))
const scale = computed(() => landCompareScale(props.land))
/** Under 10 dollars a whole number would hide the difference. */
const digits = computed(() => ((scale.value?.max ?? 0) < 20 ? 1 : 0))
const own = computed(() => `Este: US$ ${formatNumber(scale.value?.value ?? 0, digits.value)}`)
const band = computed(() => {
  const [from, to] = scale.value?.band ?? [0, 0]
  return props.land.kind === 'terreno'
    ? `La mitad pide entre US$ ${formatNumber(from, digits.value)} y US$ ${formatNumber(to, digits.value)} por m²`
    : `La mitad pide entre US$ ${formatNumber(from)} y US$ ${formatNumber(to)} por hectárea`
})
const spoken = computed(() => [own.value, band.value].join('. '))
const stats = computed(() => {
  if (!compare.value || props.land.usdM2 === null) return []
  const { median, expectedUsd } = compare.value
  return [
    { label: 'Pide este aviso', value: landUnitPrice(props.land.usdM2, props.land.kind) },
    { label: 'Piden los parecidos', value: landUnitPrice(median, props.land.kind) },
    {
      label: 'Con ese precio, este terreno pediría',
      value: landUsd(expectedUsd),
      note: `Pide US$ ${formatNumber(props.land.price.usd)}`,
    },
  ]
})
</script>

<style scoped>
.land-compare {
  display: grid;
  gap: var(--cu-space-4);
}
@layer vuetify-overrides.cu-reset {
  :where(.land-compare) :where(p) {
    margin: 0;
  }
}
.land-compare__answer {
  font-size: var(--cu-font-title);
  font-weight: 700;
  line-height: 1.3;
}
</style>
