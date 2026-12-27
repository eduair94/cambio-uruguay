<template>
  <!-- Gated on `page`: un slug desconocido tira 404 en setup, así que el camino de error nunca
       llega a renderizar con `page` indefinido. -->
  <VContainer v-if="page" class="py-4 py-md-6">
    <div class="mb-3">
      <VBtn
        :to="localePath('/descuentos-con-tarjeta-uruguay')"
        variant="text"
        size="small"
        class="cu-btn-flush"
      >
        <VIcon start size="small">mdi-arrow-left</VIcon>
        Mapa de descuentos
      </VBtn>
    </div>

    <header class="mb-5">
      <ShareButtons corner />
      <p class="eyebrow mb-1">
        <span class="bank-dot" :style="{ background: bank?.color }" />
        {{ bank?.name }} · descuentos vigentes
      </p>
      <h1 class="cu-page-title mb-2">{{ page.h1 }}</h1>
      <p class="text-body-1 text-medium-emphasis lead mb-4">{{ page.intro }}</p>

      <!-- Los números NO están escritos en ningún lado: salen de la lectura de este minuto.
           Tres de las cuatro cifras llevan a lo que cuentan: en Clarity (noviembre 2026) la gente
           las tocaba esperando ir a los locales o a las marcas, y eran clics muertos. -->
      <VRow v-if="data" dense class="mb-2">
        <VCol cols="6" md="3">
          <VCard variant="flat" class="cu-panel pa-3 h-100" href="#marcas-por-rubro">
            <div class="stat-num">{{ fmt(data.totals.brands) }}</div>
            <div class="stat-label">marcas con descuento <span aria-hidden="true">↓</span></div>
          </VCard>
        </VCol>
        <VCol cols="6" md="3">
          <VCard variant="flat" class="cu-panel pa-3 h-100" :to="mapLink">
            <div class="stat-num">{{ fmt(data.totals.mapped) }}</div>
            <div class="stat-label">locales en el mapa <span aria-hidden="true">→</span></div>
          </VCard>
        </VCol>
        <VCol cols="6" md="3">
          <!-- Con 0 (ANDA) la ficha no enlaza: llevaba a un mapa filtrado y vacío. Y «también» sólo
               cuando hay marcas que NO aplican con débito: en Mercado Pago, Prex o Club El País
               son todas, y «también» sugería una tarjeta de crédito que no existe. -->
          <VCard
            variant="flat"
            class="cu-panel pa-3 h-100"
            :to="debitCount ? `${mapLink}&tipo=debito` : undefined"
          >
            <div class="stat-num">{{ fmt(debitCount) }}</div>
            <div class="stat-label">
              {{ debitLabel }}
              <span v-if="debitCount" aria-hidden="true">→</span>
            </div>
          </VCard>
        </VCol>
        <VCol cols="6" md="3">
          <VCard variant="flat" class="cu-panel pa-3 h-100">
            <div class="stat-num">{{ fmt(slice?.exclusive ?? 0) }}</div>
            <div class="stat-label">que sólo tiene {{ bank?.name }}</div>
          </VCard>
        </VCol>
      </VRow>

      <!-- La búsqueda por comercio va primero: es la pregunta con la que se llega y en el teléfono la
           tabla empieza a ~3.800 px, sin ningún botón que llevara a ella (27/12/2026). -->
      <div class="d-flex flex-wrap ga-2 mt-3 cu-actions">
        <VBtn v-if="data?.totals.brands" href="#marcas-por-rubro" color="primary" size="small">
          <VIcon start size="small">mdi-magnify</VIcon>
          Buscar un comercio
        </VBtn>
        <VBtn :to="mapLink" variant="tonal" size="small">
          <VIcon start size="small">mdi-map-marker-radius-outline</VIcon>
          Ver en el mapa los locales cerca tuyo
        </VBtn>
        <VBtn v-if="creditFicha" :to="creditFicha" variant="tonal" size="small">
          <VIcon start size="small">mdi-credit-card-multiple-outline</VIcon>
          Tarjeta de crédito {{ bank?.name }}
        </VBtn>
        <VBtn v-if="debitFicha" :to="debitFicha" variant="tonal" size="small">
          <VIcon start size="small">mdi-credit-card-outline</VIcon>
          Débito {{ bank?.name }}
        </VBtn>
      </div>
    </header>

    <VAlert v-if="error" type="warning" variant="tonal" density="comfortable" class="mb-4">
      No pudimos leer los descuentos en este momento. Probá de nuevo en unos minutos.
    </VAlert>

    <div v-else-if="pending" class="text-center py-10">
      <VProgressCircular indeterminate color="primary" />
      <p class="text-caption mt-2">Leyendo los descuentos vigentes…</p>
    </div>

    <template v-else-if="data && data.totals.brands">
      <!-- 1. Cuánto es el descuento: los textos deduplicados, que es la pregunta real -->
      <section id="cuanto-es-el-descuento" class="mb-8">
        <h2 class="cu-block-title mb-1">Cuánto es el descuento de {{ bank?.name }}</h2>
        <p class="text-body-2 text-medium-emphasis mb-3 lead">
          {{ page.howItWorks }}
        </p>

        <div v-for="group in tierGroups" :key="group.kind" class="mb-4">
          <h3 class="text-subtitle-1 font-weight-bold mb-2">
            <VIcon size="small" class="mr-1">{{
              group.kind === 'credit' ? 'mdi-credit-card' : 'mdi-card-bulleted-outline'
            }}</VIcon>
            {{ group.title }}
          </h3>
          <!-- Los que más marcas cubren a la vista; la cola (decenas de textos de una sola
               marca) plegada, para que la tabla con buscador no quede a 6.500 px. -->
          <BankosTierFold v-slot="{ item: entry }" :items="group.entries">
            <VCard variant="outlined" class="mb-2 pa-3">
              <p class="tier-text mb-2">“{{ entry.tier.text }}”</p>
              <!-- Texto y no fichas: eran dos VChip tonales sin acción, y en Clarity la gente
                   tocaba «N locales» buscando los locales (20/12/2026, BBVA; el mismo defecto que
                   #896 sacó de las páginas de rubro). El enlace abre el mapa con este emisor y
                   este tipo de tarjeta ya elegidos. -->
              <p class="text-body-2 text-medium-emphasis mb-2">
                {{ fmt(entry.tier.brands) }} marca{{ entry.tier.brands === 1 ? '' : 's' }} ·
                {{ tierLocationsLabel(entry.tier.locations) }}
                <template v-if="entry.tier.locations">
                  ·
                  <NuxtLink :to="tierMapLink(group.kind, entry.tier.text)" class="cu-link">
                    Ver los locales en el mapa
                  </NuxtLink>
                </template>
              </p>
              <p class="text-caption text-medium-emphasis mb-0">
                <template v-for="(brand, i) in tierBrands(entry)" :key="brand.brandId">
                  <span v-if="i">, </span>{{ brand.name }}
                </template>
                <template v-if="entry.tier.brands > TIER_BRAND_PREVIEW">
                  y {{ fmt(entry.tier.brands - TIER_BRAND_PREVIEW) }} más.
                </template>
              </p>
            </VCard>
          </BankosTierFold>
        </div>

        <VAlert type="info" variant="tonal" density="comfortable" class="mt-3">
          {{ page.watchOut }}
        </VAlert>
      </section>

      <!-- 2. Las marcas, en una tabla con buscador y filtros. Hasta el 2026-12-01 era una lista
           por rubro de cientos de renglones (223 en Itaú) donde no se podía buscar un comercio:
           el dueño, en el teléfono, la llamó «horrible». Los enlaces a cada rubro quedan debajo
           de la tabla (components/bankos/BrandDiscountTable.vue). -->
      <section id="marcas-por-rubro" class="mb-8 scroll-anchor">
        <h2 class="cu-block-title mb-1">Dónde tenés descuento con {{ bank?.name }}, por rubro</h2>
        <p class="text-body-2 text-medium-emphasis mb-4 lead">
          Buscá un comercio por nombre o por lo que vende, o quedate con un rubro. Cada fila dice
          qué es el local, el descuento tal como lo publica {{ bank?.name }} y en cuántos locales
          del mapa aplica.
        </p>
        <BrandDiscountTable
          mode="bank"
          :rows="data.brands"
          :tiers="data.tiers"
          :bank-id="bankId"
          :note="brandCapNote"
          :aria-label="`Comercios con descuento de ${bank?.name ?? ''}`"
        />
      </section>

      <!-- 2b. Sólo Mercado Pago: los topes que publica en sus propios términos y que el mapa no
           trae. Es la diferencia entre "20 %" y "$ 300 por mes", que no son lo mismo. -->
      <section v-if="mpPromos.length" class="mb-8">
        <h2 class="cu-block-title mb-1">Cuánto se ahorra de verdad: el tope</h2>
        <p class="text-body-2 text-medium-emphasis mb-3 lead">
          Ninguno de estos descuentos es un porcentaje libre: todos topean, y el tope está en los
          términos de cada campaña, no en el mapa. Con un techo de {{ formatUYU(300, 0) }} por mes,
          un 20 % y un 10 % devuelven <strong>lo mismo</strong> apenas el consumo pasa la columna
          «se agota a los». Leído a mano el {{ dateText(MERCADO_PAGO_PROMOS_REVIEWED) }}; cada fila
          enlaza los términos oficiales.
        </p>
        <VTable class="cmp cu-mobile-cards">
          <thead>
            <tr>
              <th>Marca</th>
              <th class="num">Descuento</th>
              <th class="num">Tope</th>
              <th class="num">Se agota a los</th>
              <th>Vigencia</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="promo in mpPromos" :key="promo.campaignId">
              <td data-label="">
                <a :href="promo.termsUrl" target="_blank" rel="noopener nofollow">
                  {{ promo.brandLabel }}
                </a>
                <span v-if="promo.days" class="d-block text-caption text-medium-emphasis">
                  {{ promo.days }}
                </span>
              </td>
              <td data-label="Descuento" class="num">
                {{ promo.percent === null ? 'sin dato' : `${promo.percent} %` }}
              </td>
              <td data-label="Tope" class="num">
                {{ promo.capUyu === null ? 'sin tope declarado' : formatUYU(promo.capUyu, 0) }}
                <span v-if="promo.capPeriod" class="text-caption text-medium-emphasis">
                  {{ promo.capPeriod === 'mes' ? '/mes' : '/campaña' }}
                </span>
              </td>
              <td data-label="Se agota a los" class="num">
                {{
                  mercadoPagoSaturation(promo) === null
                    ? '—'
                    : formatUYU(mercadoPagoSaturation(promo)!, 0)
                }}
              </td>
              <td data-label="Vigencia">{{ mpValidity(promo) }}</td>
            </tr>
          </tbody>
        </VTable>
        <ul v-if="mpCaveats.length" class="mp-caveats mt-3">
          <li v-for="(c, i) in mpCaveats" :key="i" class="text-body-2 mb-1">{{ c }}</li>
        </ul>
      </section>

      <!-- 3. Cómo se compara. Sale de /api/bankos/analysis, que es una reducción chica del mismo
           catálogo cacheado: no vuelve a bajar el mapa entero. -->
      <section v-if="comparison.length" class="mb-8">
        <h2 class="cu-block-title mb-1">{{ bank?.name }} frente a los otros emisores</h2>
        <p class="text-body-2 text-medium-emphasis mb-3 lead">
          Cobertura contada del mismo mapa. No mide cuánto ahorrás: mide en cuántas marcas y locales
          tenés beneficio, que es lo único que el catálogo permite comparar sin inventar.
        </p>
        <VTable class="cmp cu-mobile-cards">
          <thead>
            <tr>
              <th>Emisor</th>
              <th class="num">Marcas</th>
              <th class="num">Locales</th>
              <th class="num">Con débito</th>
              <th class="num">Exclusivas</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in comparison"
              :key="row.bankId"
              :class="{ self: row.bankId === bank?.id }"
            >
              <td data-label="">
                <NuxtLink v-if="row.to" :to="row.to">{{ row.name }}</NuxtLink>
                <span v-else>{{ row.name }}</span>
                <VChip v-if="row.bankId === bank?.id" size="x-small" variant="tonal" class="ml-1">
                  esta página
                </VChip>
              </td>
              <td class="num" data-label="Marcas">{{ fmt(row.brands) }}</td>
              <td class="num" data-label="Locales">{{ fmt(row.locations) }}</td>
              <td class="num" data-label="Con débito">{{ fmt(row.debit) }}</td>
              <td class="num" data-label="Exclusivas">{{ fmt(row.exclusive) }}</td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-caption text-medium-emphasis mt-2 mb-0">
          "Exclusivas" son las marcas que ningún otro emisor del mapa descuenta: es lo que realmente
          suma agregar esa tarjeta a las que ya tenés. Mirá
          <NuxtLink :to="localePath('/que-banco-tiene-mas-descuentos-uruguay')">
            el análisis completo, con gráficas</NuxtLink
          >.
        </p>
      </section>
    </template>

    <VAlert v-else type="info" variant="tonal" class="mb-8" icon="mdi-tag-off-outline">
      <p class="mb-1 font-weight-bold">
        En esta lectura no hay descuentos vigentes de {{ bank?.name }}
      </p>
      <p class="mb-0 text-body-2">
        El relevamiento no trajo ningún comercio adherido para este emisor. La página se rearma sola
        en la próxima lectura; mientras tanto, el mapa combina las tarjetas que sí tengas.
      </p>
    </VAlert>

    <!-- Hermanos: el camino lateral de la familia -->
    <section class="mb-8">
      <h2 class="cu-block-title mb-3">Descuentos de los otros emisores</h2>
      <div class="d-flex flex-wrap ga-2">
        <VChip
          v-for="other in siblings"
          :key="other.slug"
          :to="localePath(`/descuentos-con-tarjeta-uruguay/${other.slug}`)"
          variant="tonal"
          size="small"
        >
          <span class="bank-dot mr-1" :style="{ background: other.color }" />
          {{ other.name }}
        </VChip>
      </div>
    </section>

    <section class="mb-8">
      <h2 class="cu-block-title mb-3">Seguí por acá</h2>
      <ul class="related">
        <li v-for="link in page.related" :key="link.to">
          <NuxtLink :to="localePath(link.to)">{{ link.label }}</NuxtLink>
        </li>
      </ul>
    </section>

    <FaqSection
      :items="faqItems"
      :heading="`Preguntas frecuentes sobre los descuentos de ${bank?.name}`"
      :expanded="true"
    />

    <p class="text-caption text-medium-emphasis mt-6 mb-0">
      Datos de Bankos (bankos.uy) y Tengui (tengui.app)<template v-if="sourceLabel">
        · {{ sourceLabel }}</template
      ><template v-if="generatedLabel"> · última lectura {{ generatedLabel }}</template
      >. Este sitio no está afiliado a ninguna de las dos ni a los emisores mencionados; confirmá
      siempre las condiciones vigentes antes de pagar.
    </p>
  </VContainer>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BrandDiscountTable from '~/components/bankos/BrandDiscountTable.vue'
import BankosTierFold from '~/components/bankos/TierFold.vue'
import { bankosBrandUrl } from '~/utils/bankosSeo'
import { BANKOS_BANK_BY_ID, BANKOS_CARD_PAGE_ANCHORS, bankosMapPath } from '~/utils/bankos'
import { tierLocationsLabel } from '~/utils/bankosBrands'
import type { BrandRow, OfferTier } from '~/utils/bankosBrands'
import type { BrandTableRow } from '~/utils/bankosBrandTable'
import type { BankosAnalysis } from '~/utils/bankosAnalysis'
import { formatUYU } from '~/utils/format'
import { pickTitle } from '~/utils/liveRateSeo'
import {
  MERCADO_PAGO_PROMOS,
  MERCADO_PAGO_PROMOS_REVIEWED,
  MERCADO_PAGO_UNAVAILABLE,
  mercadoPagoDaysLeft,
  mercadoPagoPromoFor,
  mercadoPagoSaturation,
  mercadoPagoStatus,
  mercadoPagoUnavailableNote,
  type MercadoPagoPromo,
} from '~/utils/mercadoPagoPromos'
import { BANKOS_BANK_PAGES, BANKOS_SHARED_FAQ, getBankPage } from '~/utils/bankosPages'
import type { FaqItem } from '~/utils/faqAnswers'

// Un slug fuera del catálogo es 404 de verdad. OJO: `validate` se extrae en build, así que tocar
// la lista obliga a reiniciar el dev server.
definePageMeta({
  validate: async route => {
    const catalogue = await import('~/utils/bankosPages')
    return catalogue.bankPageSlugs().includes(String(route.params.banco ?? ''))
  },
})

/** Cuántas marcas se nombran dentro de cada tramo antes del "y N más". */
const TIER_BRAND_PREVIEW = 12

const localePath = useLocalePath()
const route = useRoute()

const slug = computed(() => String(route.params.banco ?? ''))
const page = computed(() => getBankPage(slug.value))
if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Emisor no encontrado' })
}
const bankId = page.value.bankId
const bank = computed(() => BANKOS_BANK_BY_ID[bankId])

