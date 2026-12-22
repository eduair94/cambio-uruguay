<template>
  <!-- La ficha común de los avisos (assets/css/listing-cards.css). El título cubre la tarjeta y lleva
       al aviso original: acá no hay ficha propia, el equipo se compra donde se publicó. -->
  <article
    class="cu-listing-card cu-listing-card--product"
    :data-listing-id="listing.listingId"
    data-testid="solar-eq-card"
  >
    <DirectoryCardPhoto
      :href="listing.url"
      :title="listing.title"
      :tabindex="-1"
      class="sol-eq-card__photo cu-listing-card__photo cu-listing-card__photo--product"
    >
      <img
        v-if="listing.image && !failed"
        :src="listing.image"
        :alt="listing.title"
        loading="lazy"
        width="360"
        height="240"
        referrerpolicy="no-referrer"
        @error="failed = true"
      />
      <span v-else class="cu-listing-card__nophoto">
        <VIcon :icon="SOLAR_EQ_KIND_ICON[listing.kind]" size="40" />
      </span>
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <p class="cu-listing-card__meta cu-listing-card__meta--product">{{ kindLine }}</p>
      <h3 class="cu-listing-card__title cu-listing-card__title--product">
        <DirectoryQuickLink :href="listing.url" class="cu-stretched-link">{{
          listing.title
        }}</DirectoryQuickLink>
      </h3>
      <p class="cu-listing-card__price">
        {{ price.main }}
        <span v-if="price.usd" class="text-body-2 text-medium-emphasis">({{ price.usd }})</span>
      </p>
      <p v-if="unit" class="cu-listing-card__meta cu-listing-card__meta--product">{{ unit }}</p>
      <p v-if="listing.kind === 'kit'" class="cu-listing-card__meta cu-listing-card__meta--product">
        El aviso no dice que incluya la instalación
      </p>
      <p v-if="specs.length" class="cu-listing-card__badges mt-1">
        <span
          v-for="spec in specs"
          :key="spec"
          class="cu-listing-card__pill cu-listing-card__pill--plain"
          >{{ spec }}</span
        >
      </p>
      <p v-if="place" class="cu-listing-card__meta cu-listing-card__meta--product">{{ place }}</p>
      <p class="cu-listing-card__meta cu-listing-card__source">
        {{ solarEquipmentSeller(listing) }}
        <VIcon icon="mdi-open-in-new" size="14" aria-hidden="true" />
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  SOLAR_EQ_KIND_ICON,
  SOLAR_EQ_KIND_LABEL,
  type SolarEquipment,
  solarEquipmentPrice,
  solarEquipmentSeller,
  solarEquipmentSpecs,
  solarEquipmentUnit,
} from '~/utils/solarEquipment'

const props = defineProps<{ listing: SolarEquipment }>()
const failed = ref(false)

const kindLine = computed(() =>
  [
    SOLAR_EQ_KIND_LABEL[props.listing.kind],
    props.listing.brand,
    props.listing.condition === 'used' ? 'Usado' : '',
  ]
    .filter(Boolean)
    .join(' · ')
)
const price = computed(() => solarEquipmentPrice(props.listing))
const unit = computed(() => solarEquipmentUnit(props.listing))
const specs = computed(() => solarEquipmentSpecs(props.listing))
const place = computed(() =>
  [props.listing.department, props.listing.freeShipping ? 'Envío gratis' : '']
    .filter(Boolean)
    .join(' · ')
)
</script>

<style scoped>
.sol-eq-card__photo img {
  width: 100%;
  height: 100%;
  /* Fotos de producto sobre fondo blanco: enteras, no recortadas. */
  object-fit: contain;
  display: block;
  background: #fff;
}
</style>
