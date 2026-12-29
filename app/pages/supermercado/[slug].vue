<template>
  <VContainer class="page py-6 py-md-10">
    <PageCrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: DIRECTORIOS_HUB.label, to: localePath(DIRECTORIOS_HUB.path) },
        { title: 'Precios de supermercado', to: localePath('/precios-de-supermercado-uruguay') },
        { title: label, disabled: true },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <p class="cu-eyebrow">{{ kindWord }} · {{ place }}</p>
      <h1 class="cu-page-title mb-2">{{ label }}</h1>
      <p v-if="store?.address" class="text-body-1 text-medium-emphasis mb-3">
        {{ store.address }}{{ place ? `, ${place}` : '' }}
      </p>
      <p class="text-body-1 mb-4">{{ answer }}</p>
      <div class="cu-actions">
        <VBtn
          :href="mapsUrl"
          target="_blank"
          rel="noopener"
          variant="tonal"
          color="primary"
          prepend-icon="mdi-map-marker-outline"
          class="text-none"
        >
          Cómo llegar
        </VBtn>
        <VBtn
          v-if="telHref"
          :href="telHref"
          variant="outlined"
          prepend-icon="mdi-phone-outline"
          class="text-none"
        >
          {{ store?.phone }}
        </VBtn>
        <VBtn
          variant="text"
          :to="localePath('/precios-de-supermercado-uruguay#locales-canasta')"
          class="text-none"
        >
          Ver todos los locales
        </VBtn>
      </div>
    </header>

    <VAlert
      v-if="!data?.indexable"
      type="info"
      variant="tonal"
      density="comfortable"
      icon="mdi-information-outline"
      class="mb-6"
    >
      Este local declara pocos precios vigentes al sistema oficial ({{ counts.current }}). Alcanza
      para ver lo que declara, no para compararlo con el resto del país.
    </VAlert>

    <section class="kpis mb-8" aria-label="El local en cifras">
      <div class="cu-panel pa-4">
        <StatTile label="Nivel de precios" :value="levelValue" :note="levelNote" />
      </div>
      <div class="cu-panel pa-4">
        <StatTile label="Puesto en el país" :value="rankNationalValue" :note="rankNationalNote" />
      </div>
      <div class="cu-panel pa-4">
        <StatTile
          :label="`Puesto en ${store?.department || 'su departamento'}`"
          :value="rankDepartmentValue"
          :note="rankDepartmentNote"
        />
      </div>
      <div class="cu-panel pa-4">
        <StatTile label="Precios vigentes" :value="String(counts.current)" :note="latestNote" />
      </div>
    </section>

    <section id="precios" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Qué precios declara</h2>
      <p class="text-body-2 text-medium-emphasis mb-4">
        Cada precio con el día en que el local lo informó al SIPC y contra la mediana del país.
        <template v-if="counts.current">
          De sus {{ counts.current }} precios vigentes, {{ counts.belowMedian }} están por debajo de
          la mediana, {{ counts.atMedian }} en la mediana y {{ counts.aboveMedian }} por encima.
        </template>
        <template v-if="counts.stale">
          {{ counts.stale }} tienen más de dos semanas: se muestran con su fecha y no cuentan.
        </template>
      </p>

      <div class="precios-toolbar mb-3">
        <VTextField
          v-model="query"
          class="precios-toolbar__field"
          density="compact"
          hide-details
          clearable
          prepend-inner-icon="mdi-magnify"
          label="Buscar un artículo"
          autocomplete="off"
        />
        <VSwitch
          v-model="hideStale"
          density="compact"
          hide-details
          color="primary"
          label="Sólo precios vigentes"
        />
      </div>

      <VTable v-if="visibleRows.length" density="comfortable" class="cu-mobile-cards store-prices">
        <caption class="d-sr-only">
          Precios que declara
          {{
            label
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col"><span class="d-sr-only">Foto</span></th>
            <PreciosSortTh
              label="Artículo"
              sort-key="nombre"
              :current="sort"
              :dir="dir"
              @sort="toggleSort"
            />
            <PreciosSortTh
              label="Precio"
              sort-key="precio"
              :current="sort"
              :dir="dir"
              align="right"
              @sort="toggleSort"
            />
            <PreciosSortTh
              label="Contra la mediana"
              sort-key="mediana"
              :current="sort"
              :dir="dir"
              align="right"
              @sort="toggleSort"
            />
            <PreciosSortTh
              label="Dato del"
              sort-key="fecha"
              :current="sort"
              :dir="dir"
              @sort="toggleSort"
            />
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visibleRows" :key="row.articleId">
            <td data-label="" class="store-prices__thumb">
              <PreciosArticleThumb :image="row.image" :name="row.name" @open="openArticle(row)" />
            </td>
            <td data-label="">
              <NuxtLink :to="localePath(`/precio/${preciosSlug(row.name)}`)" class="cu-link">
                {{ row.name }}
              </NuxtLink>
              <span v-if="row.unitRaw" class="d-block text-caption text-medium-emphasis">
                {{ preciosUnitLabel(row.unitRaw) }}
              </span>
            </td>
            <td data-label="Precio" class="text-right">
              <strong>{{ money(row.price) }}</strong>
              <VChip v-if="row.promo" size="x-small" color="success" variant="tonal" class="ml-1">
                oferta
              </VChip>
            </td>
            <td data-label="Contra la mediana" class="text-right">
              <VChip
                size="small"
                variant="tonal"
                :color="preciosLevelTone(row.vsMedian === null ? null : 1 + row.vsMedian)"
              >
                {{ preciosVsMedianLabel(row.vsMedian) }}
              </VChip>
              <span v-if="row.median" class="d-block text-caption text-medium-emphasis">
                mediana {{ money(row.median) }}
              </span>
            </td>
            <td data-label="Dato del">
              <VChip
                size="x-small"
                :color="PRECIOS_FRESHNESS_COLOR[row.freshness] || 'default'"
                variant="tonal"
              >
                {{ preciosDayLabel(row.sourceDay) }}
              </VChip>
            </td>
          </tr>
        </tbody>
      </VTable>
      <EmptyResults
        v-if="!visibleRows.length"
        title="Ningún artículo de este local coincide con la búsqueda"
        art="busqueda"
        clearable
        class="mt-4"
        @clear="clearFilters"
      >
        El SIPC releva una lista fija de artículos de consumo básico, y este local declara
        {{ data?.rows?.length ?? 0 }}. Si el tuyo no está en la lista, no hay precio oficial. Probá
        con una sola palabra: «arroz», «leche».
      </EmptyResults>
      <p v-if="sortedRows.length > visibleRows.length" class="mt-3">
        <VBtn variant="text" size="small" class="text-none cu-btn-flush" @click="showAll = true">
          Ver los {{ sortedRows.length }} artículos
        </VBtn>
      </p>
    </section>

    <section v-if="chainPeers.length > 1" id="cadena" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Contra los otros locales de {{ chainName }}</h2>
      <p class="text-body-2 text-medium-emphasis mb-4">
        {{ data?.chainStores }} locales de la cadena declaran lo suficiente de la canasta para
        compararlos. El orden es el de la canasta emparejada: cada local contra la mediana del país
        en los mismos artículos.
      </p>
      <PreciosStorePeersTable
        :rows="chainPeers"
        :self-id="storeId"
        :self-rank="level?.rankChain"
        :caption="`Locales de ${chainName} por nivel de precios`"
        show-department
      />
    </section>

    <section v-if="departmentPeers.length > 1" id="departamento" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Contra los otros locales de {{ store?.department }}</h2>
      <p class="text-body-2 text-medium-emphasis mb-4">
        {{ data?.departmentStores }} locales de {{ store?.department }} califican para la
        comparación. Los más baratos primero.
      </p>
      <PreciosStorePeersTable
        :rows="departmentPeers"
        :self-id="storeId"
        :self-rank="level?.rankDepartment"
        :caption="`Locales de ${store?.department} por nivel de precios`"
      />
    </section>

    <section id="metodo" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">De dónde salen estos números</h2>
      <p class="text-body-2 mb-3">
        Los precios son los que el local declara al Sistema de Información de Precios al Consumidor
        (SIPC) del Ministerio de Economía; cada uno lleva la fecha en que lo informó. El nivel de
        precios compara al local contra la mediana del país en los artículos de la canasta que
        declara, y sólo se calcula si declara al menos el 70 % de ella. Vale para esa canasta y ese
        día, no para todo lo que vende.
      </p>
      <VBtn
        variant="outlined"
        size="small"
        class="text-none"
        :to="localePath('/precios-de-supermercado-uruguay')"
      >
        Ver la canasta y el método completo
      </VBtn>
    </section>

    <PreciosArticleDialog v-model:open="articleOpen" :article="articleShown" :day="data?.day" />
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PreciosStorePayload, PreciosStoreRow } from '~/server/utils/preciosStoreProjection'
import {
  PRECIOS_FRESHNESS_COLOR,
  preciosSlug,
  type PreciosArticleRow,
  preciosUnitLabel,
} from '~/utils/preciosCatalog'
import {
  preciosFilterStorePrices,
  preciosNormalize,
  preciosSortBy,
  type PreciosSortDir,
} from '~/utils/preciosTable'
import {
  preciosLevelLabel,
  preciosLevelTone,
  preciosMapsUrl,
  preciosStoreIdFromSlug,
  preciosStoreKind,
  preciosStorePath,
  preciosVsMedianLabel,
} from '~/utils/preciosStores'
import { preciosDayLabel, preciosDecimal, preciosStoreLabel } from '~/utils/preciosSummary'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '~/utils/directorios'
import { pickTitle } from '~/utils/liveRateSeo'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const route = useRoute()
const localePath = useLocalePath()
const rawSlug = computed(() => String(route.params.slug || ''))
const storeId = preciosStoreIdFromSlug(rawSlug.value) ?? 0

if (!storeId) {
  throw createError({ statusCode: 404, statusMessage: 'Ese local no existe', fatal: true })
}

const { data, error } = await useFetch<PreciosStorePayload>('/api/precios/store', {
  key: `precios-store-${storeId}`,
  retry: 0,
  query: { id: storeId },
  default: () => null as unknown as PreciosStorePayload,
})

if (error.value) {
  throw createError({
    statusCode: 503,
    statusMessage: 'Los precios de este local no cargaron. Probá de nuevo en un rato.',
    fatal: true,
  })
}

if (!data.value?.store) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Ese local no está en el catálogo',
    fatal: true,
  })
}