interface BrandsResponse {
  /** Cada marca con el slug de su página, o null si no tiene (el 85 % del catálogo). */
  brands: BrandTableRow[]
  categories: { category: string; brands: number; locations: number }[]
  tiers: OfferTier[]
  banks: {
    bankId: string
    bankName: string
    color: string
    brands: number
    locations: number
    exclusive: number
    debit: number
  }[]
  totals: { brands: number; locations: number; mapped: number }
  source: string
  generatedAt: string | null
}

const { data, pending, error } = await useFetch<BrandsResponse>('/api/bankos/brands', {
  query: { banco: bankId },
  key: `bankos-brands-${bankId}`,
})

// La comparativa entre emisores sale de la ruta de análisis, que es una reducción chica del MISMO
// catálogo cacheado en el servidor: pedirla no vuelve a bajar el mapa. Se comparte key con la
// página de análisis para no leerla dos veces por navegación.
const { data: analysis } = await useFetch<BankosAnalysis>('/api/bankos/analysis', {
  key: 'bankos-analysis',
  default: () => null,
})

const slice = computed(() => data.value?.banks.find(b => b.bankId === bankId) ?? null)
const debitCount = computed(() => slice.value?.debit ?? 0)
const debitLabel = computed(() => {
  if (!debitCount.value) return 'con débito'
  return debitCount.value >= (data.value?.totals.brands ?? Infinity)
    ? 'todas con débito'
    : 'también con débito'
})

