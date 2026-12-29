<template>
  <!--
    The card of computers and mowers (assets/css/listing-cards.css): the photo on top, and the title is
    the link that covers it. It goes to the ORIGINAL advert, because these have no page here.
  -->
  <article class="cu-listing-card" :data-listing-id="listing.listingId">
    <DirectoryCardPhoto
      :href="listing.url"
      :title="listing.title"
      :quick-view="quickView"
      :tabindex="quickView ? undefined : -1"
      class="cu-listing-card__photo"
      @quick-view="emit('quick-view')"
    >
      <DirectoryCardImage
        :src="listing.image"
        :alt="listing.title"
        :icon="TECNOLOGIA_PAGES[listing.category].icon"
        whole
        :eager="eager"
      />
    </DirectoryCardPhoto>
    <div class="cu-listing-card__body">
      <p class="tec-card__kind">
        <span>{{ listing.modelLabel || listing.variantLabel }}</span> ·
        <span>{{ tecnologiaConditionLabel(listing) }}</span>
      </p>
      <h3 class="cu-listing-card__title">
        <DirectoryQuickLink
          :href="listing.url"
          :quick-view="quickView"
          class="cu-stretched-link"
          @quick-view="emit('quick-view')"
          >{{ listing.title }}</DirectoryQuickLink
        >
      </h3>
      <p class="tec-card__price cu-listing-card__price">
        {{ price.main }}
        <span v-if="price.pesos" class="tec-card__pesos">({{ price.pesos }})</span>
      </p>
      <p v-if="listing.currencyInferred" class="cu-listing-card__meta">
        {{ EQUIPAR_CURRENCY_INFERRED_NOTE }}
      </p>
      <p v-if="price.before" class="cu-listing-card__meta">
        Antes <s>{{ price.before }}</s>
        <span v-if="listing.discountPct"> · {{ listing.discountPct }} % menos</span>
      </p>
      <ul v-if="specs.length" class="tec-card__specs" aria-label="Lo que dice el aviso">
        <li v-for="spec in specs" :key="spec">{{ spec }}</li>
      </ul>
      <p v-if="listing.freeShipping" class="cu-listing-card__meta">Envío gratis</p>
      <div class="cu-listing-card__foot">
        <div class="cu-listing-card__where">
          <p v-if="place" class="cu-listing-card__meta">{{ place }}</p>
          <p class="cu-listing-card__meta cu-listing-card__source">
            {{ tecnologiaSourceLine(listing) }}
            <VIcon icon="mdi-open-in-new" size="14" aria-hidden="true" />
          </p>
        </div>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { EQUIPAR_CURRENCY_INFERRED_NOTE } from '~/utils/equiparProductos'
import {
  TECNOLOGIA_PAGES,
  tecnologiaConditionLabel,
  tecnologiaPriceLine,
  tecnologiaSourceLine,
  tecnologiaSpecChips,
  type TecnologiaPublicListing,
} from '~/utils/tecnologia'

const props = withDefaults(
  defineProps<{
    listing: TecnologiaPublicListing
    /** The photo opens the quick view of the list; without it, the advert. */
    quickView?: boolean
    /** On the first screen: its photo does not wait for the scroll. */
    eager?: boolean
  }>(),
  { quickView: false }
)
const emit = defineEmits<{ 'quick-view': [] }>()

const price = computed(() => tecnologiaPriceLine(props.listing))
const specs = computed(() => tecnologiaSpecChips(props.listing))
const place = computed(() => props.listing.department || props.listing.location || '')
</script>

<style scoped>
.tec-card__kind {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.tec-card__price {
  font-variant-numeric: tabular-nums;
}
.tec-card__pesos {
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
}
.tec-card__specs {
  list-style: none;
  margin: 2px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.tec-card__specs li {
  font-size: 0.75rem;
  line-height: 1.3;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
</style>
