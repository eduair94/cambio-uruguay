<template>
  <ul class="rental-alert-summary__chips cu-list-reset">
    <li v-for="label in shown" :key="label">{{ label }}</li>
    <li v-if="shown.length < labels.length" class="rental-alert-summary__more">
      <VBtn variant="text" size="small" color="link" @click="expanded = true">{{
        t('moreFilters', { n: labels.length - shown.length }, labels.length - shown.length)
      }}</VBtn>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { ADVERT_CLAIM_LABELS } from '~/utils/advertFacts'
import { rentalAlertMessages } from '~/utils/rentalAlertMessages'
import { rentalAvailabilityCopy } from '~/utils/rentalAvailabilityMessages'
import { normalizeRentalQuery, RENTAL_SOURCE_LABEL } from '~/utils/rentals'
import { normalizeOpportunityQuery } from '~/utils/propertyOpportunityQuery'
import { MUTUALISTA_SEDES } from '~/utils/mutualistaSedes'
import type { RentalAlertKind } from '~/utils/rentalAlerts'
import { isListingAlertKind, listingAlertChips } from '~/utils/listingAlerts'
import { isListingWatchFeed, listingWatchChips } from '~/utils/listingWatch'
import { leadAlertChips } from '~/utils/leadAlerts'

const props = withDefaults(
  defineProps<{
    kind: RentalAlertKind
    filters: Record<string, unknown>
    /** One more chip at the end, for what is not a filter («Con bajas de precio»). */
    extra?: string
    /** How many chips before «+4 filtros». 0 = all of them. */
    limit?: number
  }>(),
  { extra: '', limit: 0 }
)
const { t, locale } = useI18n({ useScope: 'local', messages: rentalAlertMessages })
/** What an alert without filters follows. */
const ALL_LABEL: Record<RentalAlertKind, string> = {
  'rental-search': 'allFilters',
  'rental-opportunity': 'allOpportunities',
  'car-search': 'allCars',
  'moto-search': 'allMotos',
  'sale-search': 'allSales',
  'part-search': 'allParts',
  'computer-search': 'allComputer',
  'pcpart-search': 'allPcpart',
  'home-search': 'allHome',
  'mobility-search': 'allMobility',
  'mower-search': 'allMower',
  'solar-search': 'allSolar',
  'container-search': 'allContainer',
  'tech-search': 'allTech',
  'listing-watch': 'followedListing',
  'lead-search': 'allLeads',
}
/**
 * Listing directories: the same chips the page shows above its results. A followed advert has no
 * search to show: its chips are what it was (title, price, directory).
 */
const chips = computed(() => {
  if (props.kind === 'lead-search') return leadAlertChips(props.filters)
  if (props.kind === 'listing-watch') {
    const feed = props.filters.feed
    return listingWatchChips(
      props.filters,
      locale.value,
      isListingWatchFeed(feed) ? t(`watchFeed-${feed}`) : ''
    )
  }
  return isListingAlertKind(props.kind)
    ? listingAlertChips(props.kind, props.filters, locale.value)
    : []
})
/** Kinds whose chips come ready-made, not from the rental/opportunity rows below. */
const hasChips = computed(
  () =>
    props.kind === 'listing-watch' || props.kind === 'lead-search' || isListingAlertKind(props.kind)
)
const number = (n: number) =>
  new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(n)
