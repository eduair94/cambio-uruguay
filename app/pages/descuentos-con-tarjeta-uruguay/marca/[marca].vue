<template>
  <div class="brand-page">
    <VContainer class="py-6">
      <VBreadcrumbs class="px-0 pb-2" :items="breadcrumbs" />

      <!-- Lo primero: qué es el comercio y cuántos bancos lo descuentan. -->
      <header class="mb-6">
        <h1 class="text-h5 text-md-h4 font-weight-bold mb-2">
          Descuentos en {{ detail.name }} con tarjeta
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
          <span v-if="avgRatingText" class="text-body-2">
            <VIcon icon="mdi-star" size="small" color="amber-darken-2" aria-hidden="true" />
            {{ avgRatingText }} promedio de sus locales
          </span>
          <span class="text-body-2 text-medium-emphasis">
            {{ detail.locations === 1 ? '1 local' : `${detail.locations} locales` }} ·
            {{ detail.offers.length === 1 ? '1 banco' : `${detail.offers.length} bancos` }} con
            descuento
          </span>
        </div>
        <p v-if="summary" class="text-body-1 mt-0 mb-2 brand-page__prose">{{ summary }}</p>
        <p class="text-body-1 text-medium-emphasis mt-0 mb-0 brand-page__prose">{{ intro }}</p>
      </header>

      <!-- El veredicto: si la tarjeta que tengo en el bolsillo sirve en esta marca. Client-only:
           la selección vive en localStorage y en el servidor no existe. -->
      <ClientOnly>
        <VAlert
          v-if="myCards.length"
          :type="myRows.length ? 'success' : 'info'"
          class="mb-6"
          density="comfortable"
        >
          <div class="text-subtitle-1 font-weight-bold mb-1">
            {{
              myRows.length
                ? `Sí: tenés descuento en ${detail.name}`
                : `Con tus tarjetas no hay descuento en ${detail.name}`
            }}
          </div>
          <div v-if="myRows.length" class="text-body-2">
            <div v-for="row in myRows" :key="row.id" class="mb-1">
              <strong>{{ row.bankName }} · {{ row.kindLabel }}</strong
              >: {{ row.text }}
              <span class="text-medium-emphasis">({{ row.daysLabel }})</span>
            </div>
          </div>
          <div v-else-if="detail.offers.length" class="text-body-2">
            Sí lo dan {{ issuersWithKinds(detail.offers) }}. Si tenés alguna de esas, agregala en el
            mapa.
          </div>
          <NuxtLink :to="cardsHref" class="cu-link text-body-2"> Cambiar mis tarjetas </NuxtLink>
        </VAlert>
        <VAlert v-else type="info" class="mb-6" density="comfortable">
          <span class="text-body-2">
            Elegí tus tarjetas en
            <NuxtLink :to="cardsHref" class="cu-link"> el mapa de descuentos</NuxtLink>
            y esta página te marca cuáles te sirven acá.
          </span>
        </VAlert>
      </ClientOnly>

      <BrandDetailAbout :info="info" :name="detail.name" class="mb-8" />

      <!-- Quién lo da y cuánto. El texto va TAL CUAL lo publica el emisor: "hasta 30% Off" y
           "30% de descuento" no son lo mismo y no hay regex que sepa la diferencia. -->
      <section class="mb-8" aria-labelledby="brand-issuers-title">
        <h2 id="brand-issuers-title" class="text-h6 font-weight-bold mb-1">
          Qué tarjetas tienen descuento en {{ detail.name }}
        </h2>
        <p class="text-body-2 text-medium-emphasis mt-0 mb-3">
          Un renglón por banco y medio de pago, el que más promete arriba. Si guardaste tus tarjetas
          en el mapa, las tuyas aparecen marcadas.
        </p>
        <BrandDetailIssuerTable :offers="detail.offers" />
      </section>

      <BrandDetailHowToDecide
        :name="detail.name"
        :has-info="!!info"
        :rating="avgRatingText"
        class="mb-8"
      />

      <BrandDetailLocations
        :name="detail.name"
        :brand-id="detail.brandId"
        :points="detail.points"
        class="mb-8"
      />

      <BrandDetailSimilar :items="detail.similar || []" class="mb-8" />

      <template v-if="moreSiblings.length">
        <h2 class="text-h6 font-weight-bold mb-2">
          Más marcas con descuento en {{ primaryCategory }}
        </h2>
        <div class="d-flex flex-wrap ga-2 mb-8">
          <VChip
            v-for="sib in moreSiblings"
            :key="sib.slug"
            :to="localePath(`/descuentos-con-tarjeta-uruguay/marca/${sib.slug}`)"
            variant="outlined"
            size="small"
          >
            {{ sib.name }}
          </VChip>
        </div>
      </template>

      <h2 class="text-h6 font-weight-bold mb-2">Seguir buscando</h2>
      <div class="d-flex flex-wrap ga-3 mb-6">
        <NuxtLink :to="localePath('/descuentos-con-tarjeta-uruguay')" class="cu-link">
          Mapa de descuentos con tus tarjetas
        </NuxtLink>
        <NuxtLink v-if="categoryHref" :to="categoryHref" class="cu-link">
          Todos los descuentos en {{ primaryCategory }}
        </NuxtLink>
        <NuxtLink :to="localePath('/que-banco-tiene-mas-descuentos-uruguay')" class="cu-link">
          Qué banco tiene más descuentos
        </NuxtLink>
      </div>

      <FaqSection :items="faq" heading="Preguntas frecuentes" expanded />

      <p class="text-caption text-medium-emphasis mt-6">
        Datos del catálogo público de descuentos, leídos
        {{ detail.source === 'snapshot' ? 'de la última copia guardada' : 'en vivo' }}. El texto de
        cada beneficio es el que publica el emisor; las condiciones las fija él y pueden cambiar sin
        aviso. Las fotos y la descripción del comercio salen de su propio sitio, con su fuente.
      </p>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, type Ref } from 'vue'
