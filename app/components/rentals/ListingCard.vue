<!--
  Un aviso de alquiler en la lista de /alquileres-uruguay, sobre la tarjeta común de inmuebles
  (`property/Card.vue`). La comparación del barrio y los avisos de cada portal están a un toque,
  en la vista rápida (`rentals/QuickView.vue`): la abre un toque en cualquier parte de la tarjeta
  (desde el 9/12/2026), sin salir de la lista, y la ficha se abre desde ahí. El título sigue siendo
  el enlace a la ficha para Ctrl, Cmd, el botón del medio y los buscadores.
-->
<template>
  <PropertyCard
    class="rental-card"
    :layout="layout === 'lista' ? 'rail' : 'tile'"
    photo-first
    :title="title"
    :to="rentalPropertyPath(property.key)"
    :place="rentalDisplayZone(property) || t('unknown')"
    :facts="facts"
    :address="property.address || ''"
    :features="features"
    :feature-notes="featureNotes"
    :marks="marks"
    :source="offer ? RENTAL_SOURCE_LABEL[offer.source] : ''"
    :seller="sellerLine"
    :seen="t('seenShort', { date: propertyCardDay(seenAt, locale) })"
    :seen-at="seenAt"
    :seen-note="t('seen', { date: rentalReadingDate(seenAt, locale) || t('unknown') })"
    :original="originalUrl"
    :original-label="
      t('originalAdvert', { source: offer ? RENTAL_SOURCE_LABEL[offer.source] : '' })
    "
    original-rel="noopener noreferrer nofollow"
    original-cta="rental-card-offer"
    :viewer="hasPhoto"
    :viewer-label="t('quickView')"
    :no-photo-label="t('noPhoto')"
    quick-view
    @open="$emit('open')"
    @quick-view="$emit('quick-view', 0)"
  >
    <!-- Un carrusel: se pasan las fotos sin salir de la búsqueda y tocar una abre la vista rápida
         en esa foto. Con Ctrl, Cmd, Shift o el botón del medio, la ficha en otra pestaña. -->
    <template v-if="hasPhoto" #photo>
      <PropertyPhotoCarousel
        cta="rental-photo-open"
        :photos="rentalCardPhotoRefs(property)"
        :total="property.photoCount"
        :source="gallerySource"
        :title="title"
        :eager="eager"
        :open-label="t('quickView')"
        @open="$emit('quick-view', $event)"
        @failed="$emit('photo-failed')"
        @click.capture="onPhotoPointer"
        @auxclick="onPhotoPointer"
        @mousedown="onPhotoPointer"
      />
    </template>
    <template #price>
      <ClosedMark :closed="property.closed" />
      <p
        v-if="distance"
        class="rental-card__distance"
        data-testid="rental-card-distance"
        data-clarity-mask="true"
      >
        {{ distance }}
      </p>
      <p class="rental-card__cost">
        <span class="property-card__price rental-card__price" data-testid="rental-card-price">{{
          total === null ? rent : rentalTight(rentalMoney(total, 'UYU', locale))
        }}</span>
        <span class="property-card__soft rental-card__cost-label">{{
          t(total === null ? 'rent' : 'rentAndExpenses')
        }}</span>
      </p>
      <p class="property-card__soft rental-card__expenses">
        <template v-if="total !== null">{{ rent }} {{ t('rent').toLowerCase() }} · </template
        >{{ expenses
        }}<template v-if="offer?.commonExpensesSource === 'description'">
          ({{ t('expensesFromDescription') }})</template
        >
      </p>
      <p
        v-if="offer?.currencyInferred"
        class="property-card__soft"
        data-testid="rental-card-currency-inferred"
      >
        {{ t('currencyInferred') }}
      </p>
      <p
        v-if="offer?.stayPriceSuspect"
        class="rental-card__stay"
        data-testid="rental-card-stay-price"
        :title="t('stayPriceNote')"
      >
        <VIcon size="14" aria-hidden="true">mdi-weather-night</VIcon>
        {{ t('stayPriceChip') }}<span class="d-sr-only">: {{ t('stayPriceNote') }}</span>
      </p>
    </template>
    <template v-if="!property.closed" #notes>
      <RentalsAvailabilityNotice
        :summary="availability.shownSummary(property.offers, property.availability)"
      />
    </template>
    <template #photo-action>
      <VBtn
        :aria-label="`${t(favorite ? 'unfavorite' : 'favorite')}: ${title}`"
        :aria-pressed="favorite"
        :icon="favorite ? 'mdi-heart' : 'mdi-heart-outline'"
        size="44"
        variant="text"
        color="link"
        @click="$emit('favorite')"
      />
    </template>
    <template #actions>
      <VBtn
        variant="text"
        color="link"
        size="small"
        class="text-none rental-card__quick"
        data-testid="rental-card-quick"
        data-cta="rental-quick-view"
        aria-haspopup="dialog"
        :aria-label="`${t('quickView')}: ${title}`"
        @click="$emit('quick-view', 0)"
        >{{ t('quickView') }}</VBtn
      >
    </template>
    <template v-if="!property.closed" #menu>
      <RentalsAvailabilityReport
        menu
        :offers="property.offers"
        :summary="property.availability"
        :preferred="offer"
        :title="property.title"
      />
    </template>
  </PropertyCard>
