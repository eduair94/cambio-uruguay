<template>
  <DirectoryQuickView
    v-if="car"
    :open="index !== null"
    :title="car.title"
    :pictures="pictures"
    :price="formatCarPrice(car)"
    :price-note="priceNote"
    :compare="compare"
    :notices="notices"
    :facts="facts"
    :detail-to="localePath(carPath(car.key))"
    :external-href="car.permalink || null"
    :external-label="`Ver en ${car.sourceName}`"
    :position="offset + (index ?? 0) + 1"
    :total="total"
    :has-prev="(index ?? 0) > 0"
    :has-next="(index ?? 0) < cars.length - 1"
    :loading="loading"
    @update:open="open => !open && emit('update:index', null)"
    @prev="move(-1)"
    @next="move(1)"
  />
</template>

<script setup lang="ts">
import type { QuickViewFact, QuickViewNotice } from '~/utils/directoryQuickView'
import {
  CAR_FLAG_LABELS,
  CAR_FUEL_LABELS,
  CAR_SELLER_LABELS,
  CAR_TRANSMISSION_LABELS,
  carListedPriceNote,
  carPath,
  carPercent,
  formatCarBody,
  formatCarDate,
  formatCarFuelEconomy,
  formatCarKm,
  formatCarPrice,
  formatCarUsd,
} from '~/utils/cars'
import {
  CAR_COST_DEFAULT,
  carMonthlyCost,
  formatCarPatente,
  formatCarUyu,
  type CarCostPreference,
} from '~/utils/carOwnership'
import type { PublicCarListing } from '~/utils/carsPublic'
import { CAR_RISK_GUIDE } from '~/utils/carsRisk'

/**
 * La vista rápida de un aviso del directorio de autos (components/directory/QuickView.vue).
 * Todo lo que muestra ya vino con la lista, así que se pinta al instante; lo único que se pide
 * aparte es la galería, que sólo sirve la ficha (`/api/cars/ficha/<key>`, hasta 6 fotos).
 */
const props = defineProps<{
  cars: readonly PublicCarListing[]
  /** El aviso abierto, como índice en `cars`; null cerrado. */
  index: number | null
  /** Cuántos avisos hay antes del primero de `cars` (páginas anteriores). */
  offset: number
  total: number | null
  costs?: CarCostPreference
}>()
const emit = defineEmits<{ 'update:index': [value: number | null] }>()
const localePath = useLocalePath()

// El último aviso abierto queda dibujado mientras el diálogo se cierra con su animación.
const shown = ref<PublicCarListing | null>(null)
watch(
  () => (props.index === null ? null : props.cars[props.index]),
  next => {
    if (next) shown.value = next
  },
  { immediate: true }
)
const car = computed(() => shown.value)

function move(step: number) {
  if (props.index === null) return
  const next = props.index + step
  if (next >= 0 && next < props.cars.length) emit('update:index', next)
}

/** Galerías ya pedidas, por aviso: volver a uno no vuelve a pedirla. */
const galleries = reactive(new Map<string, string[]>())
const loading = ref(false)
let controller: AbortController | null = null

async function loadGallery(listing: PublicCarListing) {
  // Pasar rápido de aviso cancela el pedido del anterior, que ya no se va a ver.
  controller?.abort()
  if (galleries.has(listing.key)) {
    loading.value = false
    return
  }
  const own = new AbortController()
  controller = own
  loading.value = true
  try {
    const response = await $fetch<{ car: PublicCarListing }>(
      `/api/cars/ficha/${encodeURIComponent(listing.key)}`,
      { signal: own.signal, retry: 0 }
    )
    galleries.set(listing.key, response.car?.pictures ?? [])
  } catch {
    // Sin la ficha queda la foto de la lista: la vista rápida sigue sirviendo.
    if (!own.signal.aborted) galleries.set(listing.key, [])
  } finally {
    if (controller === own) loading.value = false
  }
}
watch(
  () => (props.index === null ? null : props.cars[props.index]),
  next => {
    if (next) void loadGallery(next)
  },
  { immediate: true }
)
onBeforeUnmount(() => controller?.abort())

const pictures = computed(() => {
  const listing = car.value
  if (!listing) return []
  const gallery = galleries.get(listing.key)
  if (gallery?.length) return gallery
  return listing.picture ? [listing.picture] : []
})

const priceNote = computed(() => {
  const listing = car.value
  if (!listing) return null
  const listed = carListedPriceNote(listing)
  if (listed) return listed
  if (listing.priceDrop)
    return `Bajó de ${formatCarPrice({ price: listing.priceDrop.from, currency: listing.priceDrop.currency })} el ${formatCarDate(listing.priceDrop.since)}`
  if (listing.priceConverted) return `≈ ${formatCarUsd(listing.priceUsd)} a la cotización del día`
  return `Precio pedido en el aviso · visto por primera vez el ${formatCarDate(listing.firstSeen)}`
})

/** Sólo con una cohorte medida: es la misma cuenta que pone la marca «bajo la mediana». */
const compare = computed(() => {
  const listing = car.value
  if (!listing?.opportunity) return null
  const { gap, n } = listing.opportunity
  return `${carPercent(gap)} debajo de la mediana de ${n} ${listing.brand} ${listing.model} ${listing.year} iguales.`
})

/** Lo que el propio aviso declara va arriba del precio: es lo primero que hay que saber. */
const notices = computed<QuickViewNotice[]>(() => {
  const listing = car.value
  if (!listing) return []
  const out: QuickViewNotice[] = []
  const declared = [...new Set(listing.risks.map(risk => CAR_RISK_GUIDE[risk.category].label))]
  if (declared.length)
    out.push({
      type: 'warning',
      text: `El vendedor declara: ${declared.join(', ').toLowerCase()}.`,
    })
  for (const flag of listing.flags.slice(0, 1))
    out.push({ type: 'warning', text: CAR_FLAG_LABELS[flag] })
  if (listing.currencyInferred)
    out.push({
      type: 'info',
      text: 'El aviso no dice la moneda: la dedujimos comparando con autos iguales.',
    })
  return out
})

const facts = computed<QuickViewFact[]>(() => {
  const listing = car.value
  if (!listing) return []
  const economy = formatCarFuelEconomy(listing.fuelEconomy)
  const preference = props.costs ?? CAR_COST_DEFAULT
  const monthly = carMonthlyCost(listing.ownership, preference)
  const rows: Array<[string, string | null | undefined]> = [
    ['Año', String(listing.year)],
    ['Kilómetros', formatCarKm(listing.km)],
    ['Caja', listing.transmission && CAR_TRANSMISSION_LABELS[listing.transmission]],
    ['Combustible', listing.fuel && CAR_FUEL_LABELS[listing.fuel]],
    ['Carrocería', formatCarBody(listing.body)],
    ['Consumo', economy],
    ['Versión', [listing.trim, listing.engine].filter(Boolean).join(' · ') || null],
    [
      preference.cover === 'soa' ? 'Costo de tenerlo' : 'Costo con seguro',
      monthly === null ? null : `${formatCarUyu(monthly)} por mes`,
    ],
    ['Patente', listing.ownership && `${formatCarPatente(listing.ownership.patente)} por año`],
    [
      'Dónde',
      [listing.department, listing.sellerType && CAR_SELLER_LABELS[listing.sellerType]]
        .filter(Boolean)
        .join(' · ') || null,
    ],
  ]
  return rows
    .filter((row): row is [string, string] => !!row[1])
    .map(([label, value]) => ({ label, value }))
})
</script>
