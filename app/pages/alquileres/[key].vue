<!--
THESIS: Make a rental decision with the published costs, competing adverts and unanswered questions together.
OWN-WORLD: Extend the directory's navy/paper surfaces, Open Sans, blue actions and explicit data provenance.
STORY: See the photos, price and key facts first; then description, location, adverts and the enquiry.
FIRST VIEWPORT: Title with the key-facts strip, the cover photo with its counter, and a sticky price card with the contact action; mobile keeps a persistent price + contact bar.
FORM: A portal-style property page (Mercado Libre / InfoCasas grammar) with the site's provenance demoted to footnotes, never removed.
-->
<script setup lang="ts">
import { useRentalFamilyCrumbs } from '~/composables/useRentalFamilyCrumbs'
import type { RentalCrumb } from '~/utils/rentalFamily'
import RentalPhotoFacts from '~/components/rentals/RentalPhotoFacts.vue'
import RentalReactionVideos from '~/components/rentals/RentalReactionVideos.vue'
import BudgetPlanner from '~/components/rentals/BudgetPlanner.vue'
import PropertyGallery from '~/components/rentals/PropertyGallery.vue'
import { rentalAdvertFacts, rentalAdvertTerms } from '~/utils/advertFacts'
import { facebookItemIdFromUrl } from '~/utils/facebookItem'
import { closedLinkWorks } from '~/utils/closedScope'
import { listingSections } from '~/utils/listingSections'
import { rentalPageMessages } from '~/utils/rentalPageMessages'
import type { RentalPageResponse } from '~/utils/rentalPage'
import { rentalPageSchema } from '~/utils/rentalPageSeo'
import {
  rentalDisplayBarrio,
  rentalDisplayPlace,
  rentalDisplayTitle,
  rentalDisplayZone,
  rentalPlaceTitleCase,
} from '~/utils/rentalDisplayPlace'
import {
  rentalPageCrumb,
  rentalPageDescription,
  rentalPageTitle,
  rentalSnippetAddress,
  type RentalSnippetInput,
} from '~/utils/rentalPageSnippet'
import {
  RENTAL_GUARANTEE_PUBLISHED,
  RENTAL_SOURCE_LABEL,
  rentalAdvertiserLine,
  rentalValidKey,
  totalMonthlyUyu,
  type RentalOffer,
} from '~/utils/rentals'
import { portalPriceGap, rentalListedFor } from '~/utils/rentalPortals'
import {
  rentalFichaCacheControl,
  rentalGoneDirectoryLink,
  rentalGoneFromError,
} from '~/utils/rentalGone'
import { RENTAL_SEEN_ICON, rentalSeenLabel } from '~/utils/rentalSeenLabel'
import { rentalShareText } from '~/utils/rentalShareText'
import { RENTAL_SCAM_LINES, rentalScamWarning } from '~/utils/rentalVisitSafety'
import {
  emptyRentalSaved,
  readRentalSaved,
  writeRentalSaved,
  toggleRentalFavorite,
  rentalSavedSafeUrl,
  RENTAL_SAVED_STORAGE_ID,
  RENTAL_SAVED_FAVORITE_LIMIT,
} from '~/utils/rentalSaved'
import {
  rentalAmountUyu,
  rentalDate,
  rentalHasLocation,
  rentalMoney,
  rentalPhotos,
  rentalPropertyPath,
  rentalReturnPath,
  rentalStreet,
  rentalTight,
  RENTAL_RETURN_STORAGE,
} from '~/utils/rentalPresentation'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Sólo en español, como el blog y las sucursales: el aviso es en español, la ficha ya era
// `noindex` en /en y /pt, y cada espejo gastaba uno de los dos permisos de SSR de propiedades por
// nada. Borrar la ruta (y no redirigirla) es lo único inmune al bucle de `alwaysRedirect: true`:
// i18n no puede mandar a /en/alquileres/x si esa ruta no existe, el selector de idioma deja de
// ofrecerla y el layout deja de emitir sus hreflang solo. Los espejos del CATÁLOGO siguen.
defineI18nRoute({ locales: ['es'] })
const { t, locale } = useI18n({ useScope: 'local', messages: rentalPageMessages })
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const propertyKey = computed(() => String(route.params.key || ''))
const availability = useRentalAvailability()
const { data, pending, error, refresh } = await useAsyncData<RentalPageResponse>(
  () => `rental-page:${propertyKey.value}`,
  () => {
    // Una key que no puede ser una vivienda (`null`, mayúsculas, vacía) es 404 acá mismo, sin
    // pedido a la API ni a Mongo, y la página sigue rindiendo SU 404 (título traducido, noindex),
    // igual que /venta-viviendas-uruguay: en producción /alquileres/null corría el pipeline entero.
    if (!rentalValidKey(propertyKey.value))
      throw createError({ statusCode: 404, statusMessage: 'Rental property is not available' })
    return $fetch<RentalPageResponse>(
      `/api/rentals/ficha/${encodeURIComponent(propertyKey.value)}`,
      { query: availability.withRevision({}) }
    )
  }
)
availability.watchChanges(() => refresh())
const property = computed(() => data.value?.property ?? null)
/** Qué pasó con una vivienda que ya no se ofrece: la ficha de siempre, sin contactos ni avisos. */
const closed = computed(() => property.value?.closed ?? null)
/** El aviso del portal se puede abrir. */
const linkWorks = computed(() => !closed.value || closedLinkWorks(closed.value))
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
// Lo que la ficha caída ofrece en vez del callejón (utils/rentalGone.ts); null en un 503.
const gone = computed(() => (failureCode.value === 404 ? rentalGoneFromError(error.value) : null))
if (import.meta.server) {
  const event = useRequestEvent()
  if (event) {
    // Una ficha caída es la misma para todos durante cinco minutos: sin esto cada una de esas vistas
    // (12,8 % de las de Uruguay) se renderizaba en el origen. Sin alternativas, treinta segundos; un
    // 503 nunca se guarda (utils/rentalGone.ts `rentalFichaCacheControl`).
    useResponseHeader('cache-control').value = rentalFichaCacheControl({
      failed: !!error.value,
      status: failureCode.value,
      alternatives: !!gone.value,
    })
    if (error.value) setResponseStatus(event, failureCode.value)
  }
}
const goneBrowse = computed(() =>
  gone.value ? rentalGoneDirectoryLink(gone.value.gone, gone.value.barrioLink) : null
)
/** El portal donde la misma vivienda sigue publicada, si la API encontró una copia viva. */
const goneCopySource = computed(() => {
  const copy = gone.value?.lookalike
  const offer = copy ? (copy.matchingOffer ?? copy.offers[0]) : undefined
  return offer ? RENTAL_SOURCE_LABEL[offer.source] || '' : ''
})
const canonical = computed(
  () =>
    `https://cambio-uruguay.com${localePath(data.value?.canonicalPath || rentalPropertyPath(propertyKey.value))}`
)
const selectedId = ref('')
const offerId = (offer: RentalOffer) => `${offer.source}:${offer.listingId}`
const offers = computed(() =>
  (property.value?.offers ?? []).filter(offer => closed.value || rentalSavedSafeUrl(offer.url))
)
const defaultOffer = computed(() => property.value?.matchingOffer ?? offers.value[0])
const selectedOffer = computed(
  () => offers.value.find(offer => offerId(offer) === selectedId.value) ?? defaultOffer.value
)
// Cuánto lleva publicado cada aviso. La cosecha no guarda la fecha de Marketplace: llega con la ficha
// de Facebook, el mismo pedido (y el mismo caché) que usa la galería para sus fotos.
const facebook = useFacebookItems(
  () => offers.value.map(offer => offer.url),
  () => true
)
const publishedOf = (offer: RentalOffer): string | null =>
  offer.publishedAt ?? facebook(facebookItemIdFromUrl(offer.url) ?? '')?.publishedAt ?? null
const usdUyu = computed(() => data.value?.usdUyu ?? 0)
const source = (offer: RentalOffer) => RENTAL_SOURCE_LABEL[offer.source]
const sourceName = (key: RentalOffer['source']) => RENTAL_SOURCE_LABEL[key]
// La brecha se calcula sobre los avisos QUE SE MUESTRAN (`offers`, ya filtrados por enlace usable):
// anunciar un precio más barato en un aviso que la ficha no enlaza sería una promesa sin puerta.
const priceGap = computed(() =>
  property.value && !closed.value
    ? portalPriceGap({ ...property.value, offers: offers.value })
    : null
)
// Mismo instante para servidor y cliente: ver el comentario en /alquileres-uruguay.
const renderedAt = useState('rental-rendered-at', () => Date.now())
const listedFor = computed(() =>
  property.value && !closed.value
    ? rentalListedFor({ ...property.value, offers: offers.value }, new Date(renderedAt.value))
    : null
)
// La frescura del aviso elegido, debajo de su precio (utils/rentalSeenLabel.ts).
const seen = computed(() =>
  selectedOffer.value && !closed.value
    ? rentalSeenLabel(selectedOffer.value.lastSeen, renderedAt.value)
    : null
)
const money = (value: number, currency: RentalOffer['currency'] = 'UYU') =>
  rentalMoney(value, currency, locale.value)
const date = (value: string | null | undefined) =>
  rentalDate(value, locale.value) || t('notPublished')
