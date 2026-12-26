<template>
  <VContainer class="cu-prose py-6 py-md-10">
    <RentalsFamilyHeader :trail="crumbTrail" :title="data ? heading : failureTitle">
      <template #share><ShareButtons corner /></template>
      <template v-if="data" #default>
        <p>{{ glueAmounts(intro) }}</p>
        <p v-if="dataDate" class="text-body-2 text-medium-emphasis">
          Precios pedidos en avisos vigentes, actualizados el {{ dataDate }}. No son precios de
          contratos firmados.
        </p>
        <VAlert v-if="!data.indexable" type="info" variant="outlined" density="compact">
          Todavía hay pocos avisos o datos recientes de este barrio para publicar precios firmes.
        </VAlert>
      </template>
    </RentalsFamilyHeader>

    <VBtn v-if="!data" color="primary" :to="localePath(RENTALS_PATH)">
      Ir al directorio de alquileres
    </VBtn>

    <template v-else>
      <!-- Sólo en un barrio indexable: con pocos datos la página ya avisa que no promete cifras. -->
      <MarketTrendVerdict
        v-if="data.indexable"
        :doc="trendData?.trend"
        :eyebrow="`Alquileres en ${data.neighborhood} · todas las viviendas`"
        class="mb-8"
      />

      <section v-for="group in tables" :key="group.type" class="mb-8">
        <h2 class="cu-block-title mb-4">{{ group.title }}</h2>
        <div class="barrio-table">
          <VTable class="cu-mobile-cards" density="compact">
            <caption class="text-left text-body-2 text-medium-emphasis pb-2">
              Mediana y rango del 50 % central de lo que se pide por mes, en pesos uruguayos. El
              alquiler no incluye gastos comunes; el total mensual los suma.
            </caption>
            <thead>
              <tr>
                <th scope="col">Dormitorios</th>
                <th scope="col">Mediana</th>
                <th scope="col">Rango (p25–p75)</th>
                <th scope="col">Gastos comunes</th>
                <th scope="col">Total mensual</th>
                <th scope="col">$/m²</th>
                <th scope="col">Avisos</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="cell in group.cells" :key="cell.bedrooms">
                <td data-label="">
                  <NuxtLink
                    :to="
                      rentalBarrioDirectoryPath(
                        data.department,
                        data.neighborhood,
                        cell.bedrooms,
                        group.type
                      )
                    "
                  >
                    {{ BEDROOM_LABEL[cell.bedrooms] }}
                  </NuxtLink>
                </td>
                <td data-label="Mediana">{{ formatUyu(cell.prices.rent.median) }}</td>
                <td data-label="Rango (p25–p75)">
                  {{
                    cell.prices.rent.p25 === null || cell.prices.rent.p75 === null
                      ? '—'
                      : `${formatUyu(cell.prices.rent.p25)} – ${formatUyu(cell.prices.rent.p75)}`
                  }}
                </td>
                <td data-label="Gastos comunes">
                  {{ formatUyu(cell.prices.commonExpenses.median) }}
                </td>
                <td data-label="Total mensual">{{ formatUyu(cell.prices.monthlyTotal.median) }}</td>
                <td data-label="$/m²">{{ formatUyu(cell.prices.builtSquareMeter.median) }}</td>
                <td data-label="Avisos">{{ cell.prices.rent.count }}</td>
              </tr>
            </tbody>
          </VTable>
        </div>
      </section>

      <section v-if="ineCopy" class="mb-8" data-testid="barrio-ine-rent">
        <h2 class="cu-block-title mb-2">{{ ineCopy.heading }}</h2>
        <p class="text-body-1 mb-2">{{ glueAmounts(ineCopy.lead) }}</p>
        <p class="text-body-2 text-medium-emphasis">
          {{ ineCopy.notes.join(' ') }}
          <a :href="INE_RENT_SERIES_URL" target="_blank" rel="noopener noreferrer">
            Series del INE</a
          >
        </p>
      </section>

      <p v-if="rankSentence" class="text-body-1 mb-8">
        {{ rankSentence }}
        <NuxtLink :to="localePath('/barrios-alquileres-uruguay')">Comparar barrios</NuxtLink>
      </p>

      <section v-if="data.listings.length" class="mb-8">
        <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
          <h2 class="cu-block-title mb-0">Avisos recientes en {{ data.neighborhood }}</h2>
          <VBtn variant="text" class="cu-btn-flush" :to="data.directoryPath">
            Ver todos en el directorio
          </VBtn>
        </div>
        <!-- Sólo viviendas cuya ficha es indexable (server/utils/rentalBarrio.ts), una tarjeta por
             vivienda, con foto y con alquiler + gastos comunes = total de UN aviso: la página del
             barrio es una página de entrada y antes enlazaba seis avisos de Facebook sin gastos
             comunes, todos `noindex`. -->
        <div class="cu-listing-grid">
          <VCard
            v-for="listing in recentListings"
            :key="listing.key"
            :to="rentalPropertyPath(listing.key)"
            variant="outlined"
            class="barrio-listing"
          >
            <!-- Decorativa: el título del aviso ya es el texto de este mismo enlace. -->
            <img
              v-if="listing.image && !failedPhotos.has(listing.key)"
              :src="smallPhotoFailed.has(listing.key) ? listing.image : cardPhotoUrl(listing.image)"
              alt=""
              class="barrio-listing__photo"
              width="320"
              height="200"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              @error="onListingPhotoError(listing.key, listing.image)"
            />
            <div class="pa-4">
              <p class="barrio-listing-title text-body-1 font-weight-medium mb-2">
                {{ listing.title || 'Vivienda en alquiler' }}
              </p>
              <p class="text-h6 mb-0">{{ rentalMoney(listing.price, listing.currency) }}</p>
              <p class="text-body-2 mt-3 mb-1">{{ rentalBarrioCardCost(listing) }}</p>
              <p class="text-body-2 text-medium-emphasis mb-0">
                {{ listingFacts(listing) }}
              </p>
            </div>
          </VCard>
        </div>
      </section>
      <div v-else class="mb-8">
        <VBtn variant="tonal" color="primary" :to="data.directoryPath">
          Ver los avisos de {{ data.neighborhood }} en el directorio
        </VBtn>
      </div>

      <div v-if="officialZone" class="mb-8">
        <RentalsZoneServicesPanel :zone="officialZone" hide-evidence />
      </div>

      <section v-if="data.similar.length" class="mb-8">
        <h2 class="cu-block-title mb-1">Barrios con precios parecidos</h2>
        <p class="text-body-2 text-medium-emphasis mb-2">
          {{ rentalBarrioChipCaption(data.rank?.bedrooms ?? 'any') }}
        </p>
        <div class="d-flex flex-wrap ga-2">
          <VChip
            v-for="item in data.similar"
            :key="item.path"
            :to="localePath(item.path)"
            variant="outlined"
          >
            {{ item.neighborhood
            }}<template v-if="item.median !== null">&nbsp;· {{ formatUyu(item.median) }}</template>
          </VChip>
        </div>
      </section>

      <section v-if="data.largest.length" class="mb-8">
        <h2 class="cu-block-title mb-1">Barrios de {{ data.department }} con más avisos</h2>
        <p class="text-body-2 text-medium-emphasis mb-2">{{ rentalBarrioChipCaption('any') }}</p>
        <div class="d-flex flex-wrap ga-2">
          <VChip
            v-for="item in data.largest"
            :key="item.path"
            :to="localePath(item.path)"
            variant="outlined"
          >
            {{ item.neighborhood
            }}<template v-if="item.median !== null">&nbsp;· {{ formatUyu(item.median) }}</template>
          </VChip>
        </div>
      </section>

      <section class="mb-8">
        <h2 class="cu-block-title mb-2">Antes de alquilar</h2>
        <ul class="barrio-guides">
          <li v-for="guide in GUIDES" :key="guide.to">
            <NuxtLink :to="localePath(guide.to)">{{ guide.label }}</NuxtLink>
          </li>
        </ul>
      </section>

      <FaqSection :items="faq" heading="Preguntas frecuentes" :expanded="true" />

      <AssistantCta topic="hogar" class="mt-6" />
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import { cardPhotoUrl } from '~/utils/photoSizes'
import RentalsFamilyHeader from '~/components/rentals/FamilyHeader.vue'
import { useRentalFamilyCrumbs } from '~/composables/useRentalFamilyCrumbs'
import { glueAmounts } from '~/utils/ogCardText'
import { rentalCrumbsSchema, type RentalCrumb } from '~/utils/rentalFamily'
import type { RentalBarrioListing, RentalBarrioResponse } from '~/server/utils/rentalBarrio'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  RENTAL_BARRIO_LISTINGS,
  rentalBarrioDirectoryPath,
  type RentalBarrioCell,
} from '~/utils/rentalBarrio'
import {
  BEDROOM_LABEL,
  formatUyu,
  INE_RENT_SERIES_URL,
  rentalBarrioCardCost,
  rentalBarrioChipCaption,
  rentalBarrioDate,
  rentalBarrioDescription,
  rentalBarrioFaq,
  rentalBarrioIneCopy,
  rentalBarrioIntro,
  rentalBarrioPlace,
  rentalBarrioRankSentence,
  rentalBarrioTitle,
} from '~/utils/rentalBarrioCopy'
import { barrioTrendOpen, type MarketTrendPublicDoc } from '~/utils/marketTrends'
import { rentalCatalogItemList } from '~/utils/rentalCatalogSeo'
import { rentalMoney, rentalPropertyPath } from '~/utils/rentalPresentation'
import type { RentalOfficialZone } from '~/utils/rentals'
import type { RentalZonePropertyType } from '~/utils/rentalZoneTypes'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Sólo en español, como las fichas de alquiler: el contenido (barrios, avisos) es en español.
defineI18nRoute({ locales: ['es'] })
definePageMeta({
  validate: route =>
    /^[a-z0-9-]{1,80}$/.test(String(route.params.departamento)) &&
    /^[a-z0-9-]{1,80}$/.test(String(route.params.barrio)),
})