const store = computed(() => data.value?.store ?? null)
const canonicalPath = computed(() =>
  store.value
    ? preciosStorePath({
        id: store.value.id,
        name: store.value.name,
        department: store.value.department,
      })
    : ''
)

// El id manda: si el origen renombró el local, la dirección vieja lleva a la nueva.
if (canonicalPath.value && `/supermercado/${rawSlug.value}` !== canonicalPath.value) {
  await navigateTo(localePath(canonicalPath.value), { redirectCode: 301 })
}

const label = computed(() => preciosStoreLabel(store.value?.name ?? ''))
const level = computed(() => data.value?.level ?? null)
const counts = computed(
  () =>
    data.value?.counts ?? {
      declared: 0,
      current: 0,
      stale: 0,
      promo: 0,
      belowMedian: 0,
      atMedian: 0,
      aboveMedian: 0,
      latestDay: null,
    }
)
const kind = computed(() =>
  preciosStoreKind({ name: store.value?.name, chain: store.value?.chain })
)
const kindWord = computed(() => (kind.value === 'farmacia' ? 'Farmacia' : 'Supermercado'))
const place = computed(() => {
  const department = store.value?.department || ''
  const locality = (store.value?.locality || '').split(',')[0]?.trim() ?? ''
  return locality && locality !== department ? `${locality}, ${department}` : department
})
const chainName = computed(() => store.value?.chain || label.value)
const chainPeers = computed(() => data.value?.chainPeers ?? [])
const departmentPeers = computed(() => data.value?.departmentPeers ?? [])