/**
 * Los tramos, separados por medio de pago y CON su índice original.
 *
 * El índice importa: `BrandOffer.credit/debit` apunta a la posición del tramo en el array que
 * mandó el servidor, así que filtrar por `kind` sin arrastrarlo rompería la relación (y buscarlo
 * después con `indexOf` sería una pasada por tramo en cada render).
 */
interface TierEntry {
  tier: OfferTier
  index: number
}
const tierGroups = computed(() => {
  const entries: TierEntry[] = (data.value?.tiers ?? []).map((tier, index) => ({ tier, index }))
  return [
    {
      kind: 'credit' as const,
      title: 'Pagando con crédito',
      entries: entries.filter(e => e.tier.kind === 'credit'),
    },
    {
      kind: 'debit' as const,
      title: 'Pagando con débito',
      entries: entries.filter(e => e.tier.kind === 'debit'),
    },
  ].filter(group => group.entries.length)
})

/** Las primeras marcas de un tramo, para nombrarlas sin listar las trescientas. */
function tierBrands(entry: TierEntry): BrandRow[] {
  const key = entry.tier.kind === 'credit' ? 'credit' : 'debit'
  return (data.value?.brands ?? [])
    .filter(brand => brand.offers.some(offer => offer[key] === entry.index))
    .slice(0, TIER_BRAND_PREVIEW)
}

