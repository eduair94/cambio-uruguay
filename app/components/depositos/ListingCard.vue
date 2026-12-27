<template>
  <!-- La ficha común de los avisos (assets/css/listing-cards.css). No hay ficha propia: se alquila o se
       compra donde se publicó, así que el título lleva al aviso original. La foto abre la vista
       rápida, como en cortadoras. -->
  <article
    class="cu-listing-card cu-listing-card--product"
    :data-listing-id="listing.listingId"
    data-testid="deposito-card"
  >
    <DirectoryCardPhoto
      :href="listing.url"
      :title="listing.title"
      quick-view
      class="cu-listing-card__photo cu-listing-card__photo--product"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="listing.image"
        :alt="listing.title"
        :icon="DEPOSITO_ICON"
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <p class="cu-listing-card__meta cu-listing-card__meta--product">{{ kindLine }}</p>
      <h3 class="cu-listing-card__title cu-listing-card__title--product">
        <DirectoryQuickLink
          :href="listing.url"
          quick-view
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ listing.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="cu-listing-card__price">
        {{ price.main }}
        <span v-if="price.notes.length" class="text-body-2 text-medium-emphasis">{{
          price.notes.join(' · ')
        }}</span>
      </p>
      <p v-if="specs.length" class="cu-listing-card__badges mt-1">
        <span
          v-for="spec in specs"
          :key="spec"
          class="cu-listing-card__pill cu-listing-card__pill--plain"
          >{{ spec }}</span
        >
      </p>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p v-if="place" class="cu-listing-card__meta cu-listing-card__meta--product">
            {{ place }}
          </p>
          <p class="cu-listing-card__meta cu-listing-card__source">
            {{ depositoSeller(listing) }}
            <VIcon icon="mdi-open-in-new" size="14" aria-hidden="true" />
          </p>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  DEPOSITO_ICON,
  type DepositoListing,
  depositoKindLine,
  depositoPlace,
  depositoPriceLine,
  depositoSeller,
  depositoSpecs,
} from '~/utils/depositos'

const props = defineProps<{
  listing: DepositoListing
  /** Está en la primera pantalla: su foto no espera a que se baje. */
  eager?: boolean
}>()
const emit = defineEmits<{ 'quick-view': [] }>()

const kindLine = computed(() => depositoKindLine(props.listing))
const price = computed(() => depositoPriceLine(props.listing))
/** Las primeras: un aviso que lo dice todo tapaba el lugar. El resto está en la vista rápida. */
const specs = computed(() => depositoSpecs(props.listing).slice(0, 5))
const place = computed(() => depositoPlace(props.listing))
</script>
