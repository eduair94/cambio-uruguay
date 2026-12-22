<template>
  <div class="location-page">
    <VContainer class="py-6">
      <VBreadcrumbs class="px-0 pb-2" :items="breadcrumbs" />

      <header class="mb-6">
        <h1 class="text-h5 text-md-h4 font-weight-bold mb-2">
          {{ detail.brandName }}{{ address ? `, ${address}` : '' }}
        </h1>
        <div class="d-flex flex-wrap align-center ga-2 mb-3">
          <VChip
            v-for="cat in categoryChips"
            :key="cat.label"
            :to="cat.to"
            size="small"
            variant="tonal"
            color="primary"
          >
            {{ cat.label }}
          </VChip>
          <span v-if="ratingText" class="text-body-2">
            <VIcon icon="mdi-star" size="small" color="amber-darken-2" aria-hidden="true" />
            {{ ratingText }}
            {{ detail.rating === detail.brandRating ? 'promedio de la marca' : 'este local' }}
          </span>
          <span class="text-body-2 text-medium-emphasis">
            {{ detail.offers.length === 1 ? '1 banco' : `${detail.offers.length} bancos` }} con
            descuento
          </span>
        </div>
        <p v-if="info?.summary" class="text-body-1 mt-0 mb-2 location-page__prose">
          {{ info.summary }}
        </p>
        <p class="text-body-2 text-medium-emphasis mt-0 mb-0 location-page__prose">
          {{ brandLocationsLine(detail.brandLocations, detail.brandName) }}
          <NuxtLink v-if="brandHref" :to="brandHref" class="cu-link">
            Ver la marca y todos sus locales
          </NuxtLink>
          <NuxtLink v-else-if="brandOnMap" :to="brandOnMap" rel="nofollow" class="cu-link">
            Ver los {{ detail.brandLocations }} en el mapa
          </NuxtLink>
        </p>
      </header>

      <!-- Dónde queda. El catálogo publica el punto, no la dirección: la dirección es la que Google
           ubica en ese punto, y la página lo dice. -->
      <section class="mb-8" aria-labelledby="location-where-title">
        <h2 id="location-where-title" class="text-h6 font-weight-bold mb-2">Dónde queda</h2>
        <div class="d-flex flex-wrap align-center ga-3 mb-3">
          <div class="text-body-1">
            <VIcon icon="mdi-map-marker-outline" size="small" class="mr-1" aria-hidden="true" />
            <template v-if="address">
              {{ address }}
              <div class="text-caption text-medium-emphasis">{{ addressNote }}</div>
            </template>
            <template v-else>
              Coordenadas {{ coordsLabel(detail.lat, detail.lng) }}
              <div class="text-caption text-medium-emphasis">
                El catálogo publica la ubicación del local, no su dirección postal.
              </div>
            </template>
          </div>
          <div class="cu-actions cu-trail">
            <VBtn
              :href="directionsUrl(detail.lat, detail.lng)"
              target="_blank"
              rel="noopener"
              color="primary"
              class="text-none"
              prepend-icon="mdi-directions"
            >
              Cómo llegar
            </VBtn>
            <VBtn
              :href="place.mapsUrl"
              target="_blank"
              rel="noopener"
              variant="outlined"
              class="text-none"
              prepend-icon="mdi-google-maps"
            >
              {{ place.mapsKind === 'listing' ? 'Ver en Google Maps' : 'Buscar en Google Maps' }}
            </VBtn>
          </div>
        </div>
        <ClientOnly>
          <LocationsMap
            :branches="branches"
            height="40vh"
            :zoom="16"
            :center="[detail.lat, detail.lng]"
            :highlight-id="detail.locationId"
            :popup-for="popupFor"
          />
          <template #fallback>
            <LoadingState
              label="Cargando el mapa del local"
              variant="skeleton"
              type="image"
              min-height="40vh"
            />
          </template>
        </ClientOnly>
      </section>

      <LocationDetailPlace :place="place" :info="info" :name="detail.brandName" class="mb-8" />

      <BrandDetailAbout :info="info" :name="detail.brandName" class="mb-8" />

      <section class="mb-8" aria-labelledby="location-issuers-title">
        <h2 id="location-issuers-title" class="text-h6 font-weight-bold mb-3">
          Qué tarjetas tienen descuento en {{ detail.brandName }}
        </h2>
        <VAlert type="info" density="compact" class="mb-3">
          El descuento es de la marca: el catálogo no lo publica local por local. Confirmá en el
          local antes de pagar.
        </VAlert>
        <BrandDetailIssuerTable :offers="detail.offers" />
      </section>

      <BrandDetailHowToDecide
        :name="detail.brandName"
        :has-info="!!info"
        :rating="ratingText"
        class="mb-8"
      />

      <LocationDetailNearby :items="detail.nearby" class="mb-8" />

      <h2 class="text-h6 font-weight-bold mb-2">Seguir buscando</h2>
      <div class="d-flex flex-wrap ga-3 mb-6">
        <NuxtLink v-if="brandHref" :to="brandHref" class="cu-link">
          Todos los locales de {{ detail.brandName }}
        </NuxtLink>
        <NuxtLink v-else-if="brandOnMap" :to="brandOnMap" rel="nofollow" class="cu-link">
          Todos los locales de {{ detail.brandName }}
        </NuxtLink>
        <NuxtLink :to="localePath('/descuentos-con-tarjeta-uruguay')" class="cu-link">
          Mapa de descuentos con tus tarjetas
        </NuxtLink>
        <NuxtLink :to="localePath('/descuentos-con-tarjeta-uruguay/cerca-de-mi')" class="cu-link">
          ¿Tengo descuento acá? (con tu ubicación)
        </NuxtLink>
      </div>

      <p class="text-caption text-medium-emphasis mt-6">
        Datos del catálogo público de descuentos, leídos
        {{ detail.source === 'snapshot' ? 'de la última copia guardada' : 'en vivo' }}. El texto de
        cada beneficio es el que publica el emisor; las condiciones las fija él y pueden cambiar sin
        aviso.
      </p>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { categoryPageForCategory } from '~/utils/bankosPages'