import { categoryPageForCategory } from '~/utils/bankosPages'
import { joinNames } from '~/utils/bankosHub'
import { BANKOS_CARDS_ANCHOR } from '~/utils/bankosShareQuery'
import {
  brandPageDescription,
  brandPageJsonLd,
  brandPageTitle,
  bankosBrandUrl,
  bankosShareImage,
  locationPageIndexable,
  resolveLocationAddress,
} from '~/utils/bankosSeo'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  issuerRows,
  issuersWithKinds,
  ratingLabel,
  rowsForCards,
  sanitizeBrandInfo,
  type BrandIssuerOffer,
  type SimilarBrand,
} from '~/utils/bankosBrandDetail'
import { useBankosCardsStore } from '~/stores/bankosCards'
import BrandDetailAbout from '~/components/bankos/BrandDetailAbout.vue'
import BrandDetailIssuerTable from '~/components/bankos/BrandDetailIssuerTable.vue'
import BrandDetailHowToDecide from '~/components/bankos/BrandDetailHowToDecide.vue'
import BrandDetailLocations from '~/components/bankos/BrandDetailLocations.vue'
import BrandDetailSimilar from '~/components/bankos/BrandDetailSimilar.vue'

interface BrandDetail {
  slug: string
  brandId: string
  name: string
  categories: string[]
  locations: number
  avgRating?: number | null
  rationale: string
  offers: BrandIssuerOffer[]
  points: {
    locationId: string
    lat: number
    lng: number
    rating: number | null
    address?: string | null
    /** El local lo aporta Tengui. Ausente = local de Bankos. */
    source?: 'kingui'
  }[]
  siblings: { slug: string; name: string; locations: number; issuers: number }[]
  similar?: SimilarBrand[]
  /** Una línea de qué es el comercio (aunque no haya ficha completa). */
  summary?: string | null
  /** La ficha del comercio (/api/bankos/brand-info), embebida por la ruta de la marca. */
  info?: unknown
  source: string
  generatedAt: string | null
}

