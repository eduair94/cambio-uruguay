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
    :download-name="downloadName"
    review="autos"
    :saved="isSaved(car.key)"
    :saved-count="savedCount"
    :last-action="lastAction"
    :ended="ended"
    @update:open="open => !open && emit('update:index', null)"
    @prev="move(-1)"
    @next="move(1)"
    @save="emit('save', $event)"
    @hide="emit('hide')"
    @undo="emit('undo')"
    @show-saved="emit('show-saved')"
  >
    <CarsMonthlyCost
      :key="car.key"
      :car="car"
      :preference="costs"
      adjustable
      @use="emit('use-costs', $event)"
    />
    <CarsSafety :safety="car.safety" />
    <CarsConsumption :fuel="car.fuel" :economy="car.fuelEconomy" :costs="ficha?.insight?.costs" />
    <CarsDimensions
      :dimensions="ficha?.car.dimensions"
      :body="car.body?.type"
      :size="ficha?.car.size"
    />
    <CarsModelFacts :facts="ficha?.car.modelFacts" />
  </DirectoryQuickView>
</template>

<script setup lang="ts">
import type { QuickViewFact, QuickViewNotice } from '~/utils/directoryQuickView'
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
} from '~/utils/cars'
import type { CarCostPreference } from '~/utils/carOwnership'
import { formatCarSize } from '~/utils/carSize'
import type { PublicCarListing } from '~/utils/carsPublic'
import { CAR_RISK_GUIDE } from '~/utils/carsRisk'
import { slugifyText } from '~/utils/longform'

/**
 * La vista rápida de un aviso del directorio de autos (components/directory/QuickView.vue).
 * Todo lo que muestra ya vino con la lista, así que se pinta al instante; lo que se pide aparte
 * sólo lo sirve la ficha (`/api/cars/ficha/<key>`): la galería (hasta 6 fotos), las medidas y los
 * precios del combustible con que se calcula cuánto cuestan 100 km.
 */
const props = defineProps<{
  cars: readonly PublicCarListing[]
  /** El aviso abierto, como índice en `cars`; null cerrado. */
  index: number | null
  /** Cuántos avisos hay antes del primero de `cars` (páginas anteriores). */
  offset: number
  total: number | null
  costs?: CarCostPreference
  /** Modo repaso (docs/app/MODO_REPASO.md): los guardados y el estado del repaso, de la página. */
  isSaved: (key: string) => boolean
  savedCount: number
  lastAction: 'hide' | 'save' | null
  ended: boolean
}>()
const emit = defineEmits<{
  'update:index': [value: number | null]
  'use-costs': [preference: CarCostPreference]
  save: [advance: boolean]
  hide: []
  undo: []
  'show-saved': []
}>()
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

/** Fichas ya pedidas, por aviso: volver a uno no vuelve a pedirla. Null = la ficha no contestó. */
const fichas = reactive(new Map<string, CarDetailResponse | null>())
const loading = ref(false)
let controller: AbortController | null = null

async function loadFicha(listing: PublicCarListing) {
  // Pasar rápido de aviso cancela el pedido del anterior, que ya no se va a ver.
  controller?.abort()
  if (fichas.has(listing.key)) {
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
  () => (props.index === null ? null : props.cars[props.index]),
  next => {
    if (next) void loadFicha(next)
  },
  { immediate: true }
)
onBeforeUnmount(() => controller?.abort())

const ficha = computed(() => (car.value ? (fichas.get(car.value.key) ?? null) : null))
const downloadName = computed(() =>
  car.value ? slugifyText(`${car.value.brand} ${car.value.model} ${car.value.year}`) : ''
)

const pictures = computed(() => {
  const listing = car.value
  if (!listing) return []
  const gallery = ficha.value?.car.pictures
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
  const rows: Array<[string, string | null | undefined]> = [
    ['Año', String(listing.year)],
    ['Kilómetros', formatCarKm(listing.km)],
    ['Caja', listing.transmission && CAR_TRANSMISSION_LABELS[listing.transmission]],
    ['Combustible', listing.fuel && CAR_FUEL_LABELS[listing.fuel]],
    ['Carrocería', formatCarBody(listing.body)],
    ['Tamaño', formatCarSize(listing.size)],
    ['Versión', [listing.trim, listing.engine].filter(Boolean).join(' · ') || null],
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