import {
  approximateHasStreet,
  bankosLocationUrl,
  bankosShareImage,
  locationPageDescription,
  locationPageJsonLd,
  locationPageTitle,
  type LocationAddress,
} from '~/utils/bankosSeo'
import {
  BANKOS_LOCATION_ID_RE,
  BANKOS_HUB_PATH,
  bankosBrandPath,
  coordsLabel,
  directionsUrl,
  ratingLabel,
  sanitizeBrandInfo,
  type BrandIssuerOffer,
} from '~/utils/bankosBrandDetail'
import BrandDetailAbout from '~/components/bankos/BrandDetailAbout.vue'
import BrandDetailIssuerTable from '~/components/bankos/BrandDetailIssuerTable.vue'
import BrandDetailHowToDecide from '~/components/bankos/BrandDetailHowToDecide.vue'
import LocationDetailNearby from '~/components/bankos/LocationDetailNearby.vue'
import LocationDetailPlace from '~/components/bankos/LocationDetailPlace.vue'
import {
  brandLocationsLine,
  buildLocationPlace,
  type LocationPlace,
} from '~/utils/bankosLocationPlace'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

interface LocationDetail {
  locationId: string
  brandId: string
  brandName: string
  brandSlug: string | null
  categories: string[]
  rating: number | null
  brandRating: number | null
  lat: number
  lng: number
  brandLocations: number
  offers: BrandIssuerOffer[]
  address: string | null
  /** La dirección que se muestra: la del comercio (marca de un local) o la aproximada. */
  displayAddress?: LocationAddress | null
  /** La ficha de la marca, embebida por la ruta. */
  info?: unknown
  /** Lo decide la ruta con `locationPageIndexable`, la misma regla que el sitemap. */
  indexable?: boolean
  /** Ficha de Google Maps, opiniones, horario, sitio y la ficha oficial del emisor. */
  place?: LocationPlace
  nearby: Array<{
    brandId: string
    name: string
    slug: string | null
    locationId: string
    distanceM: number
    rating: number | null
    categories: string[]
    banks: Array<{ bankId: string; bankName: string; color: string }>
  }>
  source: string
  generatedAt: string | null
}

