<template>
  <aside
    class="rental-map-detail"
    :class="{ 'rental-map-detail--fullscreen': fullscreen }"
    data-testid="rental-map-detail"
    role="region"
    aria-labelledby="rental-map-detail-heading"
    :aria-busy="pending"
    @keydown.esc.stop.prevent="emit('close')"
  >
    <header class="rental-map-detail__header">
      <h3 id="rental-map-detail-heading" ref="heading" tabindex="-1">{{ t('mapProperty') }}</h3>
      <VBtn
        data-testid="rental-map-detail-close"
        icon="mdi-close"
        variant="text"
        :aria-label="t('mapClose')"
        @click="emit('close')"
      />
    </header>
    <div ref="body" class="rental-map-detail__body" tabindex="0" :aria-label="t('mapProperty')">
      <div v-if="pending" class="rental-map-detail__loading">
        <p v-if="point" class="rental-map-detail__price">
          {{ money(point.price, point.currency) }}
        </p>
        <p v-if="point?.neighborhood">{{ point.neighborhood }}</p>
        <LoadingState variant="skeleton" type="image, paragraph" :label="t('mapLoading')" />
      </div>
      <div v-else-if="error" class="rental-map-detail__error" role="alert">
        <VIcon size="32">mdi-home-search-outline</VIcon>
        <p>{{ t(error === 'unavailable' ? 'mapUnavailable' : 'mapDetailError') }}</p>
        <VBtn color="primary" variant="tonal" @click="emit('retry')">{{ t('retry') }}</VBtn>
      </div>
      <template v-else-if="property && offer">
        <div class="rental-map-detail__hero">
          <div class="rental-map-detail__photo">
            <!-- La propiedad abierta ya vino con todas sus fotos: el carrusel no pide nada. -->
            <PropertyPhotoCarousel
              v-if="photos.length && !photoFailed"
              :photos="photos"
              :title="title"
              eager
              @open="openViewer"
              @failed="photoFailed = true"
            />
            <span v-else><VIcon size="28">mdi-home-city-outline</VIcon>{{ t('noPhoto') }}</span>
          </div>
          <div class="rental-map-detail__intro">
            <p class="rental-map-detail__where">{{ location || t('unknown') }}</p>
            <p v-if="distanceLabel">{{ distanceLabel }}</p>
            <h4>{{ title }}</h4>
            <p v-if="address">{{ address }}</p>
            <NuxtLink
              :to="rentalPropertyPath(property.key)"
              class="rental-map-detail__full-link"
              @pointerdown="rememberRentalSearch(route.fullPath)"
              @click="rememberRentalSearch(route.fullPath)"
              >{{ t('detail') }}</NuxtLink
            >
          </div>
        </div>

        <div class="rental-map-detail__cost">
          <ClosedMark :closed="property.closed" />
          <p class="rental-map-detail__price">
            {{ money(offer.price, offer.currency) }} <span>{{ t('rent') }}</span>
          </p>
          <p class="rental-map-detail__fees">{{ expensesLabel(offer) }}</p>
          <dl class="rental-map-detail__total">
            <dt>{{ t('monthlyTotal') }}</dt>
            <dd>{{ total === null ? t('unknown') : money(total) }}</dd>
          </dl>
          <p class="rental-map-detail__note">
            {{ t(total === null ? 'mapTotalUnknown' : 'totalHint') }}
          </p>
          <p v-if="usesConversion && usdUyu > 0" class="rental-map-detail__note">
            {{ t('rate', { rate: rentalRate(usdUyu, locale) }) }}
          </p>
        </div>

        <h4 class="rental-map-detail__section-title">{{ t('features') }}</h4>
        <dl class="rental-map-detail__facts">
          <div>
            <dt>{{ t('type') }}</dt>
            <dd>{{ t(rentalTypeMessage(property.propertyType)) }}</dd>
          </div>
          <div>
            <dt>{{ t('bedrooms') }}</dt>
            <dd>
              {{ property.bedrooms === 0 ? t('studio') : (property.bedrooms ?? t('unknown')) }}
            </dd>
          </div>
          <div>
            <dt>{{ t('bathrooms') }}</dt>
            <dd>{{ property.bathrooms ?? t('unknown') }}</dd>
          </div>
          <div>
            <dt>{{ t('mapArea') }}</dt>
            <dd>{{ property.area ? area(property.area) : t('unknown') }}</dd>
          </div>
        </dl>
        <div v-if="features.length" class="rental-map-detail__tags">
          <VChip v-for="feature in features" :key="feature" size="small" variant="tonal">{{
            feature
          }}</VChip>
        </div>
        <template v-if="guarantees.length">
          <h4 class="rental-map-detail__section-title">{{ t('conditions') }}</h4>
          <p>{{ guarantees.join(' · ') }}</p>
        </template>

        <section
          v-if="description || detailedAreas.length || amenities.length"
          class="rental-map-detail__source-details"
          data-testid="rental-map-source-details"
          aria-labelledby="rental-map-source-title"
        >
          <h4 id="rental-map-source-title" class="rental-map-detail__section-title">
            {{ t('mapDescription') }}
          </h4>
          <p class="rental-map-detail__note">
            {{ t('mapDetailsSource', { source: sourceLabel(offer.source) }) }}
          </p>
          <p v-if="description" class="rental-map-detail__description">{{ description }}</p>
          <dl v-if="detailedAreas.length" class="rental-map-detail__facts">
            <div v-for="item in detailedAreas" :key="item.label">
              <dt>{{ t(item.label) }}</dt>
              <dd>{{ area(item.value!) }}</dd>
            </div>
          </dl>
          <template v-if="amenities.length">
            <h4 class="rental-map-detail__section-title">{{ t('mapAmenities') }}</h4>
            <ul class="rental-map-detail__amenities">
              <li v-for="amenity in amenities" :key="amenity">{{ amenity }}</li>
            </ul>
          </template>
        </section>

        <h4 v-if="!property.closed || offers.length" class="rental-map-detail__section-title">
          {{ t('mapPortals') }}
        </h4>
        <RentalsAvailabilityReport
          v-if="!property.closed"
          :offers="offers"
          :summary="property.availability"
          :preferred="offer"
          :title="property.title"
        />
        <ul class="rental-map-detail__offers cu-list-reset">
          <li v-for="entry in offers" :key="`${entry.source}:${entry.listingId}`">
            <a
              :href="rentalSavedSafeUrl(entry.url)!"
              target="_blank"
              rel="noopener noreferrer nofollow"
              :aria-label="`${t('mapOpen', { source: sourceLabel(entry.source) })}: ${money(entry.price, entry.currency)}`"
            >
              <span class="rental-map-detail__offer-line"
                ><strong>{{ sourceLabel(entry.source) }}</strong
                ><VIcon size="18">mdi-open-in-new</VIcon></span
              >
              <span v-if="isMatching(entry)" class="rental-map-detail__matching">{{
                t('mapMatching')
              }}</span>
              <span class="rental-map-detail__offer-line"
                ><span>{{ t('rent') }}</span
                ><strong>{{ money(entry.price, entry.currency) }}</strong></span
              >
              <span>{{ expensesLabel(entry) }}</span>
              <span v-if="totalMonthlyUyu(entry, usdUyu) !== null"
                >{{ t('monthlyTotal') }}: {{ money(totalMonthlyUyu(entry, usdUyu)!) }}</span
              >
            </a>
          </li>
        </ul>
        <p class="rental-map-detail__publisher">{{ sellerLabel }}</p>
        <PropertyAdvertiserContact v-if="!property.closed" :publisher="offer" />
        <PropertyPhoneReveal
          v-if="!property.closed"
          probe
          operation="rent"
          :property-key="property.key"
          :title="property.title"
          :publishers="property.offers"
          heading-tag="h4"
        />
        <PropertyNearbyServices operation="rent" :property-key="property.key" />
        <p class="rental-map-detail__note">{{ t('seen', { date: seen }) }}</p>
        <p class="rental-map-detail__note">{{ t('mapLocationHint') }}</p>
        <p v-if="!property.closed" class="rental-map-detail__note">{{ t('mapContactHint') }}</p>
      </template>
    </div>
    <footer v-if="property && offer && !pending && !error" class="rental-map-detail__footer">
      <VBtn
        data-testid="rental-map-detail-save"
        :icon="favorite ? 'mdi-heart' : 'mdi-heart-outline'"
        :aria-label="t(favorite ? 'unfavorite' : 'favorite')"
        :aria-pressed="favorite"
        color="link"
        variant="tonal"
        @click="emit('favorite', property)"
      />
      <VBtn
        v-if="offerUrl"
        :href="offerUrl"
        target="_blank"
        rel="noopener noreferrer nofollow"
        color="primary"
        append-icon="mdi-open-in-new"
        class="rental-map-detail__open"
        >{{ t('mapOpen', { source: sourceLabel(offer.source) }) }}</VBtn
      >
    </footer>
    <PropertyPhotoLightbox
      v-if="property"
      v-model="viewerOpen"
      :title="title"
      :photos="photos"
      :start-index="viewerIndex"
      :detail-href="rentalPropertyPath(property.key)"
    />
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { closedLinkWorks } from '~/utils/closedScope'
import { rentalMessages } from '~/utils/rentalMessages'
import {
  rentalMoney,
  rentalNumberLocale,
  rentalPhotoRefs,
  rentalPropertyPath,
  rentalRate,
  rentalTight,
  rentalTypeMessage,
  rememberRentalSearch,
} from '~/utils/rentalPresentation'
import { rentalDisplayTitle } from '~/utils/rentalDisplayPlace'
import { rentalSavedSafeUrl } from '~/utils/rentalSaved'
import {
  RENTAL_GUARANTEE_PUBLISHED,
  RENTAL_SOURCE_LABEL,
  rentalAdvertiserLine,
  totalMonthlyUyu,
  type RentalCurrency,
  type RentalMapPoint,
  type RentalOffer,
  type RentalPublicProperty,
} from '~/utils/rentals'