const RENTALS_PATH = '/alquileres-uruguay'
const SITE = 'https://cambio-uruguay.com'
const GUIDES = [
  { to: '/garantia-de-alquiler-uruguay', label: 'Garantías de alquiler: cuál conviene' },
  { to: '/guias/deposito-de-alquiler-uruguay', label: 'Depósito de alquiler' },
  { to: '/primer-alquiler-uruguay', label: 'Tu primer alquiler' },
  { to: '/contrato-de-alquiler-uruguay', label: 'Qué revisar antes de firmar' },
  { to: '/evolucion-precio-alquileres-uruguay', label: 'Evolución del precio de los alquileres' },
  { to: '/barrios-alquileres-uruguay', label: 'Comparar barrios' },
] as const
const TYPE_TITLE: Record<RentalZonePropertyType, string> = {
  apartamento: 'Apartamentos',
  casa: 'Casas',
}

const LISTING_TYPE: Record<string, string> = { apartamento: 'Apartamento', casa: 'Casa' }

const route = useRoute()
const localePath = useLocalePath()
const department = computed(() => String(route.params.departamento || ''))
const barrio = computed(() => String(route.params.barrio || ''))

const { data, error } = await useAsyncData<RentalBarrioResponse>(
  () => `rental-barrio-${department.value}-${barrio.value}`,
  () =>
    $fetch<RentalBarrioResponse>('/api/rentals/barrio', {
      query: { department: department.value, barrio: barrio.value },
    })
)
// The barrio's rent trend. The endpoint resolves the barrio from the same snapshot (its raw
// spellings never reach the client) and answers null for a page that is not indexable.
const { data: trendData } = await useAsyncData<{ trend: MarketTrendPublicDoc | null }>(
  () => `market-trend-barrio-${department.value}-${barrio.value}`,
  async () => {
    // Before MARKET_TRENDS_BARRIO_FROM the block does not exist (an open measurement window).
    if (!data.value?.indexable || !barrioTrendOpen()) return { trend: null }
    try {
      return await $fetch<{ trend: MarketTrendPublicDoc | null }>('/api/market-trends/barrio', {
        query: { department: department.value, barrio: barrio.value },
      })
    } catch {
      return { trend: null }
    }
  },
  { default: () => ({ trend: null }) }
)
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
if (import.meta.server && (error.value || !data.value)) {
  const event = useRequestEvent()
  if (event) {
    setResponseStatus(event, failureCode.value)
    useResponseHeader('cache-control').value = 'no-store, max-age=0'
  }
}

