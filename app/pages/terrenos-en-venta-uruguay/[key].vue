<!--
  One land for sale, to decide whether it is worth calling about: the photos, what it asks, what obliges to look
  twice and the original advert first; then the price against similar land, what could be built and rented there,
  what the census and the official maps say of the place, and what to check before paying.
  Three readings, never one score. Where each figure comes from: docs/app/TERRENOS.md.
-->
<template>
  <VContainer class="land-page py-6 py-md-10">
    <div v-if="sequence.neighbors.value" @click.capture="onSequenceClick">
      <ListingSequenceNav
        :neighbors="sequence.neighbors.value"
        :to="sequenceTo"
        noun="terreno"
        @step="direction => sequence.trackStep(direction, 'bar')"
      />
    </div>
    <ListingTopbar :breadcrumbs="breadcrumbs">
      <template v-if="cameFromSearch && !sequence.neighbors.value" #lead>
        <VBtn
          variant="text"
          color="link"
          prepend-icon="mdi-arrow-left"
          class="cu-btn-flush"
          @click="router.back()"
          >Volver a los resultados</VBtn
        >
      </template>
      <ShareButtons
        v-if="land"
        compact
        variant="tonal"
        color="link"
        :url="canonicalUrl"
        :text="title"
        :description="price.main"
      />
    </ListingTopbar>

    <template v-if="!data || !land">
      <h1 class="cu-section-title mb-3">
        {{ missing ? 'Este terreno ya no está en el directorio' : 'No pudimos cargar el aviso' }}
      </h1>
      <p class="mb-4">
        {{
          missing
            ? 'El aviso se dio de baja o hace días que no aparece en su portal. Puede haberse vendido.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <div class="cu-actions">
        <VBtn
          v-if="!missing"
          color="primary"
          :loading="pending"
          data-testid="land-retry"
          @click="refresh()"
          >Reintentar</VBtn
        >
        <VBtn
          v-if="missing && goneZone"
          color="primary"
          :to="searchOf({ zona: goneZone })"
          data-testid="land-gone-zone"
          >Ver otros de la misma zona</VBtn
        >
        <VBtn
          :color="missing && !goneZone ? 'primary' : undefined"
          :variant="missing && !goneZone ? 'flat' : 'outlined'"
          :to="localePath(LAND_PATH)"
          >Ver todos los terrenos</VBtn
        >
      </div>
    </template>

    <template v-else>
      <div class="land-page__hero">
        <div class="land-page__media">
          <DirectoryGallery
            framed
            priority
            :pictures="photos.map(({ url }) => url)"
            :title="title"
            :credits="photos.map(({ sourceName }) => `Foto: ${sourceName}`)"
            :downloadable="false"
            no-photo-icon="mdi-terrain"
            no-photo-label="Sin fotos"
            data-testid="land-gallery"
          />
        </div>

        <div class="land-page__summary">
          <header class="land-page__group cu-keep-together">
            <h1 class="cu-section-title cu-listing-title">{{ title }}</h1>
            <p class="text-medium-emphasis" translate="no">{{ landFullPlace(land) }}</p>
          </header>

          <div ref="priceEl" class="land-page__price" data-testid="land-price">
            <p class="cu-listing-price">{{ price.main }}</p>
            <p v-if="notes.note" class="land-page__fine">{{ notes.note }}</p>
            <p v-if="notes.unit" class="land-page__fine">{{ notes.unit }}</p>
            <p v-if="land.cut" class="land-page__fine">
              Bajó {{ formatNumber(Math.abs(land.cut.pct)) }} %: antes pedía US$
              {{ formatNumber(land.cut.fromUsd) }}
            </p>
          </div>

          <div v-if="warnings.length" class="land-page__group" data-testid="land-warnings">
            <VAlert
              v-for="warning in warnings"
              :key="warning.id"
              :type="warning.tone === 'warn' ? 'warning' : 'info'"
              :title="warning.text"
              variant="tonal"
              density="compact"
            >
              {{ warning.note }}
              <NuxtLink
                v-if="warning.id === 'possession' || warning.id === 'rights'"
                :to="localePath('/guias/derechos-posesorios-uruguay')"
                class="cu-link"
                >Qué son los derechos posesorios</NuxtLink
              >
            </VAlert>
          </div>

          <div v-if="reasons.length" class="land-page__group" data-testid="land-reasons">
            <h2 class="cu-eyebrow">Por qué puede ser una oportunidad</h2>
            <ul class="land-page__reasons cu-list-reset">
              <li v-for="reason in reasons" :key="reason.id">
                <VIcon :icon="reason.icon" size="20" aria-hidden="true" />
                <div>
                  <strong>{{ reason.text }}</strong>
                  <p>{{ reason.note }}</p>
                </div>
              </li>
            </ul>
            <p v-if="land.opportunity?.level === 'exploratory'" class="land-page__fine">
              Es una pista, no una certeza: revisala con los datos de más abajo.
            </p>
          </div>

          <div ref="actionsEl" class="cu-actions">
            <VBtn
              v-if="land.url"
              color="primary"
              class="cu-cta-btn"
              :href="land.url"
              target="_blank"
              rel="noopener noreferrer nofollow"
              append-icon="mdi-open-in-new"
              data-cta="land-advert"
              >Ver aviso original</VBtn
            >
            <VBtn
              variant="outlined"
              :prepend-icon="isSaved ? 'mdi-heart' : 'mdi-heart-outline'"
              :aria-pressed="isSaved"
              data-testid="land-save"
              @click="toggleSaved"
              >{{ isSaved ? 'Guardado' : 'Guardar' }}</VBtn
            >
            <VBtn
              variant="outlined"
              :prepend-icon="isHidden ? 'mdi-eye-outline' : 'mdi-eye-off-outline'"
              data-testid="land-hide"
              @click="toggleHidden"
              >{{ isHidden ? 'Volver a mostrar' : 'Ocultar' }}</VBtn
            >
          </div>

          <LandFacts :land="land" />

          <dl class="land-page__seller">
            <div v-if="land.sellerName">
              <dt>Vende</dt>
              <dd translate="no">{{ land.sellerName }}</dd>
            </div>
            <div v-if="sellerKind">
              <dt>Quién es, según el aviso</dt>
              <dd>{{ sellerKind }}</dd>
            </div>
            <div>
              <dt>Publicado en</dt>
              <dd translate="no">{{ landSourceName(land.source) }}</dd>
            </div>
          </dl>
          <NuxtLink
            v-if="land.agency"
            :to="searchOf({ inmobiliaria: land.agency.key })"
            class="cu-link cu-target"
            >Ver todos los terrenos de esta inmobiliaria</NuxtLink
          >
        </div>
      </div>

      <ListingSectionNav :items="sections" top-label="Fotos y precio" class="land-page__nav" />

      <div class="land-page__sections">
        <section id="descripcion" class="land-page__section">
          <h2 class="cu-block-title">Descripción del aviso</h2>
          <PropertyDescription v-if="land.description" :text="land.description" />
          <p v-else>El aviso no trae descripción.</p>
        </section>

        <!-- La única unidad propia de la ficha, después de lo que la persona vino a ver. -->
        <AdSlot placement="in-article" />

        <section id="precio" class="land-page__section">
          <h2 class="cu-block-title">El precio, contra terrenos parecidos</h2>
          <LandComparison :land="land" :comparables="data.comparables" />
        </section>

        <section v-if="land.rent" id="construir" class="land-page__section">
          <h2 class="cu-block-title">Construir para alquilar</h2>
          <LandRentCase :rent="land.rent" />
        </section>

        <section v-if="land.growth" id="lugar" class="land-page__section">
          <h2 class="cu-block-title">Cuánto creció el lugar</h2>
          <LandGrowth :growth="land.growth" />
        </section>

        <section id="mapas-oficiales" class="land-page__section">
          <h2 class="cu-block-title">Qué dicen los mapas oficiales</h2>
          <LandRisks :land="land" />
        </section>

        <section id="ubicacion" class="land-page__section">
          <h2 class="cu-block-title">Dónde queda</h2>
          <p v-if="land.address" translate="no">{{ land.address }}</p>
          <p v-if="spot?.kind === 'point'">
            El punto es el que publica el aviso y puede no ser el lugar exacto: pedí el número de
            padrón y la ubicación a quien vende.
          </p>
          <p v-else-if="spot">
            {{
              land.geo
                ? 'El punto del aviso lo comparten varios terrenos, así que mostramos sólo la zona.'
                : 'El aviso no publica un punto, así que mostramos sólo la zona.'
            }}
          </p>
          <p v-else>
            El aviso no dice en qué punto queda: pedí la ubicación y el número de padrón.
          </p>
          <template v-if="spot">
            <VBtn
              v-if="!mapOpen"
              variant="outlined"
              prepend-icon="mdi-map-outline"
              data-testid="land-map-open"
              @click="mapOpen = true"
              >Ver el mapa</VBtn
            >
            <div v-else class="land-page__map">
              <ClientOnly>
                <LocationsMap
                  aerial
                  :branches="pins"
                  :zones="areas"
                  :center="[spot.lat, spot.lng]"
                  :zoom="spot.kind === 'point' ? 15 : 13"
                  :popups="false"
                  :marker-hit-size="44"
                  height="100%"
                  @zone-click="navigateTo(searchOf({ zona: $event.id }))"
                />
                <template #fallback>
                  <LoadingState variant="block" label="Cargando el mapa" />
                </template>
              </ClientOnly>
            </div>
          </template>
        </section>

        <section v-if="history" id="historial" class="land-page__section">
          <h2 id="land-history-title" class="cu-block-title">Cómo cambió el precio</h2>
          <PriceHistoryBlock
            id="land-history"
            :series="history"
            bare
            labelled-by="land-history-title"
          />
          <p v-if="land.price.currency !== 'USD'" class="land-page__fine">
            El aviso está en pesos: lo pasamos a dólares con la cotización de hoy.
          </p>
        </section>

        <DirectoryInterest
          directory="terrenos"
          :item="land.key"
          :links="[land.url]"
          class="land-page__section"
        />

        <section v-if="data.twins.length" id="repetidos" class="land-page__section">
          <h2 class="cu-block-title">Parece estar en más de un aviso</h2>
          <p>
            Están en la misma zona, con casi la misma superficie y el mismo precio. Preguntá en cada
            uno por el número de padrón: así sabés si es el mismo.
          </p>
          <div class="cu-listing-grid cu-listing-grid--homes">
            <LandListingCard v-for="item in data.twins" :key="item.key" :land="item" />
          </div>
        </section>

        <section v-if="data.nearby.length" id="cerca" class="land-page__section">
          <h2 class="cu-block-title">Otros de la misma zona</h2>
          <div class="cu-listing-grid cu-listing-grid--homes">
            <LandListingCard v-for="item in data.nearby" :key="item.key" :land="item" />
          </div>
        </section>
        <VBtn
          v-if="land.zone"
          variant="outlined"
          append-icon="mdi-arrow-right"
          class="land-page__more"
          :to="searchOf({ zona: land.zone })"
          >Ver todos los de esta zona</VBtn
        >

        <section id="antes-de-comprar" class="land-page__section">
          <h2 class="cu-block-title">Qué revisar antes de comprar</h2>
          <StepList :steps="STEPS" title-tag="h3" />
          <VBtn
            variant="outlined"
            append-icon="mdi-arrow-right"
            :to="localePath('/guias/comprar-un-terreno-uruguay')"
            >Guía para comprar un terreno</VBtn
          >
        </section>

        <section id="impuestos" class="land-page__section">
          <h2 class="cu-block-title">Impuestos y gastos de la compra</h2>
          <p>
            Quien compra paga {{ formatNumber(ITP_BUYER_RATE) }} % de impuesto a las trasmisiones
            patrimoniales (ITP). Se calcula sobre el valor de Catastro, que suele ser menor que el
            precio. Si es mayor, se usa el precio.
          </p>
          <p v-if="!land.price.from">
            Por este terreno serían, como mucho, US$ {{ formatNumber(mostTax) }}. Aparte van el
            escribano y los gastos de la escritura.
          </p>
          <ul class="land-page__links cu-list-reset cu-links">
            <li>
              <NuxtLink :to="localePath(ITP_PATH)">Calcular el ITP de una compra</NuxtLink>
            </li>
            <li>
              <NuxtLink :to="localePath(CADASTRAL_PATH)">Cómo ver el valor de Catastro</NuxtLink>
            </li>
            <li>
              <NuxtLink :to="localePath('/guias/costos-de-escrituracion-uruguay')"
                >Cuánto cuesta escriturar</NuxtLink
              >
            </li>
          </ul>
        </section>

        <ListingSequenceNav
          v-if="sequence.neighbors.value"
          :neighbors="sequence.neighbors.value"
          :to="sequenceTo"
          noun="terreno"
          variant="cards"
          @step="direction => sequence.trackStep(direction, 'cards')"
        />

        <div class="land-page__provenance land-page__fine">
          <p v-if="land.publishedAt">
            Publicado el <time :datetime="land.publishedAt">{{ day(land.publishedAt) }}</time>
          </p>
          <p>
            Visto por primera vez el
            <time :datetime="land.firstSeen">{{ day(land.firstSeen) }}</time>
          </p>
          <p>
            Leído por última vez el <time :datetime="land.lastSeen">{{ day(land.lastSeen) }}</time>
          </p>
          <p>Es un precio pedido, no una tasación, y aparecer acá no es una recomendación.</p>
        </div>
      </div>

      <ListingMobileBar
        v-if="land.url"
        :price="price.main"
        :note="notes.unit || notes.note || null"
        :hide-while="[priceEl, actionsEl]"
      >
        <VBtn
          color="primary"
          :href="land.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          append-icon="mdi-open-in-new"
          data-cta="land-advert-bar"
          >Ver aviso</VBtn
        >
      </ListingMobileBar>
    </template>
    <UndoSnackbar :undo="undo" />
  </VContainer>
</template>

<script setup lang="ts">
import { CADASTRAL_PATH } from '~/utils/cadastralValue'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { formatIsoDay } from '~/utils/format'
import {
  LAND_PATH,
  LAND_SELLERS,
  landPath,
  landSourceName,
  type LandDetailResponse,
} from '~/utils/land'
import {
  landComparison,
  landDetailTitle,
  landGoneZone,
  landIsSearch,
  landListingNode,
  landPriceSeries,
  landSeoDescription,
  landSeoTitle,
  landSpot,
} from '~/utils/landDetail'
import { landListingMark, landPhotoRefs } from '~/utils/landQuickView'
import {
  landGapText,
  landFullPlace,
  landNumber as formatNumber,
  landPriceNotes,
  landPriceText,
  landReasonMarks,
  landWarnings,
} from '~/utils/landText'
import {
  LISTING_HIDDEN_LIMITS,
  LISTING_HIDDEN_PREFIX,
  LISTING_SAVED_LIMITS,
  LISTING_SAVED_PREFIX,
} from '~/utils/listingMarks'
import { listingSections } from '~/utils/listingSections'
import { ITP_BUYER_RATE, ITP_PATH } from '~/utils/propertyTransferTax'

// La ficha es lectura: el marco de siempre, no el ancho del directorio. Una clave que no tiene forma de
// clave es un 404 antes de tocar la base; la macro sólo ve imports, nunca constantes.
definePageMeta({
  wide: false,
  validate: async route => {
    const land = await import('~/utils/land')
    return land.landValidKey(route.params.key)
  },
})

/** The list of components/land/Directory.vue: its saved, its hidden and its order. */
const FEED = 'terrenos'
const STEPS = [
  {
    title: 'Pedí el número de padrón',
    text: 'Es el documento del terreno: con él se consulta todo lo demás.',
  },
  {
    title: 'Pedí el informe en la intendencia',
    text: 'Dice qué categoría tiene el suelo, qué se puede construir, los retiros y si se inunda.',
  },
  {
    title: 'Averiguá los servicios en OSE, UTE y la intendencia',
    text: 'Que el agua o la luz pasen cerca no quiere decir que lleguen al terreno. Preguntá cuánto cuesta conectarlos.',
  },
  {
    title: 'Andá a verlo y medilo',
    text: 'Compará la superficie y los límites con el plano de mensura. Si no coinciden, llamá a un agrimensor.',
  },
  {
    title: 'No señes sin escribano',
    text: 'Estudia el título, las deudas de contribución y si hay alguien ocupándolo, antes de que entregues plata.',
  },
]

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { locale } = useI18n({ useScope: 'global' })
const key = computed(() => String(route.params.key ?? ''))
const sequenceTo = (other: string) => localePath(landPath(other))
const sequence = useListingNeighbors({ feeds: [FEED], key: () => key.value, to: sequenceTo })

const { data, error, pending, refresh } = await useAsyncData<LandDetailResponse>(
  () => `land-${key.value}`,
  () => $fetch<LandDetailResponse>(`/api/land/ficha/${encodeURIComponent(key.value)}`)
)
const missing = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404
})
const goneZone = computed(() => landGoneZone(error.value))
if (missing.value && import.meta.server) {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
} else usePageUnavailable(!data.value)

