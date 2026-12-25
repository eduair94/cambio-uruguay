<template>
  <DirectoryReviewQuickView :review="review" :model="model" :offset="offset" :loading="loading">
    <template #default="{ item: car }">
      <!-- El teléfono, con un clic, sin pasar por el portal. `:key`: al pasar de aviso no queda el
           número revelado del anterior. -->
      <CarsSellerPhone
        v-if="car.condition !== 'new'"
        :key="`phone-${car.key}`"
        :car="car"
        heading-tag="h3"
      />
      <CarsNewPrice v-if="car.newPrice || car.usedPrice !== undefined" :car="car" />
      <CarsMonthlyCost
        v-if="car.condition !== 'new'"
        :key="car.key"
        :car="car"
        :preference="costs"
        adjustable
        @use="emit('use-costs', $event)"
      />
      <CarsSafety :safety="car.safety" />
      <CarsConsumption
        v-if="knownConsumption(car)"
        :fuel="car.fuel"
        :economy="car.fuelEconomy"
        :costs="fichaOf(car)?.insight?.costs"
        :pending="car.condition !== 'new' && !fichas.has(car.key)"
      />
      <!-- De acá para abajo, lo que se pide aparte y llega un segundo después: si se insertara entre
           los de arriba, movería lo que ya se está leyendo (24/12/2026). -->
      <CarsParts :key="`parts-${car.key}`" :car="car" />
      <!-- Sólo la ficha trae la oferta y la revisión de fotos: la lista no las proyecta. -->
      <CarsDealerOfferSummary v-if="fichaOf(car)" :car="fichaOf(car)!.car" />
      <CarsPartsForSale
        v-if="car.condition !== 'new'"
        :key="`parts-sale-${car.key}`"
        :brand-slug="car.brandSlug"
        :model-slug="car.marketSlug"
        :year="car.year"
      />
      <CarsConsumption
        v-if="!knownConsumption(car)"
        :fuel="car.fuel"
        :economy="car.fuelEconomy"
        :costs="fichaOf(car)?.insight?.costs"
      />
      <CarsDimensions
        :dimensions="fichaOf(car)?.car.dimensions"
        :body="car.body?.type"
        :size="fichaOf(car)?.car.size"
      />
      <CarsModelFacts :facts="fichaOf(car)?.car.modelFacts" />
    </template>
  </DirectoryReviewQuickView>
</template>

<script setup lang="ts">
import type { DirectoryReview } from '~/composables/useDirectoryReview'
import {
  cardPriceOf,
  quickFacts,
  type QuickViewModel,
  type QuickViewNotice,
} from '~/utils/directoryQuickView'
import {
  CAR_FLAG_LABELS,
  CAR_FUEL_LABELS,
  CAR_SELLER_LABELS,
  CAR_TRANSMISSION_LABELS,
  type CarDetailResponse,
  carListedPriceNote,
  carPath,
  carPercent,
  formatCarBody,
  formatCarDate,
  formatCarKm,
  formatCarPrice,
  formatCarUsd,
  carSourceLabel,
  carYearText,
} from '~/utils/cars'
import type { CarCostPreference } from '~/utils/carOwnership'
import { formatCarSize } from '~/utils/carSize'
import { carComparablesSource } from '~/utils/carComparables'
import type { PublicCarListing } from '~/utils/carsPublic'
import { CAR_RISK_GUIDE } from '~/utils/carsRisk'
import { slugifyText } from '~/utils/longform'

/**
 * La vista rápida de un aviso del directorio de autos, sobre la de todos los catálogos
 * (components/directory/ReviewQuickView.vue). Todo lo que muestra ya vino con la lista, así que se
 * pinta al instante; lo que se pide aparte sólo lo sirve la ficha (`/api/cars/ficha/<key>`): la
 * galería (hasta 6 fotos), las medidas, los precios del combustible con que se calcula cuánto
 * cuestan 100 km y lo que pagaría una automotora.
 */
const props = defineProps<{
  review: DirectoryReview<PublicCarListing>
  /** Cuántos avisos hay antes del primero cargado (páginas anteriores). */
  offset: number
  costs?: CarCostPreference
}>()
const emit = defineEmits<{ 'use-costs': [preference: CarCostPreference] }>()
const localePath = useLocalePath()

/** Fichas ya pedidas, por aviso: volver a uno no vuelve a pedirla. Null = la ficha no contestó. */
const fichas = reactive(new Map<string, CarDetailResponse | null>())
const loading = ref(false)
let controller: AbortController | null = null