// ─── Mercado Pago: el tope, que el mapa no trae ───────────────────────────────
//
// Bankos publica el porcentaje y, en tres marcas, los días. Nunca el techo, y el techo es lo que
// decide: con $ 300 por mes, un 20 % y un 10 % pagan lo mismo apenas el consumo pasa la
// saturación. Sale de los términos oficiales de cada campaña, leídos a mano y fechados en
// `utils/mercadoPagoPromos.ts` — ahí está por qué no puede ser un job.

/** Vacío en toda página que no sea la de Mercado Pago. */
const mpPromos = computed(() =>
  bankId === 'mercadopago' ? MERCADO_PAGO_PROMOS.filter(p => p.bankosBrandIds.length > 0) : []
)

const nowDate = new Date()

/** Tope resumido para la fila de una marca en la tabla. */
function brandCapNote(brand: BrandRow): string {
  if (bankId !== 'mercadopago') return ''
  const promo = mercadoPagoPromoFor(brand.brandId)
  if (!promo || promo.capUyu === null) return ''
  return `tope ${formatUYU(promo.capUyu, 0)}${promo.capPeriod === 'mes' ? '/mes' : '/campaña'}`
}

function mpValidity(promo: MercadoPagoPromo): string {
  const estado = mercadoPagoStatus(promo, nowDate)
  if (estado === 'indeterminado') return 'los términos se contradicen'
  if (estado === 'vencida') return 'vencida según sus términos'
  if (estado === 'futura') return 'todavía no empezó'
  const dias = mercadoPagoDaysLeft(promo, nowDate)
  if (dias === null) return 'vigente'
  return dias <= 45 ? `vence en ${dias} día${dias === 1 ? '' : 's'}` : 'vigente'
}