// El 404 se decide ACÁ y no con un createError adentro del setup.
//
// Verificado en producción: con `throw createError(...)` después del `await useFetch`, un slug
// inventado devolvía 200 y 220 KB con el título por defecto del sitio — el layout entero sin
// página adentro. Es decir, cualquier palabra pegada a /marca/ era una URL indexable, una fábrica
// de soft-404 justo en la familia que acaba de sumar 304 páginas. `validate` corre ANTES del
// setup y su `false` sí produce un 404 de verdad, el mismo que ya devuelve cualquier ruta
// inexistente del sitio.
//
// El filtro de forma va primero para no gastar una llamada por cada URL basura que llegue.
definePageMeta({
  validate: async route => {
    const slug = String(route.params.marca ?? '')
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(slug)) return false
    try {
      await $fetch(`/api/bankos/marca/${slug}`)
      return true
    } catch {
      return false
    }
  },
})

const route = useRoute()
const localePath = useLocalePath()
/** Al mapa con el panel de tarjetas abierto: los dos enlaces de «¿tengo descuento acá?» son para eso. */
const cardsHref = computed(() => ({
  path: localePath('/descuentos-con-tarjeta-uruguay'),
  hash: `#${BANKOS_CARDS_ANCHOR}`,
}))
const slug = computed(() => String(route.params.marca ?? ''))

// `useFetch` y no `useLazyAsyncData`: el contenido de esta página TIENE que estar en el HTML que
// recibe el buscador. El hub del mapa hace lo contrario y por eso su HTML servido no contiene el
// nombre de una sola marca.
const { data, error } = await useFetch<BrandDetail>(() => `/api/bankos/marca/${slug.value}`, {
  key: `bankos-marca-${slug.value}`,
})

// Una marca que no está en el catálogo deja de existir como URL. Tiene que ser un 404 DE VERDAD:
// sin `fatal`, la primera versión servía 200 con la plantilla vacía para cualquier slug inventado
// — verificado en producción, /marca/no-existe-esta-marca devolvía 200 y 220 KB con el título por
// defecto del sitio. Eso es una fábrica de soft-404: un slug cualquiera es una página indexable.
// También se mira `error`, porque useFetch no lanza: deja el error en su propio ref.
// Red de seguridad: `validate` ya filtró los slugs que no existen, así que llegar acá sin datos
// significa que el catálogo se cayó ENTRE la validación y esta lectura. Un 404 es la respuesta
// honesta igual, pero el caso normal no pasa por acá.
if (error.value || !data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Marca sin descuentos publicados',
    fatal: true,
  })
}
const detail = computed(() => data.value as BrandDetail)

// Qué es el comercio (resumen, descripción, fotos con su fuente). La escribe un job del backend y
// no todas las marcas la tienen: un 404 o una ficha sin resumen no rompen la página, sólo no se
// dibuja esa parte. En el HTML del servidor, porque es justo el contenido que le faltaba.
// /api/bankos/marca ya la trae en `info`; si una versión de la ruta no la trae, se pide aparte.
const infoRaw: Ref<unknown> = computed(() => detail.value.info ?? null)
if (!('info' in detail.value)) {
  const { data: fetched } = await useFetch<unknown>(
    () => `/api/bankos/brand-info/${encodeURIComponent(detail.value.brandId)}`,
    { key: `bankos-brand-info-${detail.value.brandId}`, timeout: 4000, default: () => null }
  )
  infoRaw.value = fetched
}
const info = computed(() => sanitizeBrandInfo(infoRaw.value))
const summary = computed(() => info.value?.summary ?? detail.value.summary ?? null)
const avgRatingText = computed(() => ratingLabel(detail.value.avgRating))

const primaryCategory = computed(() => detail.value.categories[0] || 'esta categoría')