// Explícito y perezoso: components/map/ no se auto-importa y Leaflet no va en el primer pintado.
const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))

// El 404 se decide en `validate`, ANTES del setup (ver la página de marca: un createError dentro
// del setup servía 200 con la plantilla vacía). La forma del id se filtra primero para no gastar
// una lectura del catálogo por cada URL basura.
definePageMeta({
  validate: async route => {
    const id = String(route.params.local ?? '')
    if (!/^[\p{L}\p{N}][^\s/?#\\,\p{Cc}]{0,119}$/u.test(id)) return false
    try {
      await $fetch(`/api/bankos/location/${encodeURIComponent(id)}`)
      return true
    } catch {
      return false
    }
  },
})

const route = useRoute()
const localePath = useLocalePath()
const id = computed(() => String(route.params.local ?? ''))

const { data, error } = await useFetch<LocationDetail>(
  () => `/api/bankos/location/${encodeURIComponent(id.value)}`,
  { key: `bankos-local-${id.value}` }
)
if (error.value || !data.value || !BANKOS_LOCATION_ID_RE.test(id.value)) {
  throw createError({ statusCode: 404, statusMessage: 'Local no encontrado', fatal: true })
}
const detail = computed(() => data.value as LocationDetail)

// La ficha del comercio (resumen, fotos con su fuente) viaja en la misma respuesta: la ruta la
// necesita igual para decidir si la página se indexa. Opcional: sin ella la página sigue.
const info = computed(() => sanitizeBrandInfo(detail.value.info))

// Una respuesta vieja (de antes de `place`, en la caché de Cloudflare) igual tiene su enlace a Maps.
const place = computed<LocationPlace>(
  () =>
    detail.value.place ??
    buildLocationPlace({
      name: detail.value.brandName,
      lat: detail.value.lat,
      lng: detail.value.lng,
      point: {},
    })
)

/**
 * La dirección que publica el propio comercio sólo vale para una marca de UN local (en una cadena
 * es la de la casa central); si no, la aproximada que calcula el servidor desde el punto. La elige
 * la ruta con `resolveLocationAddress` (utils/bankosSeo.ts), la misma función que usa el sitemap.
 */
const displayAddress = computed<LocationAddress | null>(
  () =>
    detail.value.displayAddress ??
    (detail.value.address ? { text: detail.value.address, approximate: true } : null)
)
const address = computed(() => displayAddress.value?.text ?? null)
const addressNote = computed(() => {
  if (displayAddress.value && !displayAddress.value.approximate)
    return 'Dirección que publica el comercio.'
  // «Salto», «Ciudad de la Costa, Canelones»: Google no dio calle para ese punto, y la nota no puede
  // hablar de «la calle» debajo de un nombre de ciudad (21/12/2026).
  if (!approximateHasStreet(address.value))
    return 'Zona aproximada: Google no encontró la calle de este punto del catálogo. Confirmá la dirección con el comercio.'
  return 'Dirección aproximada: la calle que Google ubica en el punto del catálogo.'
})
const ratingText = computed(() => ratingLabel(detail.value.rating))

const brandHref = computed(() =>
  detail.value.brandSlug ? localePath(bankosBrandPath(detail.value.brandSlug)) : null
)
/**
 * Los otros locales de una marca SIN página propia (menos de 4 locales y un solo emisor: la gran
 * mayoría). La ficha decía «Uno de los 3 locales de Damen» y no había cómo ver los otros dos: el
 * mapa buscando el nombre muestra justo esos locales. nofollow: es una búsqueda, no una página.
 */
const brandOnMap = computed(() =>
  !brandHref.value && detail.value.brandLocations > 1
    ? localePath({ path: BANKOS_HUB_PATH, query: { q: detail.value.brandName } })
    : null
)

const rubroPath = (slug: string) => localePath(`/descuentos-con-tarjeta-uruguay/rubro/${slug}`)

/** Los rubros de arriba llevan a su página: sin enlace parecían un botón que no respondía. */
const categoryChips = computed(() =>
  detail.value.categories.slice(0, 3).map(label => {
    const page = categoryPageForCategory(label)
    return { label, to: page ? rubroPath(page.slug) : undefined }
  })
)

/** La página del rubro de la marca, si existe (migas visibles y del JSON-LD). */
const rubroPage = computed(() => {
  const page = categoryPageForCategory(detail.value.categories[0] || '')
  return page ? { label: page.label, slug: page.slug } : null
})

// Las mismas migas que el JSON-LD: Inicio › Descuentos con tarjeta › Rubro › Marca › Local.
const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Descuentos con tarjeta', to: localePath('/descuentos-con-tarjeta-uruguay') },
  ...(rubroPage.value
    ? [
        {
          title: rubroPage.value.label,
          to: rubroPath(rubroPage.value.slug),
        },
      ]
    : []),
  ...(brandHref.value
    ? [
        { title: detail.value.brandName, to: brandHref.value },
        { title: address.value || 'Local', disabled: true },
      ]
    : [{ title: detail.value.brandName, disabled: true }]),
])