const mapsUrl = computed(() =>
  preciosMapsUrl({
    lat: store.value?.lat,
    lon: store.value?.lon,
    name: label.value,
    address: store.value?.address,
    department: store.value?.department,
  })
)
const telHref = computed(() => {
  const digits = (store.value?.phone || '').replace(/[^\d+]/g, '')
  return digits.length >= 7 ? `tel:${digits}` : ''
})

const pct = (value: number): string => `${Math.round(value * 100)} %`

const answer = computed(() => {
  if (!level.value) {
    return `Declara ${counts.value.current} precios vigentes, menos del 70 % de la canasta que usamos para comparar locales: por eso no tiene nivel de precios. Abajo está cada precio contra la mediana del país.`
  }
  const where = level.value.rankDepartment
    ? ` y ${level.value.rankDepartment}.º de ${level.value.rankedDepartment} en ${store.value?.department}`
    : ''
  return `En los artículos de la canasta que declara, queda ${preciosLevelLabel(level.value.ratio)} que la mediana del país: puesto ${level.value.rankNational} de ${level.value.rankedNational} locales${where}.`
})

const levelValue = computed(() =>
  level.value ? preciosLevelLabel(level.value.ratio) : 'Sin nivel'
)
const levelNote = computed(() =>
  level.value
    ? `contra la mediana, con el ${pct(level.value.coverage)} de la canasta`
    : 'declara menos del 70 % de la canasta'
)
const rankNationalValue = computed(() => (level.value ? `${level.value.rankNational}.º` : '—'))
const rankNationalNote = computed(() =>
  level.value
    ? `de ${level.value.rankedNational} locales comparables`
    : 'no califica para el ranking'
)
const rankDepartmentValue = computed(() =>
  level.value?.rankDepartment ? `${level.value.rankDepartment}.º` : '—'
)
const rankDepartmentNote = computed(() =>
  level.value?.rankDepartment
    ? `de ${level.value.rankedDepartment} en ${store.value?.department}`
    : 'no califica para el ranking'
)
const latestNote = computed(() =>
  counts.value.latestDay
    ? `último dato del ${preciosDayLabel(counts.value.latestDay)}`
    : 'sin datos recientes'
)