</template>

<script setup lang="ts">
import { closedLinkWorks } from '~/utils/closedScope'
import { rentalMessages } from '~/utils/rentalMessages'
import { rentalDisplayTitle, rentalDisplayZone } from '~/utils/rentalDisplayPlace'
import type { RentalLayout } from '~/utils/rentalLayout'
import type { PropertyGallerySource } from '~/utils/photoViewer'
import { propertyCardDay, type PropertyCardMark } from '~/utils/propertyCard'
import { propertyDealCardMark } from '~/utils/propertyDealText'
import { portalPriceGap, rentalListedFor, rentalPortalsSummary } from '~/utils/rentalPortals'
import {
  rentalCardPhotoRefs,
  rentalMoney,
  rentalNumber,
  rentalPropertyPath,
  rentalReadingDate,
  rentalTight,
  rentalTightList,
  rentalTypeMessage,
} from '~/utils/rentalPresentation'
import { rentalPricePerM2 } from '~/utils/rentals'
import {
  RENTAL_GUARANTEE_PUBLISHED,
  RENTAL_SOURCE_LABEL,
  rentalAdvertiserLine,
  rentalPriceLabel,
  totalMonthlyUyu,
  type RentalListItem,
} from '~/utils/rentals'

const props = defineProps<{
  property: RentalListItem
  layout: RentalLayout
  usdUyu: number
  /** El instante del render en el servidor: la antigüedad se mide igual de los dos lados. */
  now: Date
  favorite: boolean
  gallerySource: PropertyGallerySource
  /** Ninguna foto de la propiedad cargó: se muestra como «sin foto». */
  photosFailed?: boolean
  /** La distancia al punto de referencia, ya escrita. */
  distance?: string
  eager?: boolean
}>()
defineEmits<{
  open: []
  favorite: []
  /** La vista rápida, en la foto que se tocó (0 desde el botón del pie). */
  'quick-view': [photo: number]
  'photo-failed': []
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
const availability = useRentalAvailability()
const router = useRouter()

/**
 * La foto es un botón del carrusel, no un enlace: sola no sabría abrir la ficha en otra pestaña.
 * Un toque común sigue de largo y abre la vista rápida; con Ctrl, Cmd, Shift o el botón del medio
 * se abre la ficha aparte, como en cualquier enlace (y como la foto de la tarjeta de autos).
 */
function onPhotoPointer(event: MouseEvent) {
  if (!(event.target as Element | null)?.closest?.('.photo-carousel__slide')) return
  const middle = event.button === 1
  // El botón del medio, al apretarlo, arranca el desplazamiento automático de Windows.
  if (event.type === 'mousedown') {
    if (middle) event.preventDefault()
    return
  }
  const aside =
    event.type === 'auxclick' ? middle : event.metaKey || event.ctrlKey || event.shiftKey
  if (!aside) return
  event.preventDefault()
  event.stopPropagation()
  window.open(router.resolve(rentalPropertyPath(props.property.key)).href, '_blank', 'noopener')
}

const offer = computed(() => props.property.matchingOffer ?? props.property.offers[0])
/** El aviso del portal; vacío si ya no se ofrece y su enlace no abre. */
const originalUrl = computed(() => {
  const { closed } = props.property
  return !closed || closedLinkWorks(closed) ? offer.value?.url || '' : ''
})
// «APARTAMENTO EN POCITOS» se lee como un grito entre tarjetas escritas normal: el título visible y
// el texto alternativo de la foto van con mayúsculas de nombre si el portal lo escribió todo en una
// caja. El título y la descripción de la ficha siguen con el del portal.
const title = computed(() => rentalDisplayTitle(props.property.title))
// «Anunciante sin identificar» repetido en casi todas las tarjetas era ruido: la tarjeta sólo
// nombra al anunciante cuando se sabe algo de él. La ficha lo sigue diciendo.
const sellerLine = computed(() => {
  const line = rentalAdvertiserLine(offer.value, t)
  return line === t('advertiserUnknown') ? '' : line
})
/** Sólo se previsualiza lo que la tarjeta ya pudo mostrar: sin portada no hay galería que abrir. */
const hasPhoto = computed(() => Boolean(offer.value?.image) && !props.photosFailed)
const seenAt = computed(() => offer.value?.lastSeen || props.property.lastSeen)
const total = computed(() => (offer.value ? totalMonthlyUyu(offer.value, props.usdUyu) : null))
const rent = computed(() =>
  offer.value
    ? rentalTight(rentalMoney(offer.value.price, offer.value.currency, locale.value))
    : rentalPriceLabel(props.property.price, props.property.currency, props.usdUyu)
)
const expenses = computed(() => {
  const advert = offer.value
  if (advert?.commonExpenses === 0) return t('noExpenses')
  if (!advert || advert.commonExpenses === null || !advert.commonExpensesCurrency)
    return t('expensesUnknown')
  return `${t('expenses')}: ${rentalTight(rentalMoney(advert.commonExpenses, advert.commonExpensesCurrency, locale.value))}`
})
const facts = computed(() => {
  const { propertyType, bedrooms, bathrooms, area } = props.property
  /** The same rule and headline price as the "Menor precio por m²" sort; nothing when it can't say. */
  const perM2 = rentalPricePerM2(props.property)
  // Cada dato entero (espacios que no cortan) y el renglón sólo se parte entre datos: «$ 541/m²»
  // quedaba con el «$» al final de un renglón (4 de 24 tarjetas a 390 px, 4/12/2026).
  return rentalTightList([
    t(rentalTypeMessage(propertyType)),
    bedrooms === 0 ? t('studio') : bedrooms && t('bedroomCount', { n: bedrooms }, bedrooms),
    bathrooms !== null && t('bathroomCount', { n: bathrooms }, bathrooms),
    // Con separador de miles: «1.200 m²», nunca «1200».
    area && `${rentalNumber(area, locale.value)}\u00A0m²`,
    perM2 !== null && t('pricePerM2', { price: rentalMoney(perM2, 'UYU', locale.value) }),
  ])
})
const features = computed(() => {
  const advert = offer.value
  // Lo que declara el aviso, dueño directo incluido: texto suave, no una marca con borde.
  return rentalTightList([
    advert?.petsAllowed && t('pets'),
    (advert?.parkingSpaces ?? 0) > 0 && t('parking'),
    advert?.furnished && t('furnished'),
    advert?.furnished === false && t('unfurnished'),
    ...(advert?.guarantees ?? [])
      .filter(guarantee => RENTAL_GUARANTEE_PUBLISHED.includes(guarantee))
      .map(guarantee => t(guarantee)),
    advert?.ownerDirect?.declared && t('owner'),
  ])
})
// En cuántos portales está y desde cuándo: datos para leer, en el mismo renglón suave. Hasta el
// 4/12/2026 eran marcas con borde y, junto a las demás, cada tarjeta parecía una sopa de marcas.
const featureNotes = computed<PropertyCardMark[]>(() => {
  const { property } = props
  const list: PropertyCardMark[] = []
  const portals = rentalPortalsSummary(property)
  // Lo que ya no se ofrece dice cuánto estuvo publicado arriba del precio (closed/Mark.vue).
  const listed = property.closed ? null : rentalListedFor(property, props.now)
  if (portals) {
    const several = portals.portals > 1
    list.push({
      id: 'portals',
      testid: 'rental-card-portals',
      text: portals.cheapest
        ? t(several ? 'portalsFrom' : 'advertsFrom', {
            n: several ? portals.portals : portals.adverts,
            price: rentalTight(
              rentalMoney(portals.cheapest.price, portals.cheapest.currency, locale.value)
            ),
          })
        : t(several ? 'portals' : 'adverts', { n: several ? portals.portals : portals.adverts }),
    })
  }
  if (listed)
    list.push({
      id: 'listed',
      testid: 'rental-card-listed',
      note: listed.basis === 'observed' ? t('listedObservedNote') : undefined,
      text: t(listed.basis === 'published' ? 'listedPublished' : 'listedObserved', {
        days: listed.days,
      }),
    })
  return list
})
// Con color sólo lo que ningún portal puede escribir (cuánto menos pide que sus parecidas, la baja
// de precio y la diferencia entre portales) y la advertencia que evita leer mal el precio (alquiler de invierno).
const marks = computed<PropertyCardMark[]>(() => {
  const { property } = props
  const list = propertyDealCardMark(property.deal, t, locale.value)
  const gap = property.closed ? null : portalPriceGap(property)
  const drop = property.priceDrop
  if (drop)
    list.push({
      id: 'drop',
      tone: 'good',
      icon: 'mdi-arrow-down',
      testid: 'rental-card-drop',
      note: t('dropNote'),
      text: t('dropLine', {
        pct: rentalNumber(drop.pct, locale.value),
        from: rentalTight(rentalPriceLabel(drop.from, drop.currency, 0)),
        date: rentalReadingDate(drop.at, locale.value) || t('unknown'),
      }),
    })
  if (gap)
    list.push({
      id: 'gap',
      tone: 'good',
      icon: 'mdi-swap-horizontal',
      testid: 'rental-card-gap',
      note: t('gapNote'),
      text: t('gapLine', {
        cheap: RENTAL_SOURCE_LABEL[gap.cheapestSource],
        dear: RENTAL_SOURCE_LABEL[gap.runnerUpSource],
        diff: rentalTight(rentalMoney(gap.diffUyu, 'UYU', locale.value)),
        pct: rentalNumber(gap.diffPct, locale.value),
      }),
    })
  if (offer.value?.terms?.includes('invernal'))
    list.push({ id: 'winter', tone: 'warn', text: t('winter') })
  return list
})
</script>

<style scoped>
.rental-card__distance {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.rental-card__cost {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
}
/* El botón de texto del pie: la letra chica de la fuente del aviso y 44 px para el dedo. */
.rental-card__quick {
  height: 44px;
  font-weight: 600;
}
/* Una advertencia, no un dato: tinta del texto (contraste) sobre un fondo de alerta. */
.rental-card__stay {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-warning), 0.16);
  font-weight: 600;
}
.rental-card__stay .v-icon {
  color: rgb(var(--v-theme-warning));
}
</style>