const heading = computed(() =>
  data.value ? rentalBarrioTitle(data.value) : 'Precios de alquiler por barrio'
)
const description = computed(() => (data.value ? rentalBarrioDescription(data.value) : ''))
const intro = computed(() => (data.value ? rentalBarrioIntro(data.value) : ''))
const rankSentence = computed(() => (data.value ? rentalBarrioRankSentence(data.value) : null))
const ineCopy = computed(() =>
  data.value?.ineRent ? rentalBarrioIneCopy(data.value.neighborhood, data.value.ineRent) : null
)
const faq = computed<FaqItem[]>(() =>
  (data.value ? rentalBarrioFaq(data.value) : []).map(item => ({
    ...item,
    answer: glueAmounts(item.answer),
  }))
)
const canonical = computed(() =>
  data.value ? `${SITE}${data.value.path}` : `${SITE}/alquiler/${department.value}/${barrio.value}`
)
const dataDate = computed(() => (data.value ? rentalBarrioDate(data.value) : null))
// Same shape the rental ficha passes; the endpoint keys on the zone code, the title on the name.
const officialZone = computed<RentalOfficialZone | null>(() =>
  data.value?.officialZoneId
    ? {
        zone: data.value.officialZoneId,
        name: data.value.neighborhood,
        department: data.value.department,
        evidence: 'name',
      }
    : null
)