// `null` cuando el aviso ya no está, nunca `data.value!`: una lectura ansiosa convierte el 404 en un 500.
const land = computed(() => data.value?.land ?? null)
const title = computed(() => (land.value ? landDetailTitle(land.value) : 'Terreno en venta'))
const price = computed(() =>
  land.value ? landPriceText(land.value.price) : { main: '', note: '' }
)
const notes = computed(() => (land.value ? landPriceNotes(land.value) : { note: '', unit: '' }))
const warnings = computed(() => (land.value ? landWarnings(land.value) : []))
const reasons = computed(() => (land.value ? landReasonMarks(land.value) : []))
const photos = computed(() => (land.value ? landPhotoRefs(land.value) : []))
const history = computed(() => land.value && landPriceSeries(land.value))
const sellerKind = computed(() => {
  const card = land.value
  if (!card) return ''
  // The declared owner is said last in the list, and says more than «particular».
  return LAND_SELLERS.findLast(({ is }) => is(card))?.label ?? ''
})
const mostTax = computed(() => ((land.value?.price.usd ?? 0) * ITP_BUYER_RATE) / 100)
const day = (value: string) => formatIsoDay(value, locale.value)
const searchOf = (query: Record<string, string>) => ({ path: localePath(LAND_PATH), query })

const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
const mapOpen = ref(false)
const spot = computed(() => land.value && landSpot(land.value, data.value?.zone ?? null))
const pins = computed(() =>
  land.value && spot.value?.kind === 'point'
    ? [
        {
          id: land.value.key,
          origin: FEED,
          name: title.value,
          dept: land.value.department,
          locality: land.value.place,
          address: land.value.address,
          phone: '',
          hours: '',
          lat: spot.value.lat,
          lng: spot.value.lng,
          mapUrl: '',
          source: land.value.source,
        },
      ]
    : []
)
const areas = computed(() =>
  spot.value?.kind === 'zone'
    ? [
        {
          id: spot.value.zone.key,
          lat: spot.value.lat,
          lng: spot.value.lng,
          count: spot.value.zone.adverts,
          label: spot.value.zone.place,
        },
      ]
    : []
)
// Con anterior y siguiente la página es la misma con otra clave: el mapa del anterior no queda abierto.
watch(key, () => {
  mapOpen.value = false
})