// ---------------------------------------------------------------------------
// Tabla de precios
// ---------------------------------------------------------------------------

type SortKey = 'nombre' | 'precio' | 'mediana' | 'fecha'
const DEFAULT_DIR: Record<SortKey, PreciosSortDir> = {
  nombre: 'asc',
  precio: 'asc',
  mediana: 'asc',
  fecha: 'desc',
}
const sort = ref<SortKey>('nombre')
const dir = ref<PreciosSortDir>('asc')
const query = ref<string | null>('')
const hideStale = ref(false)
const showAll = ref(false)

function toggleSort(key: string) {
  if (!(key in DEFAULT_DIR)) return
  const next = key as SortKey
  if (sort.value === next) {
    dir.value = dir.value === 'asc' ? 'desc' : 'asc'
    return
  }
  sort.value = next
  dir.value = DEFAULT_DIR[next]
}

const filteredRows = computed(() =>
  preciosFilterStorePrices(data.value?.rows ?? [], query.value || '', hideStale.value)
)

const valueOf: Record<SortKey, (row: PreciosStoreRow) => string | number | null> = {
  nombre: row => preciosNormalize(row.name),
  precio: row => row.price,
  mediana: row => row.vsMedian,
  fecha: row => row.sourceDay,
}

const sortedRows = computed(() =>
  preciosSortBy(filteredRows.value, valueOf[sort.value], dir.value, row => row.name)
)
const visibleRows = computed(() =>
  showAll.value ? sortedRows.value : sortedRows.value.slice(0, 60)
)
function clearFilters() {
  query.value = ''
  hideStale.value = false
}
watch([query, hideStale], () => {
  showAll.value = false
})

function money(value?: number | null): string {
  return value === undefined || value === null
    ? '—'
    : `$\u00A0${value.toLocaleString('es-UY', {
        // Two decimals or none: «$ 109,90», never «$ 109,9».
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
        maximumFractionDigits: 2,
      })}`
}