async function loadFicha(listing: PublicCarListing) {
  // Pasar rápido de aviso cancela el pedido del anterior, que ya no se va a ver.
  controller?.abort()
  // Un 0 km no tiene ficha: lo que hay ya vino con la lista.
  if (listing.condition === 'new' || fichas.has(listing.key)) {
    loading.value = false
    return
  }
  const own = new AbortController()
  controller = own
  loading.value = true
  try {
    const response = await $fetch<CarDetailResponse>(
      `/api/cars/ficha/${encodeURIComponent(listing.key)}`,
      { signal: own.signal, retry: 0 }
    )
    fichas.set(listing.key, response?.car ? response : null)
  } catch {
    // Sin la ficha queda la foto de la lista: la vista rápida sigue sirviendo.
    if (!own.signal.aborted) fichas.set(listing.key, null)
  } finally {
    if (controller === own) loading.value = false
  }
}
watch(
  () => props.review.currentItem.value,
  next => {
    if (next) void loadFicha(next)
  },
  { immediate: true }
)
onBeforeUnmount(() => controller?.abort())

const fichaOf = (car: PublicCarListing) => fichas.get(car.key) ?? null

/** Si la lista ya trae el consumo; si no, lo estima la ficha, que llega después. */
const knownConsumption = (car: PublicCarListing) => !!car.fuelEconomy || car.fuel === 'electrico'

function priceNote(car: PublicCarListing) {
  if (car.priceFrom)
    return 'Precio «desde» de la marca: puede cambiar con la versión, el color y la forma de pago.'
  const listed = carListedPriceNote(car)
  if (listed) return listed
  if (car.priceDrop)
    return `Bajó de ${formatCarPrice({ price: car.priceDrop.from, currency: car.priceDrop.currency })} el ${formatCarDate(car.priceDrop.since)}`
  if (car.priceConverted) return `≈ ${formatCarUsd(car.priceUsd)} a la cotización del día`
  if (car.source === 'marca' || car.source === 'concesionaria')
    return `Precio publicado en su web · visto por primera vez el ${formatCarDate(car.firstSeen)}`
  return `Precio pedido en el aviso · visto por primera vez el ${formatCarDate(car.firstSeen)}`
}

/** Sólo con una cohorte medida: es la misma cuenta que pone la marca «bajo la mediana». */
function compare(car: PublicCarListing) {
  if (!car.opportunity) return null
  const { gap, n } = car.opportunity
  return `${carPercent(gap)} debajo de la mediana de ${n} ${car.brand} ${car.model} ${car.year} iguales.`
}

/** Lo que el propio aviso declara va pegado al precio: es lo primero que hay que saber. */
function notices(car: PublicCarListing): QuickViewNotice[] {
  const out: QuickViewNotice[] = []
  const declared = [...new Set(car.risks.map(risk => CAR_RISK_GUIDE[risk.category].label))]
  if (declared.length)
    out.push({
      type: 'warning',
      text: `El vendedor declara: ${declared.join(', ').toLowerCase()}.`,
    })
  for (const flag of car.flags.slice(0, 1))
    out.push({ type: 'warning', text: CAR_FLAG_LABELS[flag] })
  if (car.currencyInferred)
    out.push({
      type: 'info',
      text: 'El aviso no dice la moneda: la dedujimos comparando con autos iguales.',
    })
  return out
}

function model(car: PublicCarListing): QuickViewModel {
  const gallery = fichaOf(car)?.car.pictures
  return {
    title: car.title,
    pictures: gallery?.length ? gallery : car.picture ? [car.picture] : [],
    price: `${car.priceFrom ? 'Desde ' : ''}${formatCarPrice(car)}`,
    cardPrice: cardPriceOf(car),
    priceNote: priceNote(car),
    compare: compare(car),
    comparables: carComparablesSource(car),
    notices: notices(car),
    facts: quickFacts([
      ['Año', carYearText(car)],
      ['Kilómetros', car.condition === 'new' ? '0 km' : formatCarKm(car.km)],
      ['Caja', car.transmission && CAR_TRANSMISSION_LABELS[car.transmission]],
      ['Combustible', car.fuel && CAR_FUEL_LABELS[car.fuel]],
      ['Carrocería', formatCarBody(car.body)],
      ['Tamaño', formatCarSize(car.size)],
      ['Versión', [car.trim, car.engine].filter(Boolean).join(' · ')],
      [
        'Dónde',
        [car.department, car.sellerType && CAR_SELLER_LABELS[car.sellerType]]
          .filter(Boolean)
          .join(' · '),
      ],
    ]),
    detailTo: car.condition === 'new' ? null : localePath(carPath(car.key)),
    externalHref: car.permalink || null,
    externalLabel: `Ver en ${carSourceLabel(car)}`,
    downloadName: slugifyText([car.brand, car.model, carYearText(car)].filter(Boolean).join(' ')),
  }
}
</script>