/**
 * Lo que no se puede resolver desde afuera, dicho en vez de escondido: las campañas cuyos términos
 * contradicen al mapa, y las que la página de Mercado Pago enlaza sin que exista el documento.
 */
const mpCaveats = computed<string[]>(() => {
  if (bankId !== 'mercadopago') return []
  const out = MERCADO_PAGO_PROMOS.filter(p => p.disagreement).map(
    p => `${p.brandLabel}: ${p.disagreement}`
  )
  const unavailable = mercadoPagoUnavailableNote(MERCADO_PAGO_UNAVAILABLE.length)
  if (unavailable) out.push(unavailable)
  return out
})

const dateText = (iso: string): string => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('es-UY', {
        timeZone: siteTimeZone(iso),
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
}

const comparison = computed(() => {
  const rows = analysis.value?.banks ?? []
  return rows
    .filter(row => row.brands > 0 || row.bankId === bankId)
    .map(row => {
      const other = BANKOS_BANK_PAGES.find(p => p.bankId === row.bankId)
      return {
        bankId: row.bankId,
        name: row.name,
        brands: row.brands,
        locations: row.locations,
        debit: row.debit,
        exclusive: row.exclusive,
        to:
          other && other.bankId !== bankId
            ? localePath(`/descuentos-con-tarjeta-uruguay/${other.slug}`)
            : '',
      }
    })
})

const siblings = computed(() =>
  BANKOS_BANK_PAGES.filter(p => p.slug !== slug.value).map(p => ({
    slug: p.slug,
    name: BANKOS_BANK_BY_ID[p.bankId]?.name ?? p.bankId,
    color: BANKOS_BANK_BY_ID[p.bankId]?.color ?? '#888',
  }))
)

const mapLink = computed(() => localePath(`/descuentos-con-tarjeta-uruguay?banco=${bankId}`))
/** El mapa con este emisor y el tipo de tarjeta del texto ya elegidos. */
/** El mapa con este emisor, ese medio de pago y sólo las marcas de ese texto. */
const tierMapLink = (kind: OfferTier['kind'], text: string) =>
  localePath(bankosMapPath(bankId, kind, undefined, text))
const creditFicha = computed(() => {
  const id = BANKOS_CARD_PAGE_ANCHORS[bankId]?.credit
  return id ? localePath(`/tarjetas-de-credito-uruguay#programa-${id}`) : ''
})
const debitFicha = computed(() => {
  const id = BANKOS_CARD_PAGE_ANCHORS[bankId]?.debit
  return id ? localePath(`/tarjetas-de-debito-uruguay#tarjeta-${id}`) : ''
})

const faqItems = computed<FaqItem[]>(() => [...(page.value?.faq ?? []), ...BANKOS_SHARED_FAQ])

const SOURCE_LABELS: Record<string, string> = {
  live: 'lectura en vivo',
  cache: 'lectura en vivo (en caché)',
  snapshot: 'último relevamiento guardado',
}
const sourceLabel = computed(() => SOURCE_LABELS[data.value?.source ?? ''] ?? '')
const generatedLabel = computed(() => {
  const at = data.value?.generatedAt
  if (!at) return ''
  return formatSiteDateTime(at, 'es-UY', { day: 'numeric', month: 'long' })
})

function fmt(n: number): string {
  return new Intl.NumberFormat('es-UY').format(n)
}

const SITE_URL = 'https://cambio-uruguay.com'
const canonicalUrl = computed(() => `${SITE_URL}/descuentos-con-tarjeta-uruguay/${slug.value}`)

defineOgImageComponent('Cambio', {
  title: () => page.value?.h1 ?? 'Descuentos con tarjeta',
  subtitle: () => `Comercios adheridos de ${bank.value?.name ?? ''}`,
  tag: 'DESCUENTOS',
})

// El título dice cuántos comercios tiene hoy el emisor, la cifra que la página ya muestra arriba de
// todo y lo que pregunta quien llega («comercios adheridos a anda», «tiendas con descuento itau»).
// Sale de la misma lectura que esos números; si no vino o no entra en 60 con la marca, queda el
// título fijo del emisor (utils/bankosPages.ts).
const seoTitle = computed(() => {
  const fallback = page.value?.seoTitle ?? ''
  const brands = data.value?.totals.brands ?? 0
  const name = bank.value?.name
  if (!brands || !name) return fallback
  const n = fmt(brands)
  return pickTitle(
    [`Descuentos ${name}: ${n} comercios adheridos`, `Descuentos ${name}: ${n} comercios`],
    fallback
  )
})

useSeoMeta({
  title: () => `${seoTitle.value} | Cambio Uruguay`,
  description: () => page.value?.seoDescription ?? '',
  ogTitle: () => page.value?.h1 ?? '',
  ogDescription: () => page.value?.seoDescription ?? '',
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => page.value?.h1 ?? '',
  twitterDescription: () => page.value?.seoDescription ?? '',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  meta: [{ name: 'keywords', content: (page.value?.keywords ?? []).join(', ') }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Cambio Uruguay', item: SITE_URL },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Descuentos con tarjeta',
                item: `${SITE_URL}/descuentos-con-tarjeta-uruguay`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: page.value?.h1 ?? '',
                item: canonicalUrl.value,
              },
            ],
          },
          {
            // Las marcas con beneficio, en el orden en que la página las muestra. Sólo las
            // primeras: una ItemList de trescientos elementos no ayuda a nadie y pesa.
            '@type': 'ItemList',
            name: page.value?.h1 ?? '',
            numberOfItems: data.value?.totals.brands ?? 0,
            // Con `url` cuando la marca tiene página propia: el mismo enlace que la tabla.
            itemListElement: (data.value?.brands ?? []).slice(0, 25).map((brand, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: brand.name,
              ...(brand.pageSlug ? { url: bankosBrandUrl(brand.pageSlug) } : {}),
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.eyebrow {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  display: flex;
  align-items: center;
  gap: 6px;
}
.lead {
  max-width: 75ch;
}
.bank-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.scroll-anchor {
  scroll-margin-top: 80px;
}
.stat-num {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.1;
}
.stat-label {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
/* El texto del emisor va citado y en cursiva: es la única parte de la página que no escribimos
   nosotros, y conviene que se note. */
.tier-text {
  font-style: italic;
  font-size: 0.95rem;
  line-height: 1.5;
}
.mp-caveats {
  padding-left: 1.1rem;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.cmp .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.cmp tr.self {
  background: rgba(var(--v-theme-primary), 0.08);
  font-weight: 600;
}
.cmp a {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.cmp a:hover,
.cmp a:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}
.related {
  margin: 0;
  padding-left: 1.1rem;
}
.related li {
  margin-bottom: 6px;
  font-size: var(--cu-font-list);
}
</style>