// ---------------------------------------------------------------------------
// Ficha del artículo: la fila del local alcanza para abrirla; el catálogo, que
// trae el más barato y el más caro del país, se pide recién al primer clic.
// ---------------------------------------------------------------------------

const articleOpen = ref(false)
const articleShown = ref<PreciosArticleRow | null>(null)
let catalogue: Promise<PreciosArticleRow[]> | null = null

function openArticle(row: PreciosStoreRow) {
  articleShown.value = {
    articleId: row.articleId,
    name: row.name,
    unitRaw: row.unitRaw,
    image: row.image,
    p50: row.median ?? undefined,
    n: row.n ?? undefined,
  }
  articleOpen.value = true
  catalogue ??= $fetch<{ articles?: PreciosArticleRow[] }>('/api/precios')
    .then(payload => payload?.articles ?? [])
    .catch(() => {
      catalogue = null
      return []
    })
  catalogue.then(articles => {
    const full = articles.find(article => article.articleId === row.articleId)
    if (full && articleShown.value?.articleId === row.articleId) {
      articleShown.value = { ...full, image: full.image ?? row.image }
    }
  })
}

// ---------------------------------------------------------------------------
// SEO
// ---------------------------------------------------------------------------

const canonicalUrl = computed(() => `https://cambio-uruguay.com${canonicalPath.value}`)
const department = computed(() => store.value?.department || '')

const seoTitle = computed(() =>
  pickTitle(
    [`Precios en ${label.value}, ${department.value}`, `Precios en ${label.value}`],
    label.value
  )
)

const description = computed(() => {
  const where = [store.value?.address, department.value].filter(Boolean).join(', ')
  const lead = `${label.value}${where ? `, ${where}` : ''}.`
  const levelText = level.value
    ? ` Queda ${preciosLevelLabel(level.value.ratio)} que la mediana del país (puesto ${level.value.rankNational} de ${level.value.rankedNational}).`
    : ''
  return `${lead}${levelText} ${counts.value.current} precios oficiales del SIPC con su fecha.`
})

useSeoMeta({
  title: () => `${seoTitle.value} | Cambio Uruguay`,
  description,
  ogTitle: seoTitle,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: seoTitle,
  twitterDescription: description,
  // Un local con pocos precios vigentes existe como página —alguien llega desde
  // la tabla del hub— pero no entra al índice: no hay nada que comparar.
  robots: () => (data.value?.indexable ? ROBOTS_INDEXABLE : 'noindex, follow'),
})

// La tarjeta social dice las cifras (nivel, puesto, precios vigentes), no la descripción cortada.
// Su URL es además la imagen del local en el marcado: el SIPC no tiene fotos de locales, y la foto
// de un artículo cualquiera (lo que iba antes) no es una imagen del comercio.
const ogImageUrl = computed(
  () => `https://cambio-uruguay.com/__og-image__/image${canonicalPath.value}/og.png`
)
const ogTone = (ratio?: number | null): 'good' | 'bad' | '' => {
  const tone = preciosLevelTone(ratio)
  return tone === 'success' ? 'good' : tone === 'warning' ? 'bad' : ''
}
// En la tarjeta la cifra va sola ("1,7 %") y el sentido en el rótulo: "1,7 % más barato" no
// entra en una línea de la ficha a ese tamaño.
const ogLevelTile = (ratio: number) => {
  const pctOff = Math.abs((ratio - 1) * 100)
  if (pctOff < 1) return { label: 'Contra la mediana', value: 'Igual' }
  return {
    label: ratio < 1 ? 'Bajo la mediana' : 'Sobre la mediana',
    value: `${preciosDecimal(pctOff)} %`,
    tone: ogTone(ratio),
  }
}
defineOgImageComponent('Precios', {
  title: () => label.value,
  eyebrow: () => [kindWord.value, place.value].filter(Boolean).join(' · '),
  subtitle: () => store.value?.address || '',
  stats: () =>
    level.value
      ? [
          ogLevelTile(level.value.ratio),
          {
            label: `Puesto entre ${level.value.rankedNational}`,
            value: `${level.value.rankNational}.º`,
          },
          { label: 'Precios vigentes', value: String(counts.value.current) },
        ]
      : [{ label: 'Precios vigentes', value: String(counts.value.current) }],
  footer: () =>
    counts.value.latestDay
      ? `SIPC (MEF), dato del ${preciosDayLabel(counts.value.latestDay)}`
      : 'SIPC (MEF)',
})