const sections = computed(() => {
  const card = land.value
  if (!card || !data.value) return []
  const compare = landComparison(card)
  return listingSections([
    { href: '#descripcion', label: 'Descripción', icon: 'mdi-text-box-outline' },
    {
      href: '#precio',
      label: 'Precio',
      icon: 'mdi-scale-balance',
      note: compare ? landGapText(compare) : 'Sin con qué compararlo',
    },
    card.rent && {
      href: '#construir',
      label: 'Construir y alquilar',
      icon: 'mdi-home-plus-outline',
      note: 'Hasta cuánto conviene gastar en la obra',
    },
    card.growth && {
      href: '#lugar',
      label: 'El lugar',
      icon: 'mdi-home-group',
      note: 'Qué dicen el censo y Catastro',
    },
    {
      href: '#mapas-oficiales',
      label: 'Suelo e inundación',
      icon: 'mdi-waves',
      note: 'Qué dicen los mapas del Estado',
    },
    { href: '#ubicacion', label: 'Ubicación', icon: 'mdi-map-marker-outline' },
    history.value && {
      href: '#historial',
      label: 'Historial',
      icon: 'mdi-chart-line',
      note: 'Los precios que fue pidiendo',
    },
    data.value.twins.length && {
      href: '#repetidos',
      label: 'Avisos repetidos',
      icon: 'mdi-content-copy',
    },
    data.value.nearby.length && {
      href: '#cerca',
      label: 'En la zona',
      icon: 'mdi-terrain',
    },
    {
      href: '#antes-de-comprar',
      label: 'Antes de comprar',
      icon: 'mdi-clipboard-check-outline',
      note: 'Qué pedir y a quién',
    },
    { href: '#impuestos', label: 'Impuestos', icon: 'mdi-cash-multiple' },
  ])
})

