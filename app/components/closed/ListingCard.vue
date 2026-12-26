<template>
  <!-- La ficha de los demás directorios (assets/css/listing-cards.css). Un aviso que Facebook retiró no
       tiene adónde ir: su tarjeta no es un enlace. -->
  <article
    class="cu-listing-card"
    :class="{ 'cl-card--plain': !listing.image }"
    :data-listing-id="listing.id"
    data-testid="closed-card"
  >
    <component
      :is="listing.url ? DirectoryQuickLink : 'span'"
      v-bind="listing.url ? { href: listing.url, tabindex: -1, 'aria-label': listing.title } : {}"
      class="cu-listing-card__photo"
    >
      <DirectoryCardImage
        :src="listing.image"
        :alt="listing.title"
        :icon="CLOSED_RUBRO[listing.rubro].icon"
        :eager="eager"
      />
    </component>
    <div class="cu-listing-card__body">
      <div class="cu-listing-card__badges">
        <span
          class="cu-listing-card__tag"
          :class="
            listing.state === 'sold' ? 'cu-listing-card__tag--drop' : 'cu-listing-card__tag--plain'
          "
          data-testid="closed-state"
          >{{ closedStateLabel(listing) }}</span
        >
      </div>
      <h3 class="cu-listing-card__title">
        <DirectoryQuickLink v-if="listing.url" :href="listing.url" class="cu-stretched-link">{{
          listing.title
        }}</DirectoryQuickLink>
        <template v-else>{{ listing.title }}</template>
      </h3>
      <p v-if="price" class="cu-listing-card__price cu-num">
        <span class="cl-asked">Pedía</span> {{ price }}
      </p>
      <p v-if="facts" class="cu-listing-card__meta">{{ facts }}</p>
      <p v-if="listing.place" class="cu-listing-card__meta" translate="no">{{ listing.place }}</p>
      <p v-if="day" class="cu-listing-card__meta">
        <span>{{ closedSinceLabel(listing) }}</span> <span translate="no">{{ day }}</span>
      </p>
      <p class="cu-listing-card__meta cu-listing-card__source">{{ closedSourceLabel(listing) }}</p>
    </div>
  </article>
</template>

<script setup lang="ts">
import { DirectoryQuickLink } from '#components'
import {
  CLOSED_RUBRO,
  closedDay,
  closedFactsLine,
  closedPriceLine,
  closedSinceLabel,
  closedSourceLabel,
  closedStateLabel,
  type ClosedPublicListing,
} from '~/utils/closedListings'

const props = withDefaults(
  defineProps<{
    listing: ClosedPublicListing
    /** Está en la primera pantalla: su foto no espera a que se baje. */
    eager?: boolean
  }>(),
  { eager: false }
)
const { locale } = useI18n()
const day = computed(() => closedDay(props.listing.since, locale.value))
const price = computed(() => closedPriceLine(props.listing))
const facts = computed(() => closedFactsLine(props.listing))
</script>

<style scoped>
/* En una sola columna, un recuadro vacío del ancho de la pantalla no dice nada. */
@media (max-width: 599px) {
  .cl-card--plain .cu-listing-card__photo {
    display: none;
  }
}
.cl-asked {
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