const intro = computed(() => {
  const d = detail.value
  const issuers = d.offers.map(o => o.bankName)
  const who =
    issuers.length === 1
      ? `${issuers[0]} publica un beneficio`
      : `${joinNames(issuers)} publican beneficios`
  const where =
    d.locations === 1
      ? 'en su único local del mapa'
      : `en sus ${d.locations} locales del mapa de Uruguay`
  return `${who} ${where}. Abajo está el texto exacto de cada emisor, con qué medio de pago aplica y en qué días.`
})

const cardsStore = useBankosCardsStore()
// La selección guardada se lee al montar: sin esto la página sólo la veía si el visitante había
// pasado antes por el mapa en la misma pestaña.
onMounted(() => cardsStore.loadLocal())
const myCards = computed(() => cardsStore.cards)
/** Los renglones (banco + medio de pago) que coinciden con una tarjeta guardada del visitante. */
const myRows = computed(() => rowsForCards(issuerRows(detail.value.offers), myCards.value))

/** Las marcas del rubro que no están ya entre los comercios parecidos. */
const moreSiblings = computed(() => {
  const shown = new Set((detail.value.similar ?? []).map(s => s.slug))
  return detail.value.siblings.filter(s => !shown.has(s.slug))
})

/** La página del rubro de la marca, si existe: migas visibles, migas del JSON-LD y "Seguir". */
const rubroPage = computed(() => {
  const page = categoryPageForCategory(detail.value.categories[0] || '')
  return page ? { label: page.label, slug: page.slug } : null
})
const categoryHref = computed(() =>
  rubroPage.value
    ? localePath(`/descuentos-con-tarjeta-uruguay/rubro/${rubroPage.value.slug}`)
    : null
)

// Las mismas migas que el JSON-LD (Inicio › Descuentos con tarjeta › Rubro › Marca).
const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Descuentos con tarjeta', to: localePath('/descuentos-con-tarjeta-uruguay') },
  ...(rubroPage.value && categoryHref.value
    ? [{ title: rubroPage.value.label, to: categoryHref.value }]
    : []),
  { title: detail.value.name, disabled: true },
])

const faq = computed<FaqItem[]>(() => {
  const d = detail.value
  // `joinNames` pone la «y» (o la «e» antes de «Itaú») que una lista de emisores necesita, y el verbo
  // concuerda con cuántos son: «BROU y Mercado Pago publican», no «publica».
  const issuers = joinNames(d.offers.map(o => o.bankName))
  const debitIssuers = d.offers.filter(o => o.debit).map(o => o.bankName)
  const items: FaqItem[] = [
    {
      question: `¿Qué tarjeta tiene descuento en ${d.name}?`,
      answer: `Según el catálogo público de descuentos: ${issuers}. El texto de cada beneficio, el medio de pago con el que aplica y los días están en la tabla de esta página.`,
    },
    {
      question: `¿El descuento en ${d.name} aplica con débito?`,
      answer: debitIssuers.length
        ? `Sí, al menos ${joinNames(debitIssuers)} ${debitIssuers.length === 1 ? 'publica un beneficio' : 'publican beneficios'} con débito. Los emisores que sólo aparecen en la columna de crédito no lo dan con débito.`
        : `No. Los emisores que descuentan en ${d.name} publican el beneficio sólo con tarjeta de crédito.`,
    },
  ]
  if (d.locations > 1) {
    items.push({
      question: `¿En qué locales de ${d.name} aplica?`,
      answer: `El catálogo marca ${d.locations} locales. Están en el mapa de esta página; el emisor puede excluir alguno, así que conviene confirmarlo en la caja antes de pagar.`,
    })
  }
  return items
})

// SEO armado con datos reales y medido contra el presupuesto del sitio (60 con la marca, 155):
// utils/bankosSeo.ts, testeado en tests/unit/bankosSeo.test.ts con los nombres más largos.
const seoInput = computed(() => ({
  name: detail.value.name,
  categories: detail.value.categories,
  locations: detail.value.locations,
  offers: detail.value.offers,
}))
const title = computed(() => brandPageTitle(seoInput.value))
const description = computed(() => brandPageDescription(seoInput.value))
const canonical = computed(() => bankosBrandUrl(detail.value.slug))
const h1 = computed(() => `Descuentos en ${detail.value.name} con tarjeta`)