const saved = useListingMarks(LISTING_SAVED_PREFIX + FEED, LISTING_SAVED_LIMITS)
const hidden = useListingMarks(LISTING_HIDDEN_PREFIX + FEED, LISTING_HIDDEN_LIMITS)
const undo = useUndo()
const isSaved = computed(() => saved.has(key.value))
const isHidden = computed(() => hidden.has(key.value))
function toggleSaved() {
  if (isSaved.value) saved.remove(key.value)
  else if (land.value) saved.add(landListingMark(land.value))
}
function toggleHidden() {
  const card = land.value
  if (isHidden.value || !card) return hidden.remove(key.value)
  hidden.add(landListingMark(card))
  undo.offer({
    text: 'No aparece más en tus búsquedas',
    undo: () => hidden.remove(card.key),
  })
}

/** The entry before this one in the tab is a search: «back» returns it with its list and its height. */
const cameFromSearch = ref(false)
const readOrigin = () => {
  cameFromSearch.value = landIsSearch((window.history.state as { back?: unknown } | null)?.back)
}
onMounted(readOrigin)
watch(key, readOrigin, { flush: 'post' })
function onSequenceClick(event: MouseEvent) {
  const plain = !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0
  const target = event.target instanceof Element ? event.target : null
  if (!plain || !cameFromSearch.value) return
  if (!target?.closest('[data-testid="listing-sequence-back"]')) return
  event.preventDefault()
  event.stopPropagation()
  router.back()
}