// No hay página por departamento (/alquiler/<departamento> no existe): un eslabón inventado
// promete una sección que no está. Con nombre compartido el departamento va en la última miga.
const crumbTrail = computed<RentalCrumb[]>(() => [
  { title: data.value ? rentalBarrioPlace(data.value) : 'Barrio' },
])
const crumbs = useRentalFamilyCrumbs(crumbTrail)
const failureTitle = computed(() =>
  failureCode.value === 404
    ? 'No hay precios de alquiler publicados para este barrio'
    : 'No pudimos cargar los precios de este barrio'
)

const tables = computed(() => {
  const cells = data.value?.cells ?? []
  return (['apartamento', 'casa'] as const)
    .map(type => ({
      type,
      title: TYPE_TITLE[type],
      cells: cells.filter((cell: RentalBarrioCell) => cell.propertyType === type),
    }))
    .filter(group => group.cells.length > 0)
})

// A portal photo that stopped answering leaves the card with its text, not a broken image.
const failedPhotos = reactive(new Set<string>())
// The card asks for the portal's small variant (utils/photoSizes.ts); if that file is missing it
// retries the original once before giving up on the photo.
const smallPhotoFailed = reactive(new Set<string>())
function onListingPhotoError(key: string, image: string) {
  if (!smallPhotoFailed.has(key) && cardPhotoUrl(image) !== image) smallPhotoFailed.add(key)
  else failedPhotos.add(key)
}
const recentListings = computed(() => (data.value?.listings ?? []).slice(0, RENTAL_BARRIO_LISTINGS))

function listingFacts(listing: RentalBarrioListing): string {
  // El tipo sale del aviso (el endpoint sólo trae apartamentos y casas); sin dato no se inventa.
  const facts: string[] = []
  const type = LISTING_TYPE[listing.propertyType]
  if (type) facts.push(type)
  if (listing.bedrooms === 0) facts.push('Monoambiente')
  else if (listing.bedrooms !== null)
    facts.push(`${listing.bedrooms} ${listing.bedrooms === 1 ? 'dormitorio' : 'dormitorios'}`)
  if (listing.area !== null) facts.push(`${listing.area} m²`)
  return facts.join(' · ')
}

// La tarjeta para compartir: el barrio con su departamento y la mediana de la descripción
// (`rentalBarrioCard`, auto-importada de utils/rentalBarrioCopy.ts). Sin la suya, la página
// mostraba la del sitio: "… | Cambio Uruguay" sobre "Compará +40 casas de cambio en tiempo real".
const shareCard = computed(() => (data.value ? rentalBarrioCard(data.value) : null))
defineOgImageComponent('Cambio', {
  title: () => shareCard.value?.title ?? heading.value,
  subtitle: () => shareCard.value?.subtitle ?? '',
  tag: 'ALQUILERES',
})

useSeoMeta({
  title: () => `${heading.value} | Cambio Uruguay`,
  description,
  ogTitle: heading,
  ogDescription: description,
  ogUrl: canonical,
  // Un barrio con pocos datos existe como página pero no promete un rango que la muestra no sostiene.
  robots: () => (data.value?.indexable ? ROBOTS_INDEXABLE : 'noindex, follow'),
})

// Sólo BreadcrumbList: el FAQPage lo emite FaqSection.
useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: data.value
    ? [
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            ...rentalCrumbsSchema(crumbs.value, canonical.value, SITE),
          }),
        },
        // The cards this page renders, as the directory declares its own (rentalCatalogItemList).
        ...(recentListings.value.length
          ? [
              {
                type: 'application/ld+json',
                key: 'rental-barrio-listings',
                // Portal titles are untrusted text inside a <script>.
                innerHTML: JSON.stringify({
                  '@context': 'https://schema.org',
                  ...rentalCatalogItemList(
                    recentListings.value.map(listing => ({
                      name: listing.title || 'Vivienda en alquiler',
                      url: `${SITE}${rentalPropertyPath(listing.key)}`,
                      image: listing.image,
                    })),
                    canonical.value,
                    1,
                    RENTAL_BARRIO_LISTINGS
                  ),
                }).replace(/</g, '\\u003c'),
              },
            ]
          : []),
      ]
    : [],
}))
</script>

<style scoped>
.barrio-table {
  overflow-x: auto;
}
.barrio-listing {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
/* The box is reserved before the photo arrives (width/height + aspect-ratio): no layout shift. */
.barrio-listing__photo {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.barrio-listing-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.barrio-guides {
  padding-left: 1.25rem;
}
</style>
