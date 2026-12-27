<template>
  <!--
    La ficha de los demás directorios (assets/css/listing-cards.css): la foto manda en el
    teléfono y en la tarjeta. El título lleva al aviso original, porque la pieza se compra donde se
    publicó.
  -->
  <article class="cu-listing-card" :data-listing-id="listing.listingId">
    <DirectoryCardPhoto
      :href="listing.url || null"
      :title="listing.title"
      :quick-view="quickView"
      :tabindex="quickView ? undefined : -1"
      class="cu-listing-card__photo"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="listing.image"
        :alt="listing.title"
        :icon="carPartsIcon(listing)"
        whole
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <ClosedMark :closed="listing.closed" />
      <p class="cu-listing-card__meta cr-card__kind">{{ carPartsKindLine(listing) }}</p>
      <h3 class="cu-listing-card__title">
        <DirectoryQuickLink
          :href="listing.url || null"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ listing.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="cu-listing-card__price cr-card__price">
        {{ price.main }}
        <span v-if="price.pesos" class="cr-card__pesos">({{ price.pesos }})</span>
      </p>
      <p class="cu-listing-card__meta cr-card__fit">Para {{ carPartsCarLine(listing) }}</p>
      <p v-if="years || place" class="cu-listing-card__meta cr-card__fit">
        {{ years }}<template v-if="years && place">&nbsp;· </template>
        <span class="d-inline-block">{{ place }}</span>
      </p>
      <p v-if="listing.oem" class="cu-listing-card__meta cr-card__fit">OEM {{ listing.oem }}</p>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p v-if="listing.department" class="cu-listing-card__meta">{{ listing.department }}</p>
          <p class="cu-listing-card__meta cu-listing-card__source">
            {{ carPartsSourceLine(listing) }}
            <VIcon icon="mdi-open-in-new" size="14" class="cr-card__out" aria-hidden="true" />
          </p>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import {
  carPartsCarLine,
  carPartsIcon,
  carPartsKindLine,
  carPartsPlaceLine,
  carPartsPriceLine,
  carPartsSourceLine,
  carPartsYearsLine,
  type CarPartPublicListing,
} from '~/utils/carPartsDirectory'

const props = withDefaults(
  defineProps<{
    listing: CarPartPublicListing
    /** Hay un año en la búsqueda: el aviso que no declara los suyos lo dice. */
    yearAsked?: boolean
    /** La foto abre la vista rápida de la lista (docs/app/MODO_REPASO.md); sin ella, el aviso. */
    quickView?: boolean
    /** Está en la primera pantalla: su foto no espera a que se baje. */
    eager?: boolean
  }>(),
  { yearAsked: false, quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()

const price = computed(() => carPartsPriceLine(props.listing))
const years = computed(
  () => carPartsYearsLine(props.listing) || (props.yearAsked ? 'Sin año declarado' : '')
)
const place = computed(() => carPartsPlaceLine(props.listing))
</script>

<style scoped>
.cr-card__kind {
  font-weight: 600;
}
.cr-card__price {
  font-variant-numeric: tabular-nums;
}
.cr-card__pesos {
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
}
/* Para qué auto, qué lado y qué OEM: es lo que decide si sirve, así que nunca se corta con «…». */
.cu-listing-card__meta.cr-card__fit {
  white-space: normal;
  overflow: visible;
  overflow-wrap: anywhere;
}
.cr-card__out {
  vertical-align: -2px;
  margin-left: 2px;
}
</style>