const priceEl = ref<HTMLElement | null>(null)
const actionsEl = ref<HTMLElement | null>(null)

const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
  { title: 'Terrenos', to: localePath(LAND_PATH) },
  { title: land.value ? 'Aviso' : 'Ficha' },
])

const { canonicalUrl } = usePageSeo(() => {
  const advert = land.value
  const path = landPath(key.value)
  const name = advert ? landSeoTitle(advert) : 'Terreno en venta en Uruguay'
  return {
    path,
    title: name,
    description: advert
      ? landSeoDescription(advert)
      : 'Aviso de un terreno en venta en Uruguay, con su precio, su zona y sus datos.',
    parents: [
      { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
      { label: 'Terrenos', path: LAND_PATH },
    ],
    type: 'website',
    card: { title: name, subtitle: price.value.main || undefined, tag: 'TERRENOS' },
    // An advert leaves within weeks: the page helps to decide, it does not belong in the index.
    robots: 'noindex, follow',
    graph: advert
      ? [
          landListingNode(
            advert,
            `https://cambio-uruguay.com${path}`,
            photos.value.map(({ url }) => url)
          ),
        ]
      : [],
  }
})
</script>

<style scoped>
/* One set of distances, like the other sheets: 8 px inside a group, 24 px between groups, and a hairline with
   the block gap on each side between sections. */
@layer vuetify-overrides.cu-reset {
  :where(.land-page) :where(h1, h2, p, dl, dd) {
    margin: 0;
  }
}
.land-page__hero {
  display: grid;
  gap: var(--cu-space-5);
}
.land-page__media,
.land-page__summary {
  min-width: 0;
}
.land-page__summary {
  display: grid;
  gap: var(--cu-space-5);
  align-content: start;
}
.land-page__group {
  display: grid;
  gap: var(--cu-space-2);
}
.land-page__price {
  display: grid;
  gap: var(--cu-space-1);
}
.land-page__fine {
  font-size: var(--cu-font-list);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.land-page__reasons {
  display: grid;
  gap: var(--cu-space-3);
}
.land-page__reasons li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--cu-space-2);
}
.land-page__reasons .v-icon {
  margin-top: 2px;
  color: var(--cu-success-ink);
}
.land-page__reasons p {
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.land-page__seller {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-3) var(--cu-space-5);
}
.land-page__seller dt {
  font-size: var(--cu-font-label);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.land-page__seller dd {
  font-size: var(--cu-font-list);
  font-weight: 600;
  overflow-wrap: anywhere;
}
.land-page__nav {
  margin-top: var(--cu-block-gap);
}
.land-page__section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
  margin-top: var(--cu-block-gap);
  padding-top: var(--cu-block-gap);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.land-page__section:first-child {
  margin-top: 0;
  border-top: 0;
}
/* A button is as wide as its label, not as the grid. */
.land-page__section > .v-btn {
  justify-self: start;
}
.land-page__section > p {
  max-width: var(--cu-measure);
}
.land-page__more {
  margin-top: var(--cu-block-gap);
}
.land-page__map {
  height: 360px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--cu-radius-md);
}
.land-page__links a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
}
.land-page__provenance {
  display: grid;
  gap: var(--cu-space-1);
  margin-top: var(--cu-section-gap);
}
@media (min-width: 960px) {
  .land-page__hero {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: var(--cu-space-6);
  }
  /* The photos stay while the facts beside them are read. */
  .land-page__media {
    position: sticky;
    top: 80px;
    align-self: start;
  }
}
</style>
