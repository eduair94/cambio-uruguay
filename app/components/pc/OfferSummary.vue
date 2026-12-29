<!--
  Una oferta en un renglón: foto, modelo, precio, lo que decide si entra y quién la vende. La usan
  las piezas del armador y la lista de «Cambiar»; los botones van en el slot `actions`.
-->
<template>
  <div class="pc-offer">
    <div class="pc-offer__photo">
      <DirectoryCardImage
        v-model:swapped="swapped"
        :src="offer.image"
        :backup="offer.stock"
        alt=""
        :icon="PC_ROLE_ICON[offer.role]"
        whole
        @dead="dead = true"
      />
    </div>
    <div class="pc-offer__body">
      <slot name="lead" />
      <h3 class="pc-offer__name">{{ offer.label }}</h3>
      <p class="pc-offer__price">
        <slot name="price">
          {{ price.main }}
          <span v-if="price.usd" class="text-body-2 text-medium-emphasis">{{ price.usd }}</span>
        </slot>
      </p>
      <p v-if="!bare" class="pc-offer__meta">
        <span>{{ offer.condition === 'new' ? 'Nuevo' : 'Usado' }}</span> ·
        <span data-notranslate>{{ seller }}</span>
      </p>
      <p v-if="facts.length" class="pc-offer__meta">
        <template v-for="(fact, index) in facts" :key="fact">
          {{ index ? ' · ' : '' }}
          <span>{{ fact }}</span>
        </template>
      </p>
      <p v-if="offer.score" class="pc-offer__meta">Rendimiento {{ offer.score }} de 100</p>
      <p
        v-if="!bare && deal && offer.credible"
        class="pc-offer__meta"
        :class="{ 'is-good': deal.good }"
      >
        {{ deal.text }}
      </p>
      <p v-if="!bare && offer.currencyInferred" class="pc-offer__meta">
        El aviso no dice la moneda: la dedujimos por el monto.
      </p>
      <p v-if="reference" class="pc-offer__meta">Foto de referencia</p>
      <slot />
    </div>
    <div v-if="$slots.actions" class="pc-offer__actions"><slot name="actions" /></div>
  </div>
</template>

<script setup lang="ts">
import { PC_ROLE_ICON, pcFactLine, type PcOffer } from '~/utils/pcBuilder'
import { pcOfferDeal, pcOfferPrice, pcOfferSeller } from '~/utils/pcOffers'

const props = defineProps<{
  offer: PcOffer
  /** Sólo el modelo: la pieza no se compra en este aviso (ya la tiene, o la trae de afuera). */
  bare?: boolean
}>()
const swapped = ref(false)
const dead = ref(false)
// El armador cambia de aviso sin volver a montar el renglón.
watch(
  () => props.offer.id,
  () => (dead.value = false)
)
const reference = computed(
  () => !!props.offer.stock && !dead.value && (swapped.value || !props.offer.image)
)
const price = computed(() => pcOfferPrice(props.offer))
// Un elemento por dato: una frase con datos pegados no se puede traducir.
const facts = computed(() => pcFactLine(props.offer).split(' · ').filter(Boolean))
const seller = computed(() =>
  [pcOfferSeller(props.offer), props.offer.department].filter(Boolean).join(' · ')
)
const deal = computed(() => pcOfferDeal(props.offer))
</script>

<style scoped>
.pc-offer {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: var(--cu-space-3);
  align-items: start;
}
.pc-offer__photo {
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--cu-radius-sm);
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.pc-offer__body {
  display: grid;
  gap: var(--cu-space-1);
  min-width: 0;
}
.pc-offer__name,
.pc-offer__price,
.pc-offer__meta {
  margin: 0;
  overflow-wrap: anywhere;
}
.pc-offer__name {
  font-size: var(--cu-font-body);
  font-weight: 600;
  line-height: 1.3;
}
.pc-offer__price {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.pc-offer__meta {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
  line-height: 1.35;
}
.pc-offer__meta.is-good {
  color: var(--cu-success-ink);
  font-weight: 600;
}
/* A lo ancho de la tarjeta: al lado de la foto los tres botones quedaban uno por renglón. */
.pc-offer__actions {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  gap: var(--cu-space-2);
}
</style>