/** Una foto del sitio propio del comercio, si alguna sirve de vista previa; si no, la tarjeta. */
const shareImage = computed(() => bankosShareImage(info.value?.images))
const shareImageAlt = computed(() => `${detail.value.name}: foto de su sitio`)

/**
 * Los locales cuya página se indexa, con la MISMA regla que el `robots` de esa página y que el
 * sitemap (utils/bankosSeo.ts, `locationPageIndexable`). Van al JSON-LD como `ItemList`.
 */
const indexableLocations = computed(() =>
  detail.value.points.flatMap(p => {
    const address = resolveLocationAddress({
      brandLocations: detail.value.locations,
      brandAddress: info.value?.address,
      geocodedAddress: p.address,
    })
    return address &&
      locationPageIndexable({ brandSummary: summary.value, address, source: p.source })
      ? [{ locationId: p.locationId, address: address.text }]
      : []
  })
)

// La tarjeta generada queda como respaldo (y para las marcas sin foto utilizable).
defineOgImageComponent('Cambio', {
  title: () => h1.value,
  subtitle: () => summary.value ?? `${detail.value.categories[0] ?? 'Comercio'} en Uruguay`,
  tag: 'DESCUENTOS',
})

useSeoMeta({
  title,
  description,
  ogTitle: h1,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonical,
  twitterCard: 'summary_large_image',
  twitterTitle: h1,
  twitterDescription: description,
})
// La foto del comercio pisa la tarjeta generada, con la prioridad del módulo de imágenes OG: el
// mismo patrón que la ficha de alquiler (pages/alquileres/[key].vue), porque el optimizador de
// useSeoMeta de producción descarta `tagPriority`.
useHead(
  () => ({
    meta: shareImage.value
      ? [
          { property: 'og:image', content: shareImage.value },
          { property: 'og:image:alt', content: shareImageAlt.value },
          { name: 'twitter:image', content: shareImage.value },
          { name: 'twitter:image:src', content: shareImage.value },
          { name: 'twitter:image:alt', content: shareImageAlt.value },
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

// El grafo: migas (con el rubro), el comercio como LocalBusiness del subtipo de su rubro (qué es,
// fotos, sitio e Instagram en `sameAs`, dirección sólo si tiene UN local y la publica) y sus locales
// indexables. Sin `Offer` (el emisor publica una FRASE, sin precio ni vigencia) y sin
// `aggregateRating` (la nota del catálogo no trae cuántas opiniones la forman: utils/bankosSeo.ts).
// El FAQPage lo emite <FaqSection>, que muestra las mismas preguntas en la página.
useHead(() => {
  const d = detail.value
  const only = d.locations === 1 && d.points.length === 1 ? d.points[0]! : null
  return {
    link: [{ rel: 'canonical', href: canonical.value }],
    script: [
      {
        type: 'application/ld+json',
        key: 'bankos-brand-schema',
        innerHTML: JSON.stringify(
          brandPageJsonLd({
            slug: d.slug,
            name: d.name,
            categories: d.categories,
            rubro: rubroPage.value,
            summary: summary.value,
            description: info.value?.description,
            images: info.value?.images,
            website: info.value?.website,
            instagram: info.value?.instagram,
            tags: info.value?.tags,
            single: only
              ? {
                  lat: only.lat,
                  lng: only.lng,
                  address: resolveLocationAddress({
                    brandLocations: 1,
                    brandAddress: info.value?.address,
                    geocodedAddress: only.address,
                  }),
                }
              : null,
            indexableLocations: indexableLocations.value,
          })
        ),
      },
    ],
  }
})
</script>

<style scoped>
.brand-page__prose {
  max-width: 68ch;
}
</style>
