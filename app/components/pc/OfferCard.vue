<template>
  <!-- La ficha común de los avisos (assets/css/listing-cards.css). El título cubre la tarjeta: lleva a
       la ficha propia si es un aviso del directorio de usadas, y si no, a la tienda. -->
  <article class="cu-listing-card cu-listing-card--product" data-testid="pc-offer-card">
    <DirectoryCardPhoto
      :to="target.to && localePath(target.to)"
      :href="target.href"
      :title="offer.title"
      :tabindex="-1"
      class="cu-listing-card__photo cu-listing-card__photo--product"
    >
      <DirectoryCardImage
        v-model:swapped="swapped"
        :src="offer.image"
        :backup="offer.stock"
        :alt="offer.title"
        :icon="PC_ROLE_ICON[offer.role]"
        whole
        :eager="eager"
        @dead="dead = true"
      />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <p class="cu-listing-card__badges mb-0">
        <span
          class="cu-listing-card__pill"
          :class="`cu-listing-card__pill--${offer.condition === 'new' ? 'new' : 'used'}`"
          >{{ offer.condition === 'new' ? 'Nuevo' : 'Usado' }}</span
        >
        <span class="cu-listing-card__pill cu-listing-card__pill--plain">{{ offer.label }}</span>
        <span
          v-if="reference"
          class="cu-listing-card__pill cu-listing-card__pill--plain"
          data-testid="pc-offer-reference"
          >Foto de referencia</span
        >
      </p>
      <h3 class="cu-listing-card__title cu-listing-card__title--product">
        <DirectoryQuickLink
          :to="target.to && localePath(target.to)"
          :href="target.href"
          class="cu-stretched-link"
          >{{ offer.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="cu-listing-card__price">
        {{ price.main }}
        <span v-if="price.usd" class="text-body-2 text-medium-emphasis">({{ price.usd }})</span>
      </p>
      <p
        v-if="deal"
        class="cu-listing-card__meta cu-listing-card__meta--product"
        :class="{ 'pc-offer-card__good': deal.good }"
      >
        {{ deal.text }}
      </p>
      <p v-if="!offer.credible" class="cu-listing-card__meta cu-listing-card__meta--product">
        Precio fuera de lo común para esta pieza: leé bien el aviso
      </p>
      <p
        v-else-if="offer.currencyInferred"
        class="cu-listing-card__meta cu-listing-card__meta--product"
      >
        El aviso no dice la moneda: la dedujimos por el monto
      </p>
      <p v-if="offer.score" class="cu-listing-card__meta cu-listing-card__meta--product">
        Rendimiento {{ offer.score }} de 100
      </p>
      <p v-if="facts" class="cu-listing-card__meta cu-listing-card__meta--product">{{ facts }}</p>
      <PcBetterLine v-if="offer.better" :better="offer.better" />
      <p class="cu-listing-card__meta cu-listing-card__source">
        {{ pcOfferSeller(offer) }}{{ offer.department ? ` · ${offer.department}` : '' }}
        <VIcon v-if="target.href" icon="mdi-open-in-new" size="14" aria-hidden="true" />
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
import { PC_ROLE_ICON, pcFactLine } from '~/utils/pcBuilder'
import {
  pcOfferDeal,
  pcOfferPrice,
  pcOfferSeller,
  pcOfferTarget,
  type PcListedOffer,
} from '~/utils/pcOffers'

const props = defineProps<{ offer: PcListedOffer; eager?: boolean }>()
const localePath = useLocalePath()

/** El aviso no trae foto, o la suya ya no carga: se ve una de esa pieza, y se dice. */
const swapped = ref(false)
const dead = ref(false)
const reference = computed(
  () => !!props.offer.stock && !dead.value && (swapped.value || !props.offer.image)
)
const target = computed(() => pcOfferTarget(props.offer))
const price = computed(() => pcOfferPrice(props.offer))
const deal = computed(() => (props.offer.credible ? pcOfferDeal(props.offer) : null))
const facts = computed(() => pcFactLine(props.offer))
</script>

<style scoped>
.pc-offer-card__good {
  color: var(--cu-success-ink);
  font-weight: 600;
}
</style>