// El #webpage que arma el módulo habla del sitio; esta página es sobre el local.
useSchemaOrg([
  defineWebPage({
    about: () => ({ '@id': `${canonicalUrl.value}#local` }),
    mainEntity: () => ({ '@id': `${canonicalUrl.value}#local` }),
    primaryImageOfPage: () => ogImageUrl.value,
    dateModified: () => counts.value.latestDay ?? undefined,
  }),
])

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': kind.value === 'farmacia' ? 'Pharmacy' : 'GroceryStore',
            '@id': `${canonicalUrl.value}#local`,
            name: label.value,
            url: canonicalUrl.value,
            ...(store.value?.chain
              ? {
                  brand: {
                    '@type': 'Brand',
                    name: store.value.chain,
                    // El sitio que declara al SIPC es el de la cadena, no el de la sucursal.
                    ...(/^https?:\/\//i.test(store.value.web || '')
                      ? { url: store.value.web }
                      : {}),
                  },
                }
              : {}),
            image: ogImageUrl.value,
            ...(store.value?.phone ? { telephone: store.value.phone } : {}),
            address: {
              '@type': 'PostalAddress',
              ...(store.value?.address ? { streetAddress: store.value.address } : {}),
              ...(store.value?.locality
                ? { addressLocality: store.value.locality.split(',')[0]?.trim() }
                : {}),
              ...(department.value ? { addressRegion: department.value } : {}),
              addressCountry: 'UY',
            },
            ...(store.value?.lat && store.value?.lon
              ? {
                  geo: {
                    '@type': 'GeoCoordinates',
                    latitude: store.value.lat,
                    longitude: store.value.lon,
                  },
                }
              : {}),
            hasMap: mapsUrl.value,
            currenciesAccepted: 'UYU',
          },
          {
            '@type': 'Dataset',
            '@id': `${canonicalUrl.value}#precios`,
            name: `Precios declarados por ${label.value} al SIPC`,
            description: `Precios de góndola que ${label.value}${department.value ? `, en ${department.value},` : ''} declara al Sistema de Información de Precios al Consumidor del Ministerio de Economía y Finanzas, cada uno con su fecha y contra la mediana del país.`,
            url: canonicalUrl.value,
            inLanguage: 'es-UY',
            isAccessibleForFree: true,
            creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
            isBasedOn: 'https://www.precios.uy/',
            about: { '@id': `${canonicalUrl.value}#local` },
            spatialCoverage: {
              '@type': 'Place',
              name: [store.value?.address, place.value].filter(Boolean).join(', ') || label.value,
              ...(store.value?.lat && store.value?.lon
                ? {
                    geo: {
                      '@type': 'GeoCoordinates',
                      latitude: store.value.lat,
                      longitude: store.value.lon,
                    },
                  }
                : {}),
            },
            ...(counts.value.latestDay
              ? { dateModified: counts.value.latestDay, temporalCoverage: counts.value.latestDay }
              : {}),
            variableMeasured: [
              'Precio en pesos uruguayos',
              'Diferencia contra la mediana del país',
            ],
            ...(store.value?.id
              ? {
                  distribution: [
                    {
                      '@type': 'DataDownload',
                      encodingFormat: 'application/json',
                      contentUrl: `https://api.cambio-uruguay.com/precios/store/${store.value.id}`,
                    },
                  ],
                }
              : {}),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              directoriosHubListItem(2),
              {
                '@type': 'ListItem',
                position: 3,
                name: 'Precios de supermercado',
                item: 'https://cambio-uruguay.com/precios-de-supermercado-uruguay',
              },
              { '@type': 'ListItem', position: 4, name: label.value, item: canonicalUrl.value },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
  gap: 12px;
}
.precios-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.precios-toolbar__field {
  flex: 1 1 260px;
}
.store-prices__thumb {
  width: 64px;
}
</style>