/** Filtros cuyo valor ya dice qué es: «Montevideo», «Apartamento», «Con garaje». */
const SPEAKS_ALONE = new Set([
  'department',
  'neighborhood',
  'anyNeighborhood',
  'type',
  'features',
  'sharedLiving',
])
const rows = computed(() => {
  const result: { label: string; value: string; alone?: boolean }[] = []
  if (hasChips.value) return result
  const availability = rentalAvailabilityCopy(locale.value)
  const addAvailability = (value: 'all' | 'hide_multiple' | 'hide_any') => {
    if (value !== 'all') result.push({ label: availability.filter, value: availability[value] })
  }
  const add = (label: string, value: unknown) => {
    if (value !== '' && value !== null && value !== undefined && value !== false)
      result.push({ label: t(label), value: String(value), alone: SPEAKS_ALONE.has(label) })
  }
  const typeLabels: Record<string, string> = {
    vivienda: 'homes',
    garaje: 'garage',
    apartamento: 'apartment',
    casa: 'house',
    habitacion: 'room',
    local: 'commercial',
    oficina: 'office',
    terreno: 'land',
    otro: 'other',
  }
  if (props.kind === 'rental-search') {
    const q = normalizeRentalQuery(props.filters)
    addAvailability(q.availability)
    add('text', q.q)
    add('department', q.department)
    add(
      'anyNeighborhood',
      (q.neighborhoods.length ? q.neighborhoods : [q.neighborhood]).filter(Boolean).join(' · ')
    )
    if (q.excludeNeighborhoods?.length)
      add('excludeNeighborhoods', q.excludeNeighborhoods.join(' · '))
    if (q.types.length) add('type', q.types.map(type => t(typeLabels[type] || type)).join(' · '))
    if (q.excludeTypes?.length)
      add('excludeTypes', q.excludeTypes.map(type => t(typeLabels[type] || type)).join(' · '))
    if (q.sharedLiving)
      add('sharedLiving', t(q.sharedLiving === 'solo' ? 'sharedLivingOnly' : 'sharedLivingHide'))
    if (q.source && q.source !== 'all')
      add('source', RENTAL_SOURCE_LABEL[q.source as keyof typeof RENTAL_SOURCE_LABEL] || q.source)
    if (q.excludeSources?.length)
      add('excludeSources', q.excludeSources.map(source => RENTAL_SOURCE_LABEL[source]).join(' · '))
    if (q.excludeWords?.length) add('excludeWords', q.excludeWords.join(' · '))
    if (q.bedrooms !== null)
      add(
        'bedrooms',
        q.bedrooms === 0 ? t('studio') : t(q.bedroomsExact ? 'exact' : 'minimum', { n: q.bedrooms })
      )
    if (q.bathrooms !== null) add('bathrooms', t('minimum', { n: q.bathrooms }))
    for (const key of ['priceMin', 'priceMax', 'monthlyMax', 'expensesMax'] as const)
      if (q[key] !== null) add(key, `UYU ${number(q[key]!)}`)
    if (q.currency) add('currency', q.currency)
    for (const key of ['areaMin', 'areaMax'] as const)
      if (q[key] !== null) add(key, `${number(q[key]!)} m²`)
    for (const key of ['pets', 'parking', 'furnished', 'owner', 'multi'] as const)
      if (q[key]) add('features', t(key))
    if (q.unfurnished) add('features', t('unfurnished'))
    if (q.term) add('features', t(q.term === 'invernal' ? 'termWinter' : 'termAnnual'))
    if (q.withExpenses) add('features', t('expensesKnown'))
    if (q.hideStayPrices) add('features', t('hideStayPrices'))
    if (q.guarantees.length) add('anyGuarantee', q.guarantees.map(value => t(value)).join(' · '))
    if (q.amenities.length)
      add('amenities', q.amenities.map(value => t(`amenity-${value}`)).join(' · '))
    if (q.dice?.length)
      add('advertSays', q.dice.map(claim => ADVERT_CLAIM_LABELS[claim]).join(' · '))
    if (q.sedes.length) {
      add(
        'healthCenters',
        q.sedes
          .map(id => {
            const sede = MUTUALISTA_SEDES.find(row => row.osmId === id)
            return sede ? `${sede.mutualista} · ${sede.nombre}` : String(id)
          })
          .join(' / ')
      )
      add('nearby', t('radius', { n: q.radioKm }))
    }
  } else {
    const q = normalizeOpportunityQuery(props.filters)
    addAvailability(q.availability)
    add('department', q.department)
    add('neighborhood', q.neighborhood)
    if (q.type !== 'all') add('type', t(typeLabels[q.type]))
    if (q.bedrooms !== '')
      add('bedrooms', q.bedrooms === 0 ? t('studio') : t('exact', { n: q.bedrooms }))
    if (q.maxPrice !== null) add('maxRent', `UYU ${number(q.maxPrice)}`)
    if (q.signal !== 'all') add('signalFilter', t(q.signal))
    if (q.evidence !== 'all') add('evidenceFilter', t(q.evidence))
    if (q.confidence !== 'all') add('confidence', t(q.confidence))
  }
  return result
})

const expanded = ref(false)
const labels = computed(() => {
  const filters = hasChips.value
    ? chips.value
    : rows.value.map(row => (row.alone ? row.value : `${row.label}: ${row.value}`))
  return [...(filters.length ? filters : [t(ALL_LABEL[props.kind])]), props.extra].filter(Boolean)
})
/** One chip over the limit is shown: «+1 filtro» takes the same room as the filter. */
const shown = computed(() =>
  !props.limit || expanded.value || labels.value.length <= props.limit + 1
    ? labels.value
    : labels.value.slice(0, props.limit)
)
</script>

<style scoped>
.rental-alert-summary__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rental-alert-summary__chips li {
  padding: 4px 12px;
  border-radius: 16px;
  background: rgba(var(--v-theme-link), 0.12);
  font-size: var(--cu-font-meta);
  font-weight: 600;
  line-height: 20px;
  overflow-wrap: anywhere;
}
/* The button is the 28px of a chip; its touch area reaches 44. */
.rental-alert-summary__chips .rental-alert-summary__more {
  padding: 0;
  background: none;
}
.rental-alert-summary__more .v-btn {
  position: relative;
  min-height: 28px;
  height: 28px;
  padding: 0 8px;
  letter-spacing: normal;
  text-transform: none;
}
.rental-alert-summary__more .v-btn::before {
  position: absolute;
  inset: -8px 0;
  content: '';
}
</style>