const title = computed(() => property.value?.title || t('unavailableTitle'))
// What the reader sees: a title the portal wrote in capitals gets the card's casing (the H1 of a
// ficha shouted «APARTAMENTO 2 DORMITORIOS MALVIN»); the page title and JSON-LD keep the source's.
const displayTitle = computed(() => rentalDisplayTitle(title.value))
const uncertainData = computed(() =>
  data.value?.seo.reasons.some(
    reason =>
      reason.startsWith('conflicting_') ||
      reason === 'ambiguous_identity' ||
      reason === 'temporary_rental'
  )
)
// El lugar como se NOMBRA ("Pocitos, Montevideo", nunca "POCITOS" ni "60 m2 60 m2"); los filtros,
// la zona oficial y el enlace al barrio siguen leyendo `property.neighborhood` tal cual.
const zone = computed(() =>
  property.value
    ? rentalDisplayZone(property.value, { barrioLink: data.value?.barrioLink ?? null })
    : ''
)
const street = computed(() => (property.value ? rentalStreet(property.value) : ''))
// La API decide (sólo barrios con página indexable) y manda la ruta o null: la ficha no carga la lista.
const barrioLink = computed(() => data.value?.barrioLink ?? null)
const types: Record<string, string> = {
  apartamento: 'apartment',
  casa: 'house',
  habitacion: 'room',
  local: 'commercial',
  oficina: 'office',
  garaje: 'garage',
  terreno: 'land',
  otro: 'other',
}
const typeLabel = computed(() => t(types[property.value?.propertyType || 'otro'] || 'other'))
const total = computed(() =>
  selectedOffer.value ? totalMonthlyUyu(selectedOffer.value, usdUyu.value) : null
)
const rateMissing = computed(
  () =>
    !(usdUyu.value > 0) &&
    (selectedOffer.value?.currency === 'USD' ||
      selectedOffer.value?.commonExpensesCurrency === 'USD')
)
const expenses = (offer: RentalOffer) =>
  offer.commonExpenses === 0
    ? t('noExpenses')
    : offer.commonExpenses !== null && offer.commonExpensesCurrency
      ? money(offer.commonExpenses, offer.commonExpensesCurrency)
      : t('notPublished')
