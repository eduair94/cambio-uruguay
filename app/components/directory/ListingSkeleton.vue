<template>
  <!--
    The first results of a directory, before any arrive: placeholders with the SHAPE of the card
    that will replace them, drawn with the card's own classes (`property/Card`'s `property-card`,
    or the shared `cu-listing-card`), so the radius, the photo's proportion and the switch from row to tile
    at each width are the card's and nothing moves when the results land.

    It renders the cards themselves, without a wrapper: the page puts it inside its own results
    grid. The label goes to screen readers only, from an element taken out of the grid's flow.
    Once there are results, a new search dims them under `directory/ResultsLoading` instead.
  -->
  <span class="d-sr-only" role="status">{{ label }}</span>
  <article
    v-for="n in count"
    :key="n"
    :class="card.article"
    class="listing-skeleton"
    aria-hidden="true"
    data-testid="listing-skeleton"
  >
    <div :class="card.photo">
      <VSkeletonLoader type="ossein" class="listing-skeleton__photo" />
    </div>
    <div :class="card.body" class="listing-skeleton__body">
      <VSkeletonLoader
        v-for="(line, i) in card.lines"
        :key="i"
        type="ossein"
        class="listing-skeleton__line"
        :width="line[0]"
        :height="line[1]"
      />
    </div>
  </article>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    /** Read by screen readers ("Buscando alquileres…"). */
    label: string
    /**
     * property: `property/Card` (rentals, sales, opportunities).
     * listing: the shared `cu-listing-card` (autos, motos, computadoras).
     * product: its `--product` variant (equipar, movilidad).
     */
    shape?: 'property' | 'listing' | 'product'
    /** `property/Card`'s `layout`. */
    layout?: 'tile' | 'row' | 'rail'
    /** `property/Card`'s `photo-first` (rentals on a phone). */
    photoFirst?: boolean
    count?: number
  }>(),
  { shape: 'listing', layout: 'tile', photoFirst: false, count: 6 }
)

/** Width and height of each line: place, price, sub-line, title over two lines, facts. */
type Line = [string, number]

const card = computed(() => {
  if (props.shape === 'property') {
    return {
      article: [
        'property-card',
        `property-card--${props.layout}`,
        { 'property-card--photo-first': props.photoFirst },
      ],
      photo: 'property-card__photo',
      body: 'property-card__main',
      lines: [
        ['40%', 12],
        ['55%', 24],
        ['70%', 12],
        ['92%', 16],
        ['64%', 16],
        ['50%', 12],
      ] as Line[],
    }
  }
  const product = props.shape === 'product'
  return {
    article: ['cu-listing-card', { 'cu-listing-card--product': product }],
    photo: ['cu-listing-card__photo', { 'cu-listing-card__photo--product': product }],
    body: 'cu-listing-card__body',
    lines: [
      ['88%', 14],
      ['56%', 14],
      ['44%', 22],
      ['72%', 12],
      ['40%', 12],
    ] as Line[],
  }
})
</script>

<style scoped>
.listing-skeleton {
  pointer-events: none;
}
.listing-skeleton__photo {
  position: absolute;
  inset: 0;
  border-radius: 0;
  background: transparent;
}
.listing-skeleton__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 16px;
}
.listing-skeleton__line {
  max-width: 100%;
  border-radius: 4px;
  background: transparent;
}
@media (prefers-reduced-motion: reduce) {
  .listing-skeleton :deep(.v-skeleton-loader__bone::after) {
    animation: none;
  }
}
</style>