const branches = computed(() => [
  {
    origin: detail.value.brandId,
    id: detail.value.locationId,
    name: detail.value.brandName,
    dept: '',
    locality: '',
    address: address.value || '',
    phone: '',
    hours: '',
    lat: detail.value.lat,
    lng: detail.value.lng,
    mapUrl: directionsUrl(detail.value.lat, detail.value.lng),
    source: 'bankos',
  },
])

const esc = (s: string) =>
  String(s).replace(
    /[&<>"]/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
  )
const popupFor = (b: { name: string; address: string; lat: number; lng: number }) =>
  `<strong>${esc(b.name)}</strong>` +
  (b.address ? `<br>${esc(b.address)}` : '') +
  `<br><a href="${esc(directionsUrl(b.lat, b.lng))}" target="_blank" rel="noopener">Cómo llegar →</a>`

// SEO. ~4.900 locales serían, casi todos, la página de su marca con otra coordenada. Se indexa SÓLO
// el local con contenido propio: su marca tiene ficha aceptada (qué es, con fuente) y el local tiene
// dirección. Lo decide la ruta con `locationPageIndexable` (utils/bankosSeo.ts), la MISMA función
// con la que el sitemap elige qué locales manda, así que una URL del sitemap nunca dice `noindex`.
// El resto queda `noindex, follow`: sirve a quien llega desde el mapa y pasa sus enlaces. La
// canónica es la propia URL (no la de la marca: el contenido no es el mismo).
const indexable = computed(() => detail.value.indexable === true)
const seoInput = computed(() => ({
  brandName: detail.value.brandName,
  offers: detail.value.offers,
  address: displayAddress.value,
}))
const title = computed(() => locationPageTitle(seoInput.value))
const description = computed(() => locationPageDescription(seoInput.value))
const canonical = computed(() => bankosLocationUrl(detail.value.locationId))
const shareImage = computed(() => bankosShareImage(info.value?.images))

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonical,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
  robots: () => (indexable.value ? ROBOTS_INDEXABLE : 'noindex, follow'),
})
// La foto del sitio del comercio pisa la tarjeta generada (mismo patrón que la página de la marca).
useHead(
  () => ({
    meta: shareImage.value
      ? [
          { property: 'og:image', content: shareImage.value },
          { name: 'twitter:image', content: shareImage.value },
          { name: 'twitter:image:src', content: shareImage.value },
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
// El local como LocalBusiness del subtipo de su rubro, con `geo` y la dirección honesta (una
// aproximada declara sólo localidad, departamento y país: la calle exacta sería precisión falsa) y
// su marca como `parentOrganization`. Sin `aggregateRating`: la nota del catálogo no trae conteo.
useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: [
    {
      type: 'application/ld+json',
      key: 'bankos-location-schema',
      innerHTML: JSON.stringify(
        locationPageJsonLd({
          locationId: detail.value.locationId,
          brandName: detail.value.brandName,
          brandSlug: detail.value.brandSlug,
          categories: detail.value.categories,
          rubro: rubroPage.value,
          summary: info.value?.summary,
          images: info.value?.images,
          lat: detail.value.lat,
          lng: detail.value.lng,
          address: displayAddress.value,
        })
      ),
    },
  ],
}))
</script>

<style scoped>
.location-page__prose {
  max-width: 68ch;
}
</style>