const guarantees = computed(() =>
  (selectedOffer.value?.guarantees ?? [])
    .filter(value => RENTAL_GUARANTEE_PUBLISHED.includes(value))
    .map(value => t(value))
)
// "Inmobiliaria · Grupo Avanza", "Anunciante sin identificar": the same line as the cards and the
// map. The name is already empty for a personal profile (`publicSellerName`, server side).
const seller = (offer: RentalOffer) => rentalAdvertiserLine(offer, t)
const parkingSpaces = computed(
  () => selectedOffer.value?.parkingSpaces ?? property.value?.parkingSpaces ?? 0
)
// The strip under the title: the four numbers a portal visitor scans before anything else.
const keyFacts = computed(() => {
  const entry = property.value
  if (!entry) return []
  const facts: { icon: string; text: string }[] = []
  if (entry.bedrooms === 0) facts.push({ icon: 'mdi-bed-outline', text: t('studio') })
  else if (entry.bedrooms !== null)
    facts.push({
      icon: 'mdi-bed-outline',
      text: t('bedroomCount', { n: entry.bedrooms }, entry.bedrooms),
    })
  if (entry.bathrooms !== null)
    facts.push({
      icon: 'mdi-shower',
      text: t('bathroomCount', { n: entry.bathrooms }, entry.bathrooms),
    })
  if (entry.area) facts.push({ icon: 'mdi-ruler-square', text: `${entry.area} m²` })
  if (parkingSpaces.value > 0)
    facts.push({
      icon: 'mdi-car-outline',
      text: t('parkingCount', { n: parkingSpaces.value }, parkingSpaces.value),
    })
  return facts
})
interface Fact {
  key: string
  label: string
  value: string
  empty?: boolean
}
/** Half a column holds a label and a short value; past that the pair stacks instead of wrapping. */
const stacked = (fact: Fact) => fact.value.length > 20
// Property-level facts. A detail surface is shown only when it says something the headline
// surface does not: the same 20 m² repeated as built, total and land is noise, not data.
const propertyFacts = computed<Fact[]>(() => {
  const entry = property.value
  if (!entry) return []
  const details = selectedOffer.value?.details
  const surface = (key: string, value: number | null | undefined): Fact[] =>
    value && value !== entry.area ? [{ key, label: t(key), value: `${value} m²` }] : []
  return [
    { key: 'type', label: t('type'), value: typeLabel.value },
    {
      key: 'bedrooms',
      label: t('bedrooms'),
      value:
        entry.bedrooms === 0
          ? t('studio')
          : entry.bedrooms === null
            ? t('notPublished')
            : String(entry.bedrooms),
      empty: entry.bedrooms === null,
    },
    {
      key: 'bathrooms',
      label: t('bathrooms'),
      value: entry.bathrooms === null ? t('notPublished') : String(entry.bathrooms),
      empty: entry.bathrooms === null,
    },
    {
      key: 'area',
      label: t('mapArea'),
      value: entry.area ? `${entry.area} m²` : t('notPublished'),
      empty: !entry.area,
    },
    ...surface('builtArea', details?.builtArea),
    ...surface('totalArea', details?.totalArea),
    ...surface('landArea', details?.landArea),
    ...surface('terraceArea', details?.terraceArea),
  ]
})
// Conditions belong to ONE advert, never to the merged property.
const conditionFacts = computed<Fact[]>(() => {
  const offer = selectedOffer.value
  if (!offer) return []
  const parking = offer.parkingSpaces ?? 0
  return [
    // Mascotas y garantías: ningún portal publica el "no", así que lo que el aviso no dice se dice
    // como lo que es — una pregunta para el anunciante, no un "no informado".
    {
      key: 'pets',
      label: t('petsCondition'),
      value: t(offer.petsAllowed ? 'accepted' : 'notStatedAsk'),
      empty: !offer.petsAllowed,
    },
    {
      key: 'furnished',
      label: t('furnishedCondition'),
      value: t(
        offer.furnished === true
          ? 'declared'
          : offer.furnished === false
            ? 'unfurnishedDeclared'
            : 'notPublished'
      ),
      empty: typeof offer.furnished !== 'boolean',
    },
    {
      key: 'term',
      label: t('termCondition'),
      value: t(
        offer.terms?.includes('invernal')
          ? offer.terms.includes('anual')
            ? 'termBoth'
            : 'termWinter'
          : offer.terms?.includes('anual')
            ? 'termAnnual'
            : 'notPublished'
      ),
      empty: !offer.terms?.length,
    },
    {
      key: 'garage',
      label: t('garageCondition'),
      value: parking > 0 ? String(parking) : t('notPublished'),
      empty: !(parking > 0),
    },
    {
      key: 'guarantee',
      label: t('guaranteeCondition'),
      value: guarantees.value.length ? guarantees.value.join(' · ') : t('notStatedAsk'),
      empty: !guarantees.value.length,
    },
  ]
})
const photos = computed(() => (property.value ? rentalPhotos(property.value) : []))
const saved = ref(emptyRentalSaved())
const favorite = computed(() => saved.value.favorites.some(item => item.key === propertyKey.value))
const returnPath = ref('')
/** La entrada anterior del historial es la búsqueda de alquileres (ver el botón «Volver»). */
const historyBack = ref(false)
const notice = ref('')
const snackbar = ref(false)
const checked = ref<string[]>([])
const showMap = ref(false)
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const mapped = computed(() => property.value && rentalHasLocation(property.value))
// The map is the portal norm, but Leaflet is not free: it mounts by itself only once the
// location section is about to scroll into view, and the toggle still lets the visitor hide it.
const locationSection = ref<HTMLElement | null>(null)
let mapObserver: IntersectionObserver | null = null
watch(
  locationSection,
  element => {
    mapObserver?.disconnect()
    mapObserver = null
    if (!element || !mapped.value || typeof IntersectionObserver === 'undefined') return
    mapObserver = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return
        showMap.value = true
        mapObserver?.disconnect()
        mapObserver = null
      },
      { rootMargin: '200px 0px' }
    )
    mapObserver.observe(element)
  },
  { flush: 'post' }
)
const branches = computed(() =>
  property.value && mapped.value
    ? [
        {
          origin: 'rental',
          id: property.value.key,
          name: title.value,
          dept: property.value.department,
          locality: property.value.neighborhood,
          address: street.value,
          phone: '',
          hours: '',
          lat: property.value.latitude!,
          lng: property.value.longitude!,
          mapUrl: '',
          source: selectedOffer.value ? source(selectedOffer.value) : '',
        },
      ]
    : []
)
// La invitación del final (experimento A/B `seguimiento`): alquileres nuevos en el mismo barrio.
declareFollowUpAlert(() =>
  property.value?.department && !closed.value
    ? {
        kind: 'rental-search',
        filters: {
          department: property.value.department,
          neighborhood: property.value.neighborhood || undefined,
        },
        hasHost: false,
      }
    : null
)
const nearbyLink = computed(() => ({
  path: localePath('/alquileres-uruguay'),
  query: {
    department: property.value?.department || undefined,
    neighborhood: property.value?.neighborhood || undefined,
    type: property.value?.propertyType || undefined,
  },
}))
const questions = computed(() => [
  'questionAvailability',
  'questionAddress',
  'questionExpenses',
  'questionGuarantee',
  'questionPets',
  'questionContract',
  'questionEntry',
  'questionVisit',
])
// Redes sociales y dueño directo: las tres líneas contra la estafa de la seña.
const scamWarning = computed(() => rentalScamWarning(selectedOffer.value))
const market = computed(() => data.value?.market)
const showMarket = computed(() => !closed.value && market.value?.status !== 'not_comparable')
const difference = computed(() => {
  if (!selectedOffer.value || !market.value?.medianRentUyu) return null
  const rent = rentalAmountUyu(
    selectedOffer.value.price,
    selectedOffer.value.currency,
    usdUyu.value
  )
  return rent === null ? null : Math.round((rent / market.value.medianRentUyu - 1) * 100)
})
// El índice de la ficha (components/listing/SectionNav.vue): cada sección con su respuesta en una línea.
const insightReady = ref(false)
const marketNote = computed(() => {
  if (difference.value === null) return null
  return Math.abs(difference.value) < 1
    ? t('atMedian')
    : t('marketDifference', {
        n: Math.abs(difference.value),
        direction: t(difference.value > 0 ? 'above' : 'below'),
      })
})
const sections = computed(() =>
  listingSections([
    {
      href: '#rental-facts-title',
      label: t('factsShort'),
      icon: 'mdi-format-list-checks',
      note: keyFacts.value.map(fact => fact.text).join(' · ') || null,
    },
    selectedOffer.value?.priceHistory && {
      href: '#rental-price-history-title',
      label: t('historyShort'),
      icon: 'mdi-chart-line',
      note: t('priceHistoryTitle'),
    },
    {
      href: '#rental-description-title',
      label: t('descriptionShort'),
      icon: 'mdi-text-box-outline',
      note: t('descriptionNote'),
    },
    {
      href: '#rental-location-title',
      label: t('locationShort'),
      icon: 'mdi-map-marker-outline',
      note: [street.value, zone.value].filter(Boolean).join(' · ') || null,
    },
    showMarket.value && {
      href: '#rental-market-title',
      label: t('marketShort'),
      icon: 'mdi-tag-outline',
      note: marketNote.value,
    },
    {
      href: '#rental-offers-title',
      label: t('offersShort'),
      icon: 'mdi-bullhorn-outline',
      note: [...new Set(offers.value.map(source))].join(', ') || null,
    },
    !closed.value && {
      href: '#rental-visit-title',
      label: t('visitShort'),
      icon: 'mdi-clipboard-check-outline',
      note: t('visitTitle'),
    },
    insightReady.value && {
      href: '#property-insight-title',
      label: t('compareShort'),
      icon: 'mdi-scale-balance',
      note: t('compareNote'),
    },
    data.value?.similar.length && {
      href: '#rental-similar-title',
      label: t('similarShort'),
      icon: 'mdi-home-search-outline',
      note: t('similarTitle'),
    },
  ])
)
// Lo que el snippet de búsqueda dice de esta vivienda: título, descripción y la miga final
// (utils/rentalPageSnippet.ts). Con el aviso que la ficha muestra por defecto, ya repreciado.
const snippet = computed<RentalSnippetInput | null>(() =>
  property.value && defaultOffer.value
    ? {
        propertyType: property.value.propertyType,
        bedrooms: property.value.bedrooms,
        bathrooms: property.value.bathrooms,
        area: property.value.area,
        uncertain: Boolean(uncertainData.value),
        street: street.value,
        place: rentalDisplayPlace(property.value, { barrioLink: barrioLink.value }),
        department: property.value.department,
        offer: defaultOffer.value,
        usdUyu: usdUyu.value,
      }
    : null
)
// Con página de barrio indexable, la miga la enlaza: Todo Uruguay › Buscar alquileres › Pocitos
// › la vivienda. Esa página es sólo en español, como la ficha: su ruta va tal cual, sin localePath.
// El nombre, con las mayúsculas de la línea del lugar ("Punta del Este", no "Punta Del Este").
const barrioCrumb = computed(() =>
  barrioLink.value
    ? { name: rentalPlaceTitleCase(barrioLink.value.label), path: barrioLink.value.path }
    : null
)
const crumbTrail = computed<RentalCrumb[]>(() =>
  barrioCrumb.value
    ? [
        { title: barrioCrumb.value.name, to: barrioCrumb.value.path },
        {
          title: snippet.value ? rentalPageCrumb(snippet.value, locale.value) : displayTitle.value,
        },
      ]
    : [{ title: zone.value || t('overview') }]
)
const breadcrumbs = useRentalFamilyCrumbs(crumbTrail)
function notify(message: string) {
  notice.value = message
  snackbar.value = true
}
function save() {
  if (!property.value) return
  if (!favorite.value && saved.value.favorites.length >= RENTAL_SAVED_FAVORITE_LIMIT)
    return notify(t('favoriteLimit'))
  saved.value = toggleRentalFavorite(saved.value, property.value, usdUyu.value)
  if (!writeRentalSaved(saved.value)) notify(t('storageError'))
}
async function copy(value: string, success: string) {
  try {
    await navigator.clipboard.writeText(value)
    notify(success)
  } catch {
    notify(t('copyFailed'))
  }
}
function copyInquiry() {
  if (!selectedOffer.value) return
  const remaining = questions.value.filter(
    key => key !== 'questionVisit' && !checked.value.includes(key)
  )
  void copy(
    [
      t('inquiryStart', { title: title.value, url: selectedOffer.value.url }),
      ...remaining.map(key => t(key)),
      t('inquiryEnd'),
    ].join('\n\n'),
    t('copied')
  )
}
async function share() {
  if (navigator.share) {
    try {
      // En WhatsApp el título se pierde: el texto lleva lo que cuesta por mes.
      await navigator.share({
        title: pageTitle.value,
        text: selectedOffer.value
          ? rentalShareText(selectedOffer.value, usdUyu.value, locale.value, t)
          : undefined,
        url: canonical.value,
      })
      return
    } catch (failure) {
      if ((failure as Error).name === 'AbortError') return
    }
  }
  await copy(canonical.value, t('shareDone'))
}
function onStorage(event: StorageEvent) {
  if (event.key === RENTAL_SAVED_STORAGE_ID || event.key === null) saved.value = readRentalSaved()
}
onMounted(() => {
  saved.value = readRentalSaved()
  try {
    returnPath.value = rentalReturnPath(window.sessionStorage.getItem(RENTAL_RETURN_STORAGE)) || ''
  } catch {
    /* The directory link remains available. */
  }
  // vue-router guarda en `history.state.back` la ruta de la entrada anterior de ESTA pestaña.
  const back = (window.history.state as { back?: unknown } | null)?.back
  historyBack.value = typeof back === 'string' && rentalReturnPath(back) !== null
  window.addEventListener('storage', onStorage)
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', onStorage)
  mapObserver?.disconnect()
})
watch(propertyKey, () => {
  selectedId.value = ''
  checked.value = []
  showMap.value = false
})
const pageTitle = computed(() =>
  // Título de 60 caracteres con calle y número cuando el aviso los publica, y una descripción con
  // alquiler + gastos comunes = total. El H1 sigue siendo el título del portal.
  snippet.value ? rentalPageTitle(snippet.value, locale.value) : title.value
)
const description = computed(() =>
  snippet.value ? rentalPageDescription(snippet.value, locale.value) : t('unavailableHint')
)
// The photo a shared link previews (`pickSharePhoto`, auto-imported from utils/photoSizes.ts): the
// first one a preview can show and that stays valid for two more days. Signed TikTok, Instagram and
// Facebook photos (403 within days; fbcdn also turns Twitterbot away) and Casasweb's 320-px ones do
// not qualify, InfoCasas sends its 1200x630 file (uploads reach 710 KB, over WhatsApp's 600 KB) and
// Mercado Libre its JPEG. With none, the generated card below is the preview.
const primaryPhoto = computed(() => pickSharePhoto(photos.value, renderedAt.value))
const primaryPhotoAlt = computed(() =>
  primaryPhoto.value
    ? t('photoDescription', { title: pageTitle.value, n: primaryPhoto.value.index + 1 })
    : pageTitle.value
)
// Keep the generated URL usable for older links and image crawlers, even when
// the published preview uses the advert's own photo.
defineOgImageComponent('Cambio', {
  title: () => pageTitle.value,
  subtitle: () => zone.value || t('title'),
  tag: 'ALQUILERES',
})
useSeoMeta({
  title: () => pageTitle.value,
  description: () => description.value,
  ogTitle: () => pageTitle.value,
  ogDescription: () => description.value,
  ogUrl: () => canonical.value,
  ogType: 'website',
  ogImage: () => primaryPhoto.value?.url,
  ogImageAlt: () => primaryPhotoAlt.value,
  twitterImage: () => primaryPhoto.value?.url,
  twitterImageAlt: () => primaryPhotoAlt.value,
  twitterTitle: () => pageTitle.value,
  twitterDescription: () => description.value,
  twitterCard: 'summary_large_image',
  // `seo.indexable` ya trae las tres razones para no indexar: calidad de la ficha, identidad
  // ambigua y, desde setiembre de 2026, falta de demanda medida (`no_search_demand`, ver
  // utils/rentalIndexHygiene.ts): una ficha con más de 8 semanas que Search Console no vio queda
  // en `noindex, follow` con su canónica intacta, y el sitemap la omite por la misma regla.
  robots: () =>
    locale.value === 'es' && data.value?.seo.indexable && !error.value
      ? ROBOTS_INDEXABLE
      : 'noindex, follow',
})
// Use explicit head tags: the installed production useSeoMeta optimizer drops
// its options argument, including tagPriority. Keep this photo override at the
// OG module's priority without removing the generated card's payload.
useHead(
  () => ({
    meta: primaryPhoto.value
      ? [
          { property: 'og:image', content: primaryPhoto.value.url },
          { name: 'twitter:image', content: primaryPhoto.value.url },
          { name: 'twitter:image:src', content: primaryPhoto.value.url },
          { property: 'og:image:type', content: null },
          { property: 'og:image:width', content: null },
          { property: 'og:image:height', content: null },
          { name: 'twitter:image:width', content: null },
          { name: 'twitter:image:height', content: null },
        ]
      : [],
  }),
  { tagPriority: 'high' }
)
useHead(() => ({
  // La ficha publica su título entero, ya con el precio: sin " | Cambio Uruguay" (17 caracteres)
  // entra en los 60 que muestra Google. Gana a la plantilla de app.vue por orden de registro. Sólo
  // cuando el título es el del snippet: la ficha que ya no está, el error de carga y la vivienda
  // sin un aviso que se pueda abrir (que muestra "no disponible" con el título del portal)
  // conservan la marca, y el título con el que GA4 los agrupa.
  titleTemplate: snippet.value && !error.value ? '%s' : undefined,
  // Mismo `id` que el del layout (`useLocaleHead({ key: 'id' })`): Unhead deduplica por id, así que
  // éste REEMPLAZA la canónica localizada en vez de sumarse — la ficha salía con dos <link canonical>.
  link: [{ id: 'i18n-can', rel: 'canonical', href: canonical.value }],
  script:
    // Lo que ya no se ofrece no se anuncia como una oferta.
    property.value && !error.value && !closed.value
      ? [
          {
            type: 'application/ld+json',
            key: 'rental-property-schema',
            innerHTML: JSON.stringify(
              rentalPageSchema({
                property: property.value,
                canonical: canonical.value,
                locale: locale.value,
                title: pageTitle.value,
                description: description.value,
                uncertain: Boolean(uncertainData.value),
                addressLocality: rentalDisplayBarrio(property.value, {
                  barrioLink: barrioLink.value,
                }),
                // Sin lo que sólo escribe un geocodificador o un portal: "Casasweb" como
                // dirección de un aviso de El País, "11300, Uruguay", un Plus Code.
                streetAddress: rentalSnippetAddress(
                  street.value,
                  rentalDisplayPlace(property.value, { barrioLink: barrioLink.value }),
                  property.value.department
                ),
                breadcrumbs: [
                  {
                    name: breadcrumbs.value[0]!.title,
                    url: `https://cambio-uruguay.com${localePath('/')}`,
                  },
                  {
                    name: breadcrumbs.value[1]!.title,
                    url: `https://cambio-uruguay.com${localePath('/alquileres-uruguay')}`,
                  },
                  ...(barrioCrumb.value
                    ? [
                        {
                          name: barrioCrumb.value.name,
                          url: `https://cambio-uruguay.com${barrioCrumb.value.path}`,
                        },
                      ]
                    : []),
                  { name: title.value, url: canonical.value },
                ],
                photoCaption: (photoTitle, n) => t('photoDescription', { title: photoTitle, n }),
                photoCredit: photoSource =>
                  t('photoCredit', { source: RENTAL_SOURCE_LABEL[photoSource] }),
              })
            ).replace(/</g, '\\u003c'),
          },
        ]
      : [],
}))
</script>

