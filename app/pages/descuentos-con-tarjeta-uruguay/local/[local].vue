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
            v-for="cat in detail.categories.slice(0, 3)"
            :key="cat"
            size="small"
            variant="tonal"
            color="primary"
          >
            {{ cat }}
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
          Uno de
          {{
            detail.brandLocations === 1 ? 'el único local' : `los ${detail.brandLocations} locales`
          }}
          de {{ detail.brandName }} en el mapa de descuentos con tarjeta.
          <NuxtLink v-if="brandHref" :to="brandHref" class="cu-link">
            Ver la marca y todos sus locales
          </NuxtLink>
        </p>
      </header>

      <!-- Dónde queda. El catálogo publica el punto, no la dirección: la dirección es la que Google
           ubica en ese punto, y la página lo dice. -->
      <section class="mb-8" aria-labelledby="location-where-title">
        <h2 id="location-where-title" class="text-h6 font-weight-bold mb-2">Dónde queda</h2>
        <div class="d-flex flex-wrap align-center ga-3 mb-3">
          <div class="text-body-1">
            <VIcon icon="mdi-map-marker-outline" size="small" aria-hidden="true" />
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
          <VBtn
            :href="directionsUrl(detail.lat, detail.lng)"
            target="_blank"
            rel="noopener"
            color="primary"
            class="text-none cu-trail"
            prepend-icon="mdi-directions"
          >
            Cómo llegar
          </VBtn>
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

      <BrandDetailAbout :info="info" :name="detail.brandName" class="mb-8" />

      <section class="mb-8" aria-labelledby="location-issuers-title">
        <h2 id="location-issuers-title" class="text-h6 font-weight-bold mb-1">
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
import {
  BANKOS_LOCATION_ID_RE,
  bankosBrandPath,
  bankosLocationPath,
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
    if (!/^[A-Z0-9][\w.-]{0,119}$/i.test(id)) return false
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

// La ficha del comercio (resumen, fotos con su fuente). Opcional: sin ella la página sigue.
const { data: infoRaw } = await useFetch<unknown>(
  () => `/api/bankos/brand-info/${encodeURIComponent(detail.value.brandId)}`,
  { key: `bankos-brand-info-${detail.value.brandId}`, timeout: 4000, default: () => null }
)
const info = computed(() => sanitizeBrandInfo(infoRaw.value))

/**
 * La dirección que publica el propio comercio sólo vale para una marca de UN local (en una cadena
 * es la de la casa central); si no, la aproximada que calcula el servidor desde el punto.
 */
const address = computed(() =>
  detail.value.brandLocations === 1 && info.value?.address
    ? info.value.address
    : detail.value.address
)
const addressNote = computed(() =>
  detail.value.brandLocations === 1 && info.value?.address
    ? 'Dirección que publica el comercio.'
    : 'Dirección aproximada: la calle que Google ubica en el punto del catálogo.'
)
const ratingText = computed(() => ratingLabel(detail.value.rating))

const brandHref = computed(() =>
  detail.value.brandSlug ? localePath(bankosBrandPath(detail.value.brandSlug)) : null
)

const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Descuentos con tarjeta', to: localePath('/descuentos-con-tarjeta-uruguay') },
  ...(brandHref.value
    ? [{ title: detail.value.brandName, to: brandHref.value }]
    : [{ title: detail.value.brandName, disabled: true }]),
  ...(brandHref.value ? [{ title: 'Local', disabled: true }] : []),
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

// SEO: ~4.900 locales serían páginas delgadas casi iguales a la de su marca. Se sirven para quien
// llega desde el mapa o la página de la marca, con `noindex, follow` y fuera del sitemap; la
// canónica es la propia URL (no la de la marca: el contenido no es el mismo).
const title = computed(
  () => `${detail.value.brandName}: descuentos con tarjeta en este local | Cambio Uruguay`
)
const description = computed(() => {
  const d = detail.value
  const banks = d.offers.map(o => o.bankName).join(', ')
  return `Qué tarjetas tienen descuento en ${d.brandName}${d.address ? ` (${d.address})` : ''}: ${banks}. Cómo llegar y otros descuentos a menos de 1 km.`
})
const canonical = computed(
  () => `https://cambio-uruguay.com${bankosLocationPath(detail.value.locationId)}`
)

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  robots: 'noindex, follow',
})
useHead(() => ({ link: [{ rel: 'canonical', href: canonical.value }] }))
</script>

<style scoped>
.location-page__prose {
  max-width: 68ch;
}
.cu-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
}
.cu-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
</style>