const props = defineProps<{
  property: RentalPublicProperty | null
  point: RentalMapPoint | null
  usdUyu: number
  pending: boolean
  error: 'unavailable' | 'failed' | null
  favorite: boolean
  distanceLabel?: string
  /**
   * El mapa ocupa la pantalla: el panel se acomoda dentro de su marco (debajo del botón de salir,
   * sobre la atribución) en vez de fijarse a la ventana de la página.
   */
  fullscreen?: boolean
}>()
const emit = defineEmits<{
  close: []
  retry: []
  favorite: [property: RentalPublicProperty]
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
const route = useRoute()
const heading = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const photoFailed = ref(false)
const offer = computed(() => props.property?.matchingOffer ?? props.property?.offers[0])
// Expanded data is fetched only after a marker is opened and belongs to the matching advert.
const description = computed(() => {
  const value = offer.value?.details?.description?.trim() || ''
  return value.length > 600
    ? `${value
        .slice(0, 600)
        .replace(/\s+\S*$/, '')
        .trimEnd()}…`
    : value
})
const detailedAreas = computed(() =>
  [
    { label: 'mapBuiltArea', value: offer.value?.details?.builtArea },
    { label: 'mapTotalArea', value: offer.value?.details?.totalArea },
    { label: 'mapLandArea', value: offer.value?.details?.landArea },
    { label: 'mapTerraceArea', value: offer.value?.details?.terraceArea },
  ].filter(area => typeof area.value === 'number' && Number.isFinite(area.value) && area.value > 0)
)
const amenities = computed(() => (offer.value?.details?.amenities ?? []).slice(0, 8))
const title = computed(() => rentalDisplayTitle(offer.value?.title || props.property?.title || ''))
const address = computed(() => {
  const value = props.property?.address?.trim() || ''
  const compare = new Intl.Collator(locale.value, { sensitivity: 'base', ignorePunctuation: true })
  // Some portals put their headline in the address field; repeating it adds no location detail.
  return [title.value, props.property?.title || ''].some(
    candidate =>
      compare.compare(value.replace(/\s+/g, ' '), candidate.trim().replace(/\s+/g, ' ')) === 0
  )
    ? ''
    : value
})
// Todas las fotos de todos sus avisos, en el orden de la tarjeta y de la ficha.
const photos = computed(() => (props.property ? rentalPhotoRefs(props.property) : []))
const viewerOpen = ref(false)
const viewerIndex = ref(0)
function openViewer(index: number) {
  viewerIndex.value = index
  viewerOpen.value = true
}
/** De lo que ya no se ofrece, sólo se enlaza el aviso que todavía abre. */
const linkWorks = computed(() => !props.property?.closed || closedLinkWorks(props.property.closed))
const offerUrl = computed(() => (linkWorks.value ? rentalSavedSafeUrl(offer.value?.url) : null))
const offers = computed(() =>
  linkWorks.value
    ? (props.property?.offers ?? []).filter(entry => rentalSavedSafeUrl(entry.url))
    : []
)
const location = computed(() =>
  [props.property?.neighborhood, props.property?.department].filter(Boolean).join(', ')
)
const total = computed(() => (offer.value ? totalMonthlyUyu(offer.value, props.usdUyu) : null))
const usesConversion = computed(
  () => offer.value?.currency === 'USD' || offer.value?.commonExpensesCurrency === 'USD'
)
// Los formatos de la tarjeta y de la ficha, con espacios que no cortan: «$ 32.000», «45 m²».
const money = (value: number, currency: RentalCurrency = 'UYU') =>
  rentalTight(rentalMoney(value, currency, locale.value))
// La superficie como la publica el portal, igual que en la ficha (sin redondear).
const area = (value: number) => rentalTight(`${value} m²`)
function expensesLabel(entry: RentalOffer) {
  if (entry.commonExpenses === 0) return t('noExpenses')
  if (entry.commonExpenses === null || !entry.commonExpensesCurrency) return t('expensesUnknown')
  return `${t('expenses')}: ${money(entry.commonExpenses, entry.commonExpensesCurrency)}`
}
const sourceLabel = (source: RentalOffer['source']) => RENTAL_SOURCE_LABEL[source]
const isMatching = (entry: RentalOffer) =>
  entry.source === offer.value?.source && entry.listingId === offer.value?.listingId
// Conditions belong to the displayed offer, just like its rent and common expenses.
const features = computed(() =>
  [
    offer.value?.petsAllowed ? t('pets') : '',
    (offer.value?.parkingSpaces ?? 0) > 0 ? `${t('parking')} (${offer.value?.parkingSpaces})` : '',
    offer.value?.furnished ? t('furnished') : '',
    offer.value?.furnished === false ? t('unfurnished') : '',
    offer.value?.terms?.includes('invernal') ? t('winter') : '',
  ].filter(Boolean)
)
const guarantees = computed(() =>
  (offer.value?.guarantees ?? [])
    .filter(value => RENTAL_GUARANTEE_PUBLISHED.includes(value))
    .map(value => t(value))
)
const sellerLabel = computed(() => rentalAdvertiserLine(offer.value, t))
const seen = computed(() => {
  const value = offer.value?.lastSeen || ''
  const date = new Date(value)
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(rentalNumberLocale(locale.value), {
        hourCycle: 'h23',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        ...(dateOnly ? {} : { hour: '2-digit' as const, minute: '2-digit' as const }),
        timeZone: dateOnly ? 'UTC' : 'America/Montevideo',
      }).format(date)
    : t('unknown')
})
watch(
  () => photos.value.map(photo => photo.url).join('\n'),
  () => {
    photoFailed.value = false
  }
)
watch(
  () => props.property?.key,
  () => {
    if (body.value) body.value.scrollTop = 0
  }
)
onMounted(async () => {
  await nextTick()
  heading.value?.focus({ preventScroll: true })
})
</script>

<style scoped>
.rental-map-detail__full-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
  font-weight: 600;
}
.rental-map-detail {
  position: absolute;
  inset: 12px 12px 12px auto;
  z-index: 2;
  width: min(360px, calc(100% - 72px));
  display: flex;
  flex-direction: column;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  border-radius: 12px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.24);
  overflow: hidden;
  font-size: 0.875rem;
  line-height: 1.5;
}
.rental-map-detail p,
.rental-map-detail h3,
.rental-map-detail h4,
.rental-map-detail dl,
.rental-map-detail dd {
  margin: 0;
}
.rental-map-detail__header,
.rental-map-detail__footer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  flex-shrink: 0;
}
.rental-map-detail__header {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-map-detail__header h3 {
  flex: 1;
  font-size: 0.875rem;
}
.rental-map-detail__header .v-btn,
.rental-map-detail__footer .v-btn {
  min-width: 44px;
  min-height: 44px;
}
.rental-map-detail__body {
  overflow-y: auto;
  overscroll-behavior-y: contain;
  min-height: 0;
  padding: 0 16px 20px;
}
.rental-map-detail__body:focus-visible,
.rental-map-detail__header h3:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
.rental-map-detail__photo {
  margin: 0 -16px;
  height: 180px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.rental-map-detail__photo > span {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  padding: 8px;
  text-align: center;
  font-size: 0.75rem;
}
.rental-map-detail__intro {
  padding-top: 12px;
}
.rental-map-detail__intro h4 {
  font-size: 1rem;
  line-height: 1.4;
  margin: 4px 0;
  overflow-wrap: anywhere;
}
.rental-map-detail__intro p {
  font-size: 0.8rem;
  overflow-wrap: anywhere;
}
.rental-map-detail__where {
  color: rgb(var(--v-theme-link));
}
.rental-map-detail__cost {
  margin-top: 16px;
  padding: 12px 0;
  border-block: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-map-detail__price {
  font-size: var(--cu-font-stat);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.rental-map-detail__price span {
  font-size: 0.75rem;
  font-weight: 400;
}
.rental-map-detail .rental-map-detail__fees {
  margin-top: 4px;
}
.rental-map-detail .rental-map-detail__total {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  font-weight: 700;
}
.rental-map-detail__total dd {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.rental-map-detail .rental-map-detail__note {
  font-size: 0.75rem;
  margin-top: 8px;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.rental-map-detail .rental-map-detail__section-title {
  margin: 20px 0 8px;
  font-size: 0.875rem;
}
.rental-map-detail__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.rental-map-detail__facts dt {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.rental-map-detail__facts dd {
  font-weight: 600;
}
.rental-map-detail__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 16px;
}
.rental-map-detail .rental-map-detail__description {
  margin-top: 10px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.rental-map-detail__source-details > .rental-map-detail__facts {
  margin-top: 16px;
}
.rental-map-detail__amenities {
  padding-left: 20px;
  margin: 0;
  overflow-wrap: anywhere;
}
.rental-map-detail__amenities li + li {
  margin-top: 4px;
}
.rental-map-detail__offers li + li {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-map-detail__offers a {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 0;
  color: inherit;
  text-decoration: none;
  font-size: 0.8rem;
}
.rental-map-detail__offers a:hover .rental-map-detail__offer-line:first-child {
  text-decoration: var(--cu-link-hover, underline);
}
.rental-map-detail__offer-line {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.rental-map-detail__offer-line:first-child {
  color: rgb(var(--v-theme-link));
}
.rental-map-detail__matching {
  font-size: 0.75rem;
  color: rgb(var(--v-theme-link));
}
.rental-map-detail .rental-map-detail__publisher {
  margin-top: 16px;
  overflow-wrap: anywhere;
}
.rental-map-detail__footer {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-map-detail__open {
  flex: 1;
  min-width: 0 !important;
  height: auto;
  padding-block: 10px;
  font-size: 0.8rem;
}
.rental-map-detail__open :deep(.v-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.rental-map-detail__loading,
.rental-map-detail__error {
  padding-top: 16px;
}
.rental-map-detail__error p {
  margin: 12px 0 16px;
}
/* A pantalla completa, en escritorio: debajo del botón de salir y sobre la atribución del mapa. */
.rental-map-detail--fullscreen {
  inset: 76px 12px 32px auto;
}
@media (max-width: 959px) {
  .rental-map-detail {
    position: fixed;
    inset: auto max(8px, env(safe-area-inset-right))
      calc(60px + max(12px, env(safe-area-inset-bottom))) max(8px, env(safe-area-inset-left));
    /* Above Leaflet's controls (1000), below the app bar, scrim and drawer (1004-1006). */
    z-index: 1003;
    width: auto;
    max-height: min(62dvh, calc(100dvh - 170px));
  }
  /* A pantalla completa es una hoja DENTRO del marco del mapa (que ya descuenta las áreas
     seguras): abajo, sobre la atribución, y nunca más alta que lo que deja libre la barra. */
  .rental-map-detail--fullscreen {
    position: absolute;
    inset: auto 8px 32px;
    max-height: min(62%, calc(100% - 160px));
  }
}
@media (max-width: 959px), (max-height: 700px) {
  .rental-map-detail__hero {
    display: grid;
    grid-template-columns: 88px minmax(0, 1fr);
    gap: 12px;
    padding-top: 12px;
  }
  .rental-map-detail__photo {
    margin: 0;
    height: 110px;
    border-radius: 8px;
    overflow: hidden;
  }
  .rental-map-detail__intro {
    padding: 0;
  }
  .rental-map-detail__intro h4 {
    font-size: 0.875rem;
  }
}
</style>