<template>
  <VContainer class="rental-page pt-1 pt-sm-4" data-testid="rental-property-page">
    <!-- `rental_breadcrumb`: the crumbs on a wide screen, the back button that replaces them on a
         phone (the crumbs hide under 600px). Same block, same area. -->
    <div class="rental-page__topbar" data-link-area="rental_breadcrumb">
      <!-- Si la página anterior es la búsqueda, «Volver» es el «atrás» del navegador: así la lista
           vuelve con su ventana cargada y a la altura del aviso. Un enlace nuevo la arrancaba en el
           primer resultado (queja del dueño, 3/12/2026). -->
      <VBtn
        v-if="historyBack"
        :href="returnPath || localePath('/alquileres-uruguay')"
        variant="text"
        prepend-icon="mdi-arrow-left"
        class="rental-page__back cu-btn-flush"
        @click.prevent="router.back()"
        >{{ t('back') }}</VBtn
      >
      <VBtn
        v-else
        :to="returnPath || localePath('/alquileres-uruguay')"
        variant="text"
        prepend-icon="mdi-arrow-left"
        class="rental-page__back cu-btn-flush"
        :class="{ 'is-generic': !returnPath }"
        >{{ returnPath ? t('back') : t('search') }}</VBtn
      >
      <VBreadcrumbs :items="breadcrumbs" density="compact" class="rental-page__crumbs px-0 py-0" />
    </div>
    <VSkeletonLoader v-if="pending" type="heading, image, paragraph" />
    <!-- La ficha caída: sigue siendo 404 y "noindex, follow", pero ya no es un callejón. Se hidrata
         como el resto: es contenido donde los anuncios automáticos pueden entrar. -->
    <section
      v-else-if="error || !property || !selectedOffer"
      class="rental-page__unavailable"
      :data-link-area="failureCode === 404 ? 'rental_gone' : undefined"
      data-testid="rental-page-unavailable"
    >
      <div class="rental-page__unavailable-text">
        <h1 class="cu-section-title">
          {{ t(failureCode === 404 ? 'unavailableTitle' : 'unavailableError') }}
        </h1>
        <p v-if="gone?.gone.lastSeen" class="rental-page__gone-seen">
          {{ t('goneLastSeen', { date: date(gone.gone.lastSeen) }) }}
        </p>
      </div>
      <!-- Lo más útil primero: la misma vivienda, si sigue publicada en otro portal. Va antes de los
           botones, que en un teléfono ocupan dos o tres renglones y la bajarían de la pantalla. -->
      <div
        v-if="gone?.lookalike && goneCopySource"
        class="rental-page__gone-copy"
        data-testid="rental-gone-copy"
      >
        <p class="rental-page__gone-copy-title">
          <VIcon icon="mdi-swap-horizontal" size="20" aria-hidden="true" />{{
            t('goneSameUnit', { source: goneCopySource })
          }}
        </p>
        <RentalsSimilarCards :items="[gone.lookalike]" />
      </div>
      <div class="rental-page__unavailable-text">
        <p>{{ t(failureCode === 404 ? 'unavailableHint' : 'unavailableRetry') }}</p>
        <VBtn v-if="failureCode !== 404" color="primary" @click="refresh()">{{ t('retry') }}</VBtn>
        <div v-else class="rental-page__gone-links cu-actions">
          <VBtn v-if="goneBrowse" color="primary" :to="goneBrowse.path">{{
            t('goneBrowse', { name: goneBrowse.label })
          }}</VBtn>
          <VBtn
            v-if="gone?.barrioLink"
            variant="tonal"
            prepend-icon="mdi-chart-box-outline"
            :to="gone.barrioLink.path"
            >{{ t('barrioPrices', { name: gone.barrioLink.label }) }}</VBtn
          >
          <VBtn
            :color="goneBrowse ? undefined : 'primary'"
            :variant="goneBrowse ? 'text' : 'elevated'"
            :to="localePath('/alquileres-uruguay')"
            >{{ t('search') }}</VBtn
          >
        </div>
      </div>
      <template v-if="gone?.similar.length">
        <h2 class="cu-block-title rental-page__gone-title">{{ t('goneSimilarTitle') }}</h2>
        <p class="rental-page__note">{{ t('similarHint') }}</p>
        <RentalsSimilarCards :items="gone.similar" />
      </template>
    </section>
    <div v-else class="rental-page__layout">
      <article class="rental-page__main">
        <ClosedNotice
          v-if="closed"
          :closed="closed"
          rubro="alquileres"
          page="alquileres"
          class="mb-4"
        />
        <header class="rental-page__heading">
          <div class="rental-page__heading-row">
            <!-- cu-keep-together: an Auto Ads unit placed between the kicker and the title goes after
                 the address instead (critical.css); the ad keeps its slot. -->
            <div class="rental-page__heading-text cu-keep-together">
              <p class="rental-page__zone">{{ typeLabel }} · {{ zone }}</p>
              <h1 class="cu-section-title">{{ displayTitle }}</h1>
              <p v-if="street" class="rental-page__street">
                <VIcon icon="mdi-map-marker-outline" size="18" aria-hidden="true" />{{ street }}
              </p>
            </div>
            <div class="rental-page__tools">
              <VBtn
                v-if="!closed"
                :icon="favorite ? 'mdi-heart' : 'mdi-heart-outline'"
                variant="text"
                :aria-pressed="favorite"
                :aria-label="t(favorite ? 'unfavorite' : 'favorite')"
                :title="t(favorite ? 'unfavorite' : 'favorite')"
                class="rental-page__icon-tool"
                data-cta="rental-favorite-head"
                @click="save"
              />
              <VBtn
                icon="mdi-share-variant-outline"
                variant="text"
                :aria-label="t('share')"
                :title="t('share')"
                class="rental-page__icon-tool"
                data-cta="rental-share"
                @click="share"
              />
            </div>
          </div>
          <ul v-if="keyFacts.length" class="rental-page__keyfacts" :aria-label="t('keyFacts')">
            <li v-for="fact in keyFacts" :key="fact.icon">
              <VIcon :icon="fact.icon" size="20" aria-hidden="true" />{{ fact.text }}
            </li>
          </ul>
          <VAlert v-if="uncertainData" type="warning" variant="tonal" class="mt-4">{{
            t('uncertainData')
          }}</VAlert>
          <ListingPresentationButton
            v-if="!closed"
            :source="{ kind: 'rental', property, offer: selectedOffer, market }"
            class="mt-4"
            data-cta="rental-presentation"
          />
        </header>
        <PropertyGallery :property="property" class="rental-page__gallery" />
        <ListingSectionNav :items="sections" :top-label="t('topShort')" class="rental-page__nav" />
        <section class="rental-page__section" aria-labelledby="rental-facts-title">
          <h2 id="rental-facts-title" class="cu-block-title">{{ t('features') }}</h2>
          <p v-if="uncertainData" class="rental-page__note">
            <strong>{{ t('factsToConfirm') }}</strong>
          </p>
          <dl class="rental-page__facts">
            <div
              v-for="fact in propertyFacts"
              :key="fact.key"
              :class="{ 'is-stacked': stacked(fact) }"
            >
              <dt>{{ fact.label }}</dt>
              <dd :class="{ 'is-empty': fact.empty }">{{ fact.value }}</dd>
            </div>
          </dl>
          <div class="rental-page__subhead">
            <h3>{{ t('conditions') }}</h3>
            <span>{{ t('selectedSource', { source: source(selectedOffer) }) }}</span>
          </div>
          <dl class="rental-page__facts">
            <div
              v-for="fact in conditionFacts"
              :key="fact.key"
              :class="{ 'is-stacked': stacked(fact) }"
            >
              <dt>{{ fact.label }}</dt>
              <dd :class="{ 'is-empty': fact.empty }">{{ fact.value }}</dd>
            </div>
          </dl>
          <p class="mt-3 mb-0">
            <NuxtLink :to="localePath('/mejores-garantias-de-alquiler-uruguay')" class="cu-link">
              {{ t('guaranteeCompare') }}
            </NuxtLink>
          </p>
          <p v-if="selectedOffer.details?.guaranteeText" class="rental-page__quote">
            <strong>{{ t('guaranteeText') }}:</strong> {{ selectedOffer.details.guaranteeText }}
          </p>
          <template v-if="selectedOffer.details?.amenities?.length">
            <div class="rental-page__subhead">
              <h3>{{ t('amenitiesTitle') }}</h3>
            </div>
            <ul class="rental-page__amenities">
              <li v-for="amenity in selectedOffer.details.amenities" :key="amenity">
                <VIcon icon="mdi-check" size="16" aria-hidden="true" />{{ amenity }}
              </li>
            </ul>
          </template>
          <p class="rental-page__note">{{ t('sourceFacts') }}</p>
          <DirectoryAdvertFacts
            :facts="rentalAdvertFacts([selectedOffer.advert])"
            :terms="rentalAdvertTerms([selectedOffer.advert])"
            :closed="!!closed"
            class="mt-4"
          />
          <!-- Lo que las FOTOS del aviso elegido muestran y el aviso no dice, rotulado como visto por
               una IA (utils/photoFactsPublic.ts). Lo pide el navegador: no cambia el HTML de la ficha. -->
          <RentalPhotoFacts
            v-if="linkWorks"
            :property-key="propertyKey"
            :listing-id="selectedOffer.listingId"
          />
        </section>
        <!-- Los videos de canales que comentan alquileres donde apareció este aviso, confirmado
             comparando cuadros del video con sus fotos (docs/app/RENTAL_REACTIONS.md). Lo pide el
             navegador: no cambia el HTML de la ficha. -->
        <RentalReactionVideos v-if="linkWorks" :property-key="propertyKey" />
        <!-- La variación del AVISO elegido, no de la vivienda: la misma vivienda publicada en tres
             portales tiene tres precios pedidos, y promediarlos sería un número que nadie publicó. -->
        <section
          v-if="selectedOffer.priceHistory"
          class="rental-page__section"
          data-testid="rental-price-history"
          aria-labelledby="rental-price-history-title"
        >
          <h2 id="rental-price-history-title" class="cu-block-title">
            {{ t('priceHistoryTitle') }}
          </h2>
          <PriceHistoryBlock
            id="rental-price-history"
            :series="selectedOffer.priceHistory"
            bare
            labelled-by="rental-price-history-title"
          />
        </section>
        <PropertyPanelListingTime
          v-if="!closed"
          operation="alquiler"
          :property-key="property.key"
          class="rental-page__section"
        />
        <DirectoryInterest
          v-if="!closed"
          directory="alquileres"
          :item="property.key"
          :links="property.offers.map(item => item.url)"
          class="rental-page__section"
        />
        <section class="rental-page__section" aria-labelledby="rental-description-title">
          <h2 id="rental-description-title" class="cu-block-title">{{ t('descriptionShort') }}</h2>
          <PropertyDescription
            v-if="selectedOffer.details?.description"
            :text="selectedOffer.details.description"
            class="rental-page__description"
            data-testid="rental-source-description"
          />
          <p v-else>{{ t('descriptionEmpty') }}</p>
          <p v-if="selectedOffer.details?.description" class="rental-page__note">
            {{ t('descriptionSource', { source: source(selectedOffer) }) }}
          </p>
        </section>
        <!-- La unidad intermedia de la ficha, en el primer corte después de lo que la persona vino
             a ver (las características y la descripción). La ficha es densidad normal: con el
             cierre del layout son dos, el tope de maxAdSlots. Ver
             docs/seo/adsense-growth-loop.md, decimotercera iteración. -->
        <AdSlot placement="in-article" />
        <section
          ref="locationSection"
          class="rental-page__section"
          aria-labelledby="rental-location-title"
        >
          <h2 id="rental-location-title" class="cu-block-title">{{ t('locationShort') }}</h2>
          <p class="rental-page__address">
            <VIcon icon="mdi-map-marker-outline" size="20" aria-hidden="true" />
            <span>{{ [street, zone].filter(Boolean).join(' · ') }}</span>
          </p>
          <template v-if="mapped">
            <div class="rental-page__location-actions">
              <VBtn
                variant="tonal"
                prepend-icon="mdi-map-outline"
                :aria-expanded="showMap"
                aria-controls="rental-location-map"
                data-cta="rental-map-toggle"
                @click="showMap = !showMap"
                >{{ t(showMap ? 'hideMap' : 'showMap') }}</VBtn
              >
              <VBtn
                variant="text"
                class="cu-btn-flush rental-page__explore"
                :to="nearbyLink"
                prepend-icon="mdi-home-search-outline"
                >{{ t('exploreArea') }}</VBtn
              >
            </div>
            <div v-if="showMap" id="rental-location-map" class="rental-page__map">
              <ClientOnly
                ><LocationsMap
                  :branches="branches"
                  :center="[property.latitude!, property.longitude!]"
                  :zoom="15"
                  height="320px"
                  :popups="false"
                  :marker-hit-size="44"
              /></ClientOnly>
            </div>
            <p class="rental-page__note">{{ t('mapLocationHint') }}</p>
          </template>
          <template v-else>
            <p class="rental-page__note">{{ t('noCoordinates') }}</p>
            <div class="rental-page__location-actions">
              <VBtn
                variant="text"
                class="cu-btn-flush rental-page__explore"
                :to="nearbyLink"
                prepend-icon="mdi-home-search-outline"
                >{{ t('exploreArea') }}</VBtn
              >
            </div>
          </template>
          <div
            v-if="barrioLink"
            class="rental-page__location-actions"
            data-link-area="rental_barrio"
          >
            <VBtn
              variant="text"
              class="cu-btn-flush rental-page__explore"
              :to="barrioLink.path"
              prepend-icon="mdi-chart-box-outline"
              >{{ t('barrioPrices', { name: barrioLink.label }) }}</VBtn
            >
          </div>
          <PropertyNearbyServices operation="rent" :property-key="property.key" />
          <RentalsZoneServicesPanel v-if="property.officialZone" :zone="property.officialZone" />
          <RentalsZoneBars
            class="rental-page__zone-bars"
            :place="{
              zone: property.officialZone?.zone,
              department: property.department,
              neighborhood: property.neighborhood,
            }"
          />
        </section>
        <section
          v-if="showMarket"
          class="rental-page__section"
          aria-labelledby="rental-market-title"
        >
          <h2 id="rental-market-title" class="cu-block-title">{{ t('marketShort') }}</h2>
          <template v-if="market?.status === 'available' && market.medianRentUyu !== null">
            <dl class="rental-page__market">
              <div>
                <dt>{{ t('median') }}</dt>
                <dd>{{ money(market.medianRentUyu) }}</dd>
              </div>
              <div v-if="market.p25RentUyu !== null && market.p75RentUyu !== null">
                <dt>{{ t('middleRange') }}</dt>
                <!-- Se parte en el guion, nunca entre «$» y el número. -->
                <dd>
                  {{ rentalTight(money(market.p25RentUyu)) }} –
                  {{ rentalTight(money(market.p75RentUyu)) }}
                </dd>
              </div>
            </dl>
            <p v-if="marketNote" class="rental-page__verdict">{{ marketNote }}</p>
            <p class="rental-page__note">
              {{
                t('marketIntro', { n: market.sampleSize, zone: market.scope?.neighborhood || zone })
              }}
              {{ t('marketHint') }}
            </p>
          </template>
          <p v-else class="rental-page__note">
            {{ t('smallSample', { n: market?.minimumSample || 10 }) }}
          </p>
        </section>
        <section
          id="rental-page-offers"
          class="rental-page__section"
          aria-labelledby="rental-offers-title"
        >
          <h2 id="rental-offers-title" class="cu-block-title">
            {{ t('advertsShort') }}<span v-if="offers.length > 1"> ({{ offers.length }})</span>
          </h2>
          <p v-if="offers.length > 1" class="rental-page__note">{{ t('offersHint') }}</p>
          <VAlert
            v-if="priceGap"
            type="success"
            variant="tonal"
            density="comfortable"
            class="mb-4"
            data-testid="rental-page-gap"
          >
            <p class="font-weight-medium mb-1">{{ t('gapHeading') }}</p>
            <p class="mb-1">
              {{
                t('gapLine', {
                  cheap: source(priceGap.cheapestOffer),
                  cheapPrice: money(priceGap.cheapestUyu),
                  dear: sourceName(priceGap.runnerUpSource),
                  diff: money(priceGap.diffUyu),
                  pct: Math.round(priceGap.diffPct),
                })
              }}
            </p>
            <p class="text-caption mb-0">{{ t('gapNote') }}</p>
          </VAlert>
          <RentalsAvailabilityReport
            v-if="!closed"
            :offers="offers"
            :summary="property.availability"
            :preferred="selectedOffer || undefined"
            :title="property.title"
          />
          <ul class="rental-page__offers">
            <li
              v-for="offer in offers"
              :key="offerId(offer)"
              :class="{
                'is-selected': offers.length > 1 && offerId(offer) === offerId(selectedOffer),
              }"
            >
              <div class="rental-page__offer-head">
                <div class="rental-page__offer-title">
                  <h3>{{ source(offer) }}</h3>
                  <p>{{ seller(offer) }}</p>
                </div>
                <span
                  v-if="offers.length > 1 && offerId(offer) === offerId(selectedOffer)"
                  class="rental-page__offer-flag"
                  ><VIcon icon="mdi-check-circle" size="16" aria-hidden="true" />{{
                    t('selectedOffer')
                  }}</span
                >
              </div>
              <dl class="rental-page__offer-costs">
                <div>
                  <dt>{{ t('rent') }}</dt>
                  <dd>{{ money(offer.price, offer.currency) }}</dd>
                </div>
                <div>
                  <dt>{{ t('expenses') }}</dt>
                  <dd>
                    {{ expenses(offer)
                    }}<span
                      v-if="offer.commonExpensesSource === 'description'"
                      class="rental-page__expenses-source"
                      >{{ t('expensesFromDescription') }}</span
                    >
                  </dd>
                </div>
                <div>
                  <dt>{{ t('monthlyTotal') }}</dt>
                  <dd>
                    {{
                      totalMonthlyUyu(offer, usdUyu) === null
                        ? t('notPublished')
                        : money(totalMonthlyUyu(offer, usdUyu)!)
                    }}
                  </dd>
                </div>
              </dl>
              <PropertyAdvertiserContact v-if="!closed" :publisher="offer" />
              <p v-if="publishedOf(offer)" class="rental-page__offer-seen">
                {{ t('published') }} <PublishedText :at="publishedOf(offer)!" />
              </p>
              <p class="rental-page__offer-seen">{{ t('seen', { date: date(offer.lastSeen) }) }}</p>
              <CollapsibleSection class="rental-page__offer-more" :title="t('advertData')">
                <p>{{ t('originalTitle', { title: offer.title }) }}</p>
                <p>{{ t('advertReference', { source: source(offer), id: offer.listingId }) }}</p>
                <p v-if="offer.publishedAt">
                  {{ t('publishedDate', { date: date(offer.publishedAt) }) }}
                </p>
              </CollapsibleSection>
              <div class="rental-page__offer-actions">
                <VBtn
                  v-if="offers.length > 1"
                  variant="tonal"
                  :aria-pressed="offerId(offer) === offerId(selectedOffer)"
                  @click="selectedId = offerId(offer)"
                  >{{ t('chooseOffer') }}</VBtn
                ><VBtn
                  v-if="linkWorks"
                  :href="rentalSavedSafeUrl(offer.url)!"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  variant="outlined"
                  append-icon="mdi-open-in-new"
                  data-cta="rental-contact-offer"
                  >{{ t('mapOpen', { source: source(offer) }) }}</VBtn
                >
              </div>
            </li>
          </ul>
        </section>
        <BudgetPlanner
          v-if="!closed"
          :key="property.key"
          :offer="selectedOffer"
          :usd-uyu="usdUyu"
        />
        <section v-if="!closed" class="rental-page__section" aria-labelledby="rental-visit-title">
          <h2 id="rental-visit-title" class="cu-block-title">{{ t('visitTitle') }}</h2>
          <p>{{ t('visitIntro') }}</p>
          <div v-if="scamWarning" class="rental-page__safety" data-testid="rental-scam-lines">
            <h3>
              <VIcon icon="mdi-shield-alert-outline" size="20" aria-hidden="true" />{{
                t('safetyTitle')
              }}
            </h3>
            <ul>
              <li v-for="line in RENTAL_SCAM_LINES" :key="line">{{ t(line) }}</li>
            </ul>
            <NuxtLink :to="{ path: localePath('/alquilar-en-uruguay'), hash: '#estafas' }">{{
              t('scamGuide')
            }}</NuxtLink>
          </div>
          <ul class="rental-page__questions">
            <li v-for="question in questions" :key="question">
              <VCheckbox v-model="checked" :value="question" color="primary" hide-details>
                <template #label>
                  <span :class="{ 'is-done': checked.includes(question) }">{{ t(question) }}</span>
                </template>
              </VCheckbox>
            </li>
          </ul>
          <VBtn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-content-copy"
            data-cta="rental-copy-inquiry"
            @click="copyInquiry"
            >{{ t('copyQuestions') }}</VBtn
          >
        </section>
        <section
          class="rental-page__section rental-page__provenance"
          aria-labelledby="rental-provenance-title"
        >
          <h2 id="rental-provenance-title" class="cu-block-title">{{ t('provenanceTitle') }}</h2>
          <p v-if="listedFor" data-testid="rental-page-listed">
            {{
              t(listedFor.basis === 'published' ? 'listedPublished' : 'listedObserved', {
                days: listedFor.days,
                date: date(listedFor.date),
              })
            }}
          </p>
          <p v-if="listedFor?.basis === 'observed'" class="text-caption">
            {{ t('listedObservedNote') }}
          </p>
          <p>{{ t('firstIndexed', { date: date(property.firstSeen) }) }}</p>
          <p>{{ t('freshnessHint') }}</p>
          <NuxtLink :to="{ path: localePath('/alquileres-uruguay'), hash: '#rental-coverage' }">{{
            t('coverage')
          }}</NuxtLink>
        </section>
        <!-- Al final de la columna a propósito: llega tarde (se pide al acercarse) y mide ~1.200px; si
             quedara arriba de una sección del índice, saltar a esa sección la empujaría. -->
        <PropertyPriceInsight
          v-if="data?.property && !closed"
          operation="alquiler"
          :property-key="data.property.key"
          class="rental-page__section"
          data-link-area="rental_insight"
          @ready="insightReady = true"
        />
      </article>
      <aside class="rental-page__decision" aria-labelledby="rental-cost-title">
        <h2 id="rental-cost-title" class="cu-block-title">{{ t('costTitle') }}</h2>
        <p class="cu-listing-price rental-page__rent">
          {{ money(selectedOffer.price, selectedOffer.currency)
          }}<span
            >{{ t('monthlyRent') }} ·
            {{ t('selectedSource', { source: source(selectedOffer) }) }}</span
          >
        </p>
        <!-- Donde se decide: la última vez que vimos ESTE aviso, no la propiedad. -->
        <p
          v-if="seen"
          class="rental-page__seen"
          :class="`is-${seen.tone}`"
          data-testid="rental-page-seen"
        >
          <VIcon :icon="RENTAL_SEEN_ICON[seen.tone]" size="18" aria-hidden="true" />{{
            t(seen.key, { n: seen.days, source: source(selectedOffer) })
          }}
        </p>
        <p
          v-if="selectedOffer.currencyInferred"
          class="rental-page__note"
          data-testid="rental-currency-inferred"
        >
          {{ t('currencyInferredLong') }}
        </p>
        <p
          v-if="selectedOffer.stayPriceSuspect"
          class="rental-page__note rental-page__stay"
          data-testid="rental-stay-price"
        >
          {{ t('stayPriceLong') }}
        </p>
        <dl class="rental-page__monthly">
          <div>
            <dt>{{ t('expenses') }}</dt>
            <dd>
              {{ expenses(selectedOffer)
              }}<span
                v-if="selectedOffer.commonExpensesSource === 'description'"
                class="rental-page__expenses-source"
                data-testid="rental-expenses-source"
                >{{ t('expensesFromDescription') }}</span
              >
            </dd>
          </div>
          <div class="rental-page__monthly-total">
            <dt>{{ t('monthlyTotal') }}</dt>
            <dd :class="{ 'rental-page__monthly-total--missing': total === null }">
              {{ total === null ? t('notPublished') : money(total) }}
            </dd>
          </div>
        </dl>
        <p class="rental-page__note">
          {{ total === null ? t(rateMissing ? 'rateUnavailable' : 'costUnknown') : t('totalHint') }}
          <template
            v-if="
              usdUyu > 0 &&
              (selectedOffer.currency === 'USD' || selectedOffer.commonExpensesCurrency === 'USD')
            "
          >
            {{ t('rate', { rate: usdUyu.toFixed(2) }) }}
          </template>
        </p>
        <VBtn
          v-if="linkWorks"
          :href="rentalSavedSafeUrl(selectedOffer.url)!"
          target="_blank"
          rel="noopener noreferrer nofollow"
          color="primary"
          append-icon="mdi-open-in-new"
          class="rental-page__contact"
          data-testid="rental-page-contact"
          data-cta="rental-contact-aside"
          >{{ closed ? t('mapOpen', { source: source(selectedOffer) }) : t('contact') }}</VBtn
        >
        <div class="rental-page__publisher">
          <p>
            <VIcon
              :icon="
                selectedOffer.sellerType === 'inmobiliaria'
                  ? 'mdi-office-building-outline'
                  : 'mdi-account-outline'
              "
              size="20"
              aria-hidden="true"
            />
            <span
              ><span class="rental-page__publisher-label">{{ t('publisher') }}</span>
              <strong>{{ seller(selectedOffer) }}</strong>
            </span>
          </p>
          <PropertyAdvertiserContact v-if="!closed" :publisher="selectedOffer" compact />
        </div>
        <!-- El teléfono del anunciante con un clic, sin pasar por el portal, cuando lo tenemos y
             ningún aviso lo trae ya en su contacto público. -->
        <PropertyPhoneReveal
          v-if="!closed"
          operation="rent"
          :property-key="property.key"
          :title="property.title"
          :has-contact="data?.hasContact === true"
          :publishers="offers"
          heading-tag="h3"
          class="rental-page__phone"
        />
        <VBtn
          v-if="!closed"
          :prepend-icon="favorite ? 'mdi-heart' : 'mdi-heart-outline'"
          :aria-pressed="favorite"
          variant="tonal"
          block
          data-cta="rental-favorite-aside"
          @click="save"
          >{{ t(favorite ? 'unfavorite' : 'favorite') }}</VBtn
        >
        <p v-if="!closed" class="rental-page__note">{{ t('saveHint') }}</p>
        <p v-if="offers.length > 1" class="rental-page__decision-link">
          <a href="#rental-page-offers">{{ t('advertsShort') }} ({{ offers.length }})</a>
        </p>
      </aside>
      <section
        v-if="data?.similar.length"
        class="rental-page__similar rental-page__section"
        aria-labelledby="rental-similar-title"
        data-link-area="rental_similar"
      >
        <h2 id="rental-similar-title" class="cu-block-title">{{ t('similarTitle') }}</h2>
        <p class="rental-page__note">{{ t('similarHint') }}</p>
        <RentalsSimilarCards :items="data.similar" />
      </section>
      <ClientOnly v-if="!closed">
        <RentalsFeedbackMicroSurvey
          surface="ficha"
          :property-key="property?.key ?? null"
          :snooze-days="14"
          class="rental-page__feedback"
        />
      </ClientOnly>
      <nav class="rental-page__help" :aria-label="t('helpTitle')">
        <h2 class="cu-block-title">{{ t('helpTitle') }}</h2>
        <NuxtLink :to="localePath('/alquilar-en-uruguay')">{{ t('guide') }}</NuxtLink
        ><NuxtLink :to="localePath('/alquilar-sin-recibo-de-sueldo')">{{
          t('independent')
        }}</NuxtLink
        ><NuxtLink :to="localePath('/alquilar-estando-en-clearing')">{{ t('clearing') }}</NuxtLink>
      </nav>
      <div v-if="!closed" class="rental-page__mobile-action cu-bottom-bar">
        <VBtn
          :icon="favorite ? 'mdi-heart' : 'mdi-heart-outline'"
          :aria-label="t(favorite ? 'unfavorite' : 'favorite')"
          :aria-pressed="favorite"
          variant="tonal"
          data-cta="rental-favorite-bar"
          @click="save"
        />
        <p class="rental-page__bar-price">
          <strong>{{ money(selectedOffer.price, selectedOffer.currency) }}</strong>
          <span>{{
            total === null ? t('monthlyRent') : t('priceBarTotal', { price: money(total) })
          }}</span>
          <span
            v-if="seen"
            class="rental-page__bar-seen"
            :class="`is-${seen.tone}`"
            data-testid="rental-bar-seen"
            ><VIcon
              v-if="seen.tone === 'warning'"
              :icon="RENTAL_SEEN_ICON.warning"
              size="14"
              aria-hidden="true"
            />{{ t(seen.shortKey, { n: seen.days }) }}</span
          >
        </p>
        <VBtn
          :href="rentalSavedSafeUrl(selectedOffer.url)!"
          target="_blank"
          rel="noopener noreferrer nofollow"
          color="primary"
          append-icon="mdi-open-in-new"
          :aria-label="t('contact')"
          data-cta="rental-contact-bar"
          >{{ t('openAdvertShort') }}</VBtn
        >
      </div>
    </div>
    <VSnackbar v-model="snackbar" :timeout="5000">{{ notice }}</VSnackbar>
  </VContainer>
