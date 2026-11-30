<!--
  El veredicto del termómetro del mercado para UNA serie: ¿sube, baja o no hay tendencia clara?
  Sólo el veredicto PUBLICADO (cambia después de tres corridas seguidas); sin documento o sin
  veredicto no dibuja nada, ni una tarjeta vacía. En cotizaciones, el percentil del año va siempre
  que exista. docs/app/MARKET_TRENDS.md.
-->
<template>
  <VCard v-if="copy || fxLine" variant="outlined" class="market-trend pa-4">
    <p class="market-trend__eyebrow">{{ eyebrow }}</p>
    <p v-if="copy" class="market-trend__title text-subtitle-1 font-weight-bold">
      <VIcon :icon="ICON[copy.tone]" size="22" color="primary" class="market-trend__icon" />
      <span>{{ copy.title }}</span>
    </p>
    <p v-if="sameOfferLine" class="text-body-2 market-trend__line">{{ sameOfferLine }}</p>
    <p v-if="fxLine" class="text-body-2 market-trend__line">{{ fxLine }}</p>
    <p v-if="regimeLine" class="text-body-2 market-trend__line">{{ regimeLine }}</p>
    <p v-if="copy" class="text-body-2 text-medium-emphasis market-trend__line">
      {{ copy.detail }}
    </p>
    <p v-if="doc" class="text-caption text-medium-emphasis market-trend__line">
      {{ methodNote(doc) }}
      <NuxtLink :to="localePath(MARKET_TRENDS_PATH)">Cómo lo medimos</NuxtLink>
    </p>
  </VCard>
</template>

<script setup lang="ts">
import {
  fxPositionCopy,
  MARKET_TRENDS_PATH,
  methodNote,
  regimeCopy,
  sameOfferCopy,
  verdictCopy,
  type MarketTrendPublicDoc,
  type VerdictCopy,
} from '~/utils/marketTrends'

const props = withDefaults(
  defineProps<{
    doc: MarketTrendPublicDoc | null | undefined
    /** The page's own "misma oferta" at 30 days, when it already has it. */
    sameOffer?: { chg: number | null; n: number } | null
    eyebrow?: string
  }>(),
  { sameOffer: null, eyebrow: '¿Suben o bajan?' }
)

const ICON: Record<VerdictCopy['tone'], string> = {
  up: 'mdi-trending-up',
  down: 'mdi-trending-down',
  flat: 'mdi-trending-neutral',
}

const localePath = useLocalePath()
const copy = computed(() => verdictCopy(props.doc))
const fxLine = computed(() => (props.doc?.vertical === 'fx' ? fxPositionCopy(props.doc) : null))
// The secondary lines only make sense under a verdict.
const regimeLine = computed(() => (copy.value ? regimeCopy(props.doc) : null))
const sameOfferLine = computed(() => (copy.value ? sameOfferCopy(props.sameOffer) : null))
</script>

<style scoped>
.market-trend {
  border-color: rgba(var(--v-theme-primary), 0.35);
}
.market-trend__eyebrow {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
  margin: 0 0 4px;
}
.market-trend__title {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.35;
  margin: 0;
}
.market-trend__icon {
  flex: none;
  margin-top: 1px;
}
.market-trend__line {
  margin: 6px 0 0;
}
</style>