</template>

<style scoped>
/* `anywhere` parte adentro de la palabra: a 320px el título salía "Monoambient / e en alquiler".
   Se rompe sólo lo que no entra solo en una línea, y `anywhere` queda para lo que de verdad lo
   necesita — la descripción del origen, los valores y las referencias del aviso. */
.rental-page {
  overflow-wrap: break-word;
}
.rental-page__topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 20px;
  margin-bottom: 16px;
}
.rental-page :deep(.v-breadcrumbs) {
  flex-wrap: wrap;
}
.rental-page :deep(.v-breadcrumbs-item) {
  white-space: normal;
  overflow-wrap: anywhere;
}
.rental-page__back {
  min-height: 44px;
}
.rental-page__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 32px 40px;
  align-items: start;
}
.rental-page__main {
  min-width: 0;
}
/* Every text block declares its own gap; the browser's 1em margins are not ours. `dd` belongs in
   this list: its UA `margin-inline-start: 40px` indented every value that is not in a flex row.
   `:where()` and NOT `:is()`: `:is()` takes the specificity of its argument, so this reset scored
   (0,1,1) and beat every `.rental-page__x { margin-top }` in this file, which score (0,1,0). It
   was silently flattening seventeen blocks to zero — the amenity chips sat flush against their
   own heading. `:where()` scores zero, so the reset still clears the UA margins and every class
   below still wins. Medido en producción antes y después; ver docs/app/CSS_RESET_SPECIFICITY.md. */
@layer vuetify-overrides.cu-reset {
  :where(.rental-page) :where(h1, h2, h3, p, ul, ol, dl, dd) {
    margin: 0;
  }
}
.rental-page h1 {
  text-wrap: balance;
  margin: 4px 0 8px;
}
.rental-page h2 {
  text-wrap: balance;
}
.rental-page h3 {
  font-size: 1rem;
  line-height: 1.4;
  font-weight: 700;
}
.rental-page p {
  line-height: 1.6;
}
.rental-page__section > h2 + p,
.rental-page__section > h2 + dl,
.rental-page__section > h2 + ul {
  margin-top: 12px;
}
.rental-page__section > p + p {
  margin-top: 8px;
}
.rental-page a:not(.v-btn) {
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}
.rental-page a:focus-visible,
.rental-page button:focus-visible,
.rental-page input:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}
.rental-page .v-btn {
  min-height: 44px;
  max-width: 100%;
  height: auto;
}
.rental-page :deep(.v-btn__content) {
  white-space: normal;
  padding-block: 8px;
  line-height: 1.4;
}

/* Heading: the kicker, the title, the address and the four numbers a visitor scans first. */
.rental-page__heading-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px 24px;
}
.rental-page__heading-text {
  min-width: 0;
}
.rental-page__zone-bars {
  margin-top: 16px;
}
.rental-page__zone {
  font-size: 0.8rem;
  font-weight: 700;
  color: rgb(var(--v-theme-link));
}
.rental-page__street {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(var(--v-theme-on-surface), 0.76);
  font-size: 0.95rem;
}
.rental-page__tools {
  display: flex;
  flex-shrink: 0;
  gap: 4px;
  margin-inline-end: -8px;
}
.rental-page__tools .rental-page__icon-tool {
  width: 44px;
  height: 44px;
}
.rental-page__keyfacts {
  list-style: none;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin-top: 14px;
  font-size: 0.95rem;
  font-weight: 600;
}
.rental-page__keyfacts li {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.rental-page__keyfacts .v-icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-page__gallery {
  margin-top: 20px;
}

.rental-page__nav {
  margin-top: 16px;
}
/* "La vida cerca" vive dentro de Ubicación pero se lee como una sección más: mismo filete, mismo
   aire arriba (32 + 28) y nada abajo, que el aire lo pone la sección siguiente. */
.rental-page__section :deep(.nearby-services) {
  margin-top: 32px;
  padding-block: 28px 0;
  border-top-color: rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-page__section :deep(.nearby-services h2) {
  line-height: 1.3;
}
.rental-page__section :deep(.nearby-services .nearby-services__intro) {
  margin-top: 12px;
}

/* Sections are separated by a hairline and a generous gap: portal rhythm. */
.rental-page__section {
  margin-top: var(--cu-block-gap);
  padding-top: var(--cu-block-gap);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-page__section:first-of-type {
  border-top: 0;
  padding-top: 0;
  margin-top: 28px;
}
.rental-page__stay {
  background: rgba(var(--v-theme-warning), 0.14);
  border-radius: 8px;
  padding: 8px 10px;
}
.rental-page__note {
  margin-top: 12px;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__subhead {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  margin-top: 24px;
}
.rental-page__subhead span {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 40px;
  margin-top: 12px;
}
.rental-page__facts > div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px 16px;
  padding: 11px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* A value too long for half a column stops fighting its label and stacks under it: the pair
   "Garantías mencionadas / ANDA · Contaduría · Aseguradora" wrapped on both sides at 374px. */
.rental-page__facts > div.is-stacked {
  display: block;
}
.rental-page__facts > div.is-stacked dd {
  margin-top: 2px;
  text-align: start;
}
.rental-page dt {
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
/* `break-word`, no `anywhere`: con `anywhere` el mínimo de la columna era una letra y el flex partía
   "Apartament / o" a mitad de palabra mientras la etiqueta tenía lugar para envolver. Un valor que
   no entra en la mitad de la columna ya se apila debajo de su etiqueta (`is-stacked`). */
.rental-page dd {
  font-weight: 700;
  line-height: 1.5;
  text-align: end;
  overflow-wrap: break-word;
}
.rental-page__facts dt {
  min-width: 0;
}
.rental-page__facts dd {
  flex: 0 1 auto;
  max-width: 62%;
}
.rental-page dd.is-empty {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
}
/* "El aviso no lo dice: preguntale al anunciante" is a sentence: stacked, it wraps like one. */
.rental-page__facts > div.is-stacked dd.is-empty {
  white-space: normal;
}
.rental-page__quote {
  margin-top: 16px;
  font-size: 0.95rem;
}
.rental-page__amenities {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0;
  list-style: none;
  margin-top: 12px;
}
.rental-page__amenities li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px 6px 10px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 999px;
  font-size: 0.875rem;
}
.rental-page__amenities .v-icon {
  color: var(--cu-primary-ink);
}
.rental-page__description {
  margin-top: 12px;
}
.rental-page__address {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 12px;
  font-weight: 600;
}
.rental-page__address .v-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* cu-btn-flush pone la ETIQUETA en el borde; con ícono antepuesto el ícono sobresale los 4px de su
   margen negativo de Vuetify. Medido: 114 contra 118 del resto. Cuatro píxeles más de corrimiento. */
.rental-page__explore {
  --cu-btn-pad: 12px;
}
.rental-page__location-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 16px;
}
.rental-page__map {
  border-radius: 12px;
  overflow: hidden;
  margin-top: 16px;
  isolation: isolate;
}
.rental-page__market {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}
/* Las dos tarjetas comparten filas (subgrid): si una etiqueta envuelve a dos líneas, el monto de la
   tarjeta vecina baja con ella y los dos números quedan en la misma línea. */
.rental-page__market > div {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 2;
  align-content: start;
  row-gap: 4px;
  padding: 16px 18px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
/* Etiqueta al fondo de su fila (pegada a su monto) y monto arriba de la suya: si un rango envuelve a
   dos líneas en una columna angosta, los dos montos siguen empezando a la misma altura. */
.rental-page__market dt {
  align-self: end;
}
.rental-page__market dd {
  align-self: start;
  font-size: 1.5rem;
  line-height: 1.2;
  text-align: start;
  font-variant-numeric: tabular-nums;
}
.rental-page__verdict {
  margin-top: 16px;
  font-weight: 700;
}

/* One card per advert. Selection is a ring, not a stripe. */
.rental-page__offers {
  list-style: none;
  padding: 0;
  margin-top: 16px;
  display: grid;
  gap: 12px;
}
.rental-page__offers > li {
  padding: 18px 20px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  transition: box-shadow 150ms ease;
}
.rental-page__offers > li.is-selected {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: inset 0 0 0 1px rgb(var(--v-theme-primary));
}
.rental-page__offer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 16px;
  flex-wrap: wrap;
}
.rental-page__offer-title p {
  margin-top: 2px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.rental-page__offer-flag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-link));
  font-size: 0.75rem;
  font-weight: 700;
}
.rental-page__offer-costs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
  padding: 12px 0;
  border-block: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-page__offer-costs dd {
  margin-top: 2px;
  text-align: start;
}
.rental-page__offer-seen {
  margin-top: 8px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__offer-more {
  margin-top: 8px;
}
/* "Referencia en InfoCasas: infocasas:194222908" es una sola palabra de 30 caracteres. */
.rental-page__offer-more p {
  overflow-wrap: anywhere;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__offer-more p + p {
  margin-top: 4px;
}
.rental-page__offer-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}

/* The decision card: price first, one action, the publisher, then save. */
.rental-page__decision {
  position: sticky;
  top: 96px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  padding: 24px;
  background: rgb(var(--v-theme-surface));
  /* Con el teléfono revelado la tarjeta crece: pegada arriba, nunca más alta que la ventana. */
  max-height: calc(100dvh - 112px);
  overflow-y: auto;
}
.rental-page__decision h2 {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__rent {
  margin-top: 8px;
}
.rental-page__rent > span {
  display: block;
  margin-top: 4px;
  font-size: 0.8rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__monthly {
  margin-top: 16px;
}
.rental-page__monthly > div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding-block: 10px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rental-page__monthly-total dd {
  font-size: var(--cu-font-stat);
  font-variant-numeric: tabular-nums;
}
/* A missing total is a note, not a price: it does not get the figure's size and weight. */
.rental-page__monthly-total dd.rental-page__monthly-total--missing {
  font-size: 1rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-page__decision .rental-page__note {
  margin-top: 8px;
}
/* Both actions in the card are full width and the same height: two stacked buttons that differ by
   4px read as a mistake, not as hierarchy. Hierarchy is carried by fill against tonal. */
.rental-page__decision > .v-btn {
  width: 100%;
  min-height: 48px !important;
}
.rental-page__contact {
  margin-top: 20px;
}
/* El mismo aire que el bloque del anunciante, arriba y abajo. */
.rental-page__phone {
  margin-block: 20px;
}
.rental-page__publisher {
  margin-block: 20px;
  padding-top: 16px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Un solo eje de texto: el ícono abre la columna y todo lo que sigue —nombre, tipo y el enlace a
   la inmobiliaria— arranca en la misma vertical. */
.rental-page__publisher {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 2px 8px;
}
.rental-page__publisher > p {
  display: contents;
  font-size: 0.95rem;
}
.rental-page__publisher > p > .v-icon {
  margin-top: 2px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-page__publisher > .advertiser-contact {
  grid-column: 2;
}
.rental-page__publisher-label {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.rental-page__decision-link {
  margin-top: 12px;
  font-size: 0.875rem;
}

/* The budget planner sits between two sections; the next section's rule is its closing line. */
.rental-page :deep(.rental-budget) {
  margin-top: 32px;
}

/* Visit checklist and provenance. */
.rental-page__questions {
  list-style: none;
  padding: 0;
  margin: 12px 0 20px;
}
.rental-page__questions .is-done {
  text-decoration: line-through;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rental-page__provenance p,
.rental-page__provenance a {
  font-size: 0.875rem;
}
.rental-page__provenance a {
  display: inline-block;
  margin-top: 8px;
}

/* Similar homes: the cards live in components/rentals/SimilarCards.vue, shared with the gone page. */
.rental-page__similar,
.rental-page__help {
  grid-column: 1 / -1;
}
/* The "¿Te sirvió esta ficha?" card: full row, but a reading width, not stretched across 1280px. */
.rental-page__feedback {
  grid-column: 1 / -1;
  max-width: 720px;
}
.rental-page__help {
  display: flex;
  gap: 12px 28px;
  flex-wrap: wrap;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-top: 24px;
}
.rental-page__help h2 {
  flex-basis: 100%;
}
.rental-page__help a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}
.rental-page__mobile-action {
  display: none;
}
/* The gone page: the reading column keeps its measure, the cards below take the full width. */
.rental-page__unavailable {
  padding-block: 24px 80px;
}
.rental-page__unavailable h1 {
  margin-bottom: 12px;
}
.rental-page__unavailable-text p {
  margin-bottom: 20px;
}
.rental-page__unavailable-text .rental-page__gone-seen {
  margin-bottom: 8px;
  font-weight: 600;
}
.rental-page__gone-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}
/* The same home still listed: right under "Dejó de verse", before the next-step links. */
.rental-page__gone-copy {
  margin-block: 16px 32px;
}
.rental-page__gone-copy-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-weight: 700;
}
.rental-page__gone-copy-title .v-icon {
  flex-shrink: 0;
  color: var(--cu-primary-ink);
}
.rental-page__gone-title {
  margin-top: 40px;
}
/* "Visto hoy en InfoCasas", under the rent: one quiet line, amber only when it may be gone. */
.rental-page__seen {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 8px;
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.rental-page__seen .v-icon {
  flex-shrink: 0;
  margin-top: 1px;
}
.rental-page__seen.is-warning {
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(var(--v-theme-warning), 0.14);
  color: rgb(var(--v-theme-on-surface));
}
.rental-page__seen.is-warning .v-icon {
  color: rgb(var(--v-theme-warning));
}
/* "según la descripción del aviso": the figure is the advert's, read from its own text. */
.rental-page__expenses-source {
  display: block;
  font-size: 0.75rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
/* Social-media and owner-direct adverts: what to check before paying, never an accusation. */
.rental-page__safety {
  margin-top: 16px;
  padding: 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgba(var(--v-theme-warning), 0.08);
}
.rental-page__safety h3 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rental-page__safety h3 .v-icon {
  color: rgb(var(--v-theme-warning));
}
.rental-page__safety ul {
  margin: 8px 0 0;
  padding-inline-start: 22px;
}
.rental-page__safety li {
  line-height: 1.55;
}
.rental-page__safety li + li {
  margin-top: 4px;
}
.rental-page__safety a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-weight: 600;
}
@media (min-width: 960px) and (max-height: 740px) {
  .rental-page__decision {
    position: static;
    max-height: none;
    overflow-y: visible;
  }
}
@media (max-width: 959px) {
  .rental-page__layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .rental-page__main {
    display: contents;
  }
  .rental-page__heading {
    grid-row: 1;
  }
  .rental-page__gallery {
    grid-row: 2;
    margin-top: 0;
  }
  .rental-page__decision {
    grid-row: 3;
    position: static;
    max-height: none;
    overflow-y: visible;
    padding: 20px;
  }
  .rental-page__nav {
    margin-top: 0;
  }
  .rental-page__section:first-of-type {
    margin-top: 20px;
  }
  /* 1003: above the sticky section index, below Vuetify's app bar (1004), the drawer's scrim (1005)
     and the drawer (1006), so the open menu covers this bar (fixedBarsBelowDrawer.test.ts). */
  .rental-page__mobile-action {
    position: fixed;
    z-index: 1003;
    inset: auto 0 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    padding: 10px max(12px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom))
      max(12px, env(safe-area-inset-left));
    background: rgb(var(--v-theme-surface));
    border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
    box-shadow: 0 -6px 16px rgba(0, 0, 0, 0.08);
  }
  .rental-page__mobile-action > .v-btn {
    min-height: 48px;
  }
  .rental-page__mobile-action > .v-btn:first-child {
    width: 48px;
    height: 48px;
  }
  .rental-page__mobile-action > .v-btn:last-child {
    min-width: 0;
    height: auto;
    padding-block: 10px;
  }
  .rental-page__mobile-action :deep(.v-btn__content) {
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.3;
  }
  .rental-page__bar-price {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }
  .rental-page__bar-price strong {
    font-size: 1.25rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .rental-page__bar-price span {
    font-size: 0.75rem;
    color: rgba(var(--v-theme-on-surface), 0.72);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rental-page__bar-seen .v-icon {
    margin-inline-end: 2px;
    vertical-align: -2px;
    color: rgb(var(--v-theme-warning));
  }
  .rental-page__bar-price .rental-page__bar-seen.is-warning {
    color: rgb(var(--v-theme-on-surface));
    font-weight: 600;
  }
}
/* Desktop shows the breadcrumb; a "back" that only repeats its middle crumb adds nothing. */
@media (min-width: 600px) {
  .rental-page__back.is-generic {
    display: none;
  }
}
@media (max-width: 599px) {
  .rental-page__topbar {
    margin-bottom: 8px;
  }
  .rental-page__crumbs {
    display: none;
  }
  /* Los dos botones se llevaban 88 de los 296px de la fila y al título le quedaban 161: a 320px
     "Monoambiente" no entraba en su propia línea y se partía al medio. Salen del flujo, se apoyan
     sobre el kicker —que sí puede envolver— y el título recupera el ancho entero. */
  .rental-page__heading-row {
    position: relative;
    display: block;
  }
  .rental-page__zone {
    padding-inline-end: 92px;
  }
  .rental-page__tools {
    position: absolute;
    top: -4px;
    inset-inline-end: -8px;
    gap: 0;
    margin-inline-end: 0;
  }
  .rental-page__keyfacts {
    gap: 6px 16px;
    font-size: 0.875rem;
  }
  .rental-page__layout {
    gap: 20px;
  }
  .rental-page__facts {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .rental-page__offers > li {
    padding: 16px;
  }
  .rental-page__offer-costs {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .rental-page__offer-costs > div {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px 12px;
  }
  .rental-page__offer-costs dd {
    margin-top: 0;
    text-align: end;
  }
  .rental-page__offer-actions > .v-btn {
    width: 100%;
  }
  .rental-page__market {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
@media (max-width: 359px) {
  .rental-page__bar-price span {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .rental-page__offers > li {
    transition: none;
  }
}
</style>
