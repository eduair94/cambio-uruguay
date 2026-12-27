<template>
  <VContainer class="page py-6 py-md-10">
    <!-- Hero -->
    <header class="hero on-dark mb-8">
      <ShareButtons corner />
      <p class="eyebrow">Tablero regional · {{ freshness }}</p>
      <h1 class="cu-page-title mb-3">Cotizaciones de la región</h1>
      <ProseText class="hero-lead text-body-1 mb-4">
        <p>
          El dólar en <strong>Argentina, Brasil, Paraguay, Chile, Bolivia y Uruguay</strong>, con
          todos los mercados que cada país publica:
        </p>
        <BulletList>
          <li><strong>Argentina:</strong> los siete dólares argentinos.</li>
          <li><strong>Brasil:</strong> el fixing PTAX y el dólar turismo.</li>
          <li><strong>Paraguay:</strong> el referencial del Banco Central del Paraguay.</li>
          <li><strong>Chile:</strong> el observado.</li>
          <li><strong>Bolivia:</strong> el oficial y el paralelo.</li>
          <li><strong>Uruguay:</strong> el mejor precio entre las casas de cambio.</li>
        </BulletList>
        <p>
          {{ sourceCount }} fuentes públicas, {{ centralBankCount }} de ellas bancos centrales, y
          cada mercado leído por más de una donde se pudo.
        </p>
      </ProseText>
      <p class="hero-lead text-body-2 mb-4">
        Cada precio dice de dónde salió y qué tipo de precio es. Un fixing oficial y un precio de
        calle no son lo mismo, y un tablero que los apila sin decirlo miente por diseño.
      </p>
      <div class="d-flex flex-wrap ga-2 cu-actions">
        <VBtn
          color="white"
          variant="flat"
          size="small"
          prepend-icon="mdi-swap-horizontal-bold"
          href="#rutas"
        >
          ¿Compro acá o llevo dólares?
        </VBtn>
        <VBtn
          variant="outlined"
          size="small"
          prepend-icon="mdi-api"
          :to="localePath('/api-cotizaciones-regionales')"
        >
          Usar la API
        </VBtn>
        <VBtn variant="text" size="small" prepend-icon="mdi-source-branch" href="#fuentes">
          Las fuentes
        </VBtn>
      </div>
    </header>

    <VAlert
      v-if="stale"
      type="warning"
      variant="tonal"
      density="comfortable"
      icon="mdi-clock-alert-outline"
      class="mb-8"
    >
      El tablero se actualizó por última vez {{ freshness }}. Se refresca cada 10 minutos, así que
      esto no es una pausa del mercado: algo del lado nuestro no está corriendo. Los precios de
      abajo siguen siendo los últimos que se leyeron, no los de este momento.
    </VAlert>

    <!-- 1. El tablero -->
    <section class="cu-gap-below" aria-labelledby="tablero">
      <h2 id="tablero" class="cu-section-title section-heading mb-1">El dólar en cada país</h2>
      <p class="section-lead text-body-2 mb-4">
        La cifra grande es la cotización oficial de cada país. Debajo, lo que realmente se consigue:
        el precio de calle donde existe, y el de mostrador donde no.
      </p>

      <VRow>
        <VCol v-for="row in board" :key="row.country" cols="12" sm="6" lg="4">
          <VCard variant="outlined" class="pa-4 h-100">
            <div class="d-flex align-center justify-space-between mb-2">
              <div class="d-flex align-center ga-2">
                <span class="flag" aria-hidden="true">{{ flagOf(row.country) }}</span>
                <span class="text-subtitle-1 font-weight-bold">{{ row.name }}</span>
              </div>
              <VChip size="x-small" variant="tonal">{{ row.currency }}</VChip>
            </div>

            <p class="rate-big mb-1">
              {{ regionalRate(row.official?.avg ?? null, row.currency) }}
              <span class="rate-unit text-body-2 text-medium-emphasis"
                >{{ row.currency }} / USD</span
              >
            </p>
            <p class="text-caption text-medium-emphasis mb-3">
              {{ row.official?.label || 'Sin cotización oficial en esta corrida' }}
            </p>

            <VDivider class="mb-3" />

            <ul class="market-list">
              <li v-for="market in marketsOf(row)" :key="market.id" class="market-item">
                <span class="market-name">
                  {{ market.label }}
                  <VChip size="x-small" variant="tonal" :color="kindColor(market.kind)">
                    {{ kindLabel(market.kind) }}
                  </VChip>
                </span>
                <span class="market-value">{{ regionalRate(market.avg, row.currency) }}</span>
              </li>
            </ul>

            <VChip
              v-if="row.gap"
              :color="regionalGapTone(row.gap.gapPct)"
              size="small"
              variant="tonal"
              class="mt-3"
            >
              {{ gapPhrase(row) }}
            </VChip>

            <div v-if="sparklineFor(row.country).length > 1" class="mt-3">
              <Sparkline
                :values="sparklineFor(row.country)"
                :up="(regionalSeriesChangePct(sparklineFor(row.country)) ?? 0) >= 0"
              />
              <p class="text-caption text-medium-emphasis mt-1">
                {{ sparkCaption(row.country) }}
              </p>
            </div>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- 2. Brechas -->
    <section v-if="snapshot?.gaps?.length" class="cu-gap-below" aria-labelledby="brechas">
      <h2 id="brechas" class="cu-section-title section-heading mb-1">
        Lo que pagás contra lo que publica el Estado
      </h2>
      <p class="section-lead text-body-2 mb-4">
        La brecha se mide punta contra punta: el precio al que te <em>venden</em> un dólar en el
        mercado que podés usar, contra el precio al que te lo vende la referencia oficial. Medida
        entre promedios, la del turismo brasileño da 2,6 %; medida como acá, da lo que realmente
        pagás.
      </p>
      <DataTableTools :tools="false" :headers="GAP_HEADERS" :items="gapRows">
        <template #item.countryLabel="{ item }">
          {{ flagOf(item.country) }} {{ item.countryLabel }}
        </template>
        <template #item.official="{ item }">{{ regionalRate(item.official) }}</template>
        <template #item.parallel="{ item }">{{ regionalRate(item.parallel) }}</template>
        <template #item.gapPct="{ item }">
          <VChip size="small" variant="tonal" :color="regionalGapTone(item.gapPct)">
            {{ regionalPct(item.gapPct) }}
          </VChip>
        </template>
      </DataTableTools>
    </section>

    <!-- 3. Rutas -->
    <section id="rutas" class="cu-gap-below" aria-labelledby="rutas-h">
      <h2 id="rutas-h" class="cu-section-title section-heading mb-1">
        ¿Compro la moneda acá o llevo dólares?
      </h2>
      <p class="section-lead text-body-2 mb-4">
        Dos rutas, con precios reales de las dos puntas: comprar la moneda del vecino en una casa de
        cambio uruguaya, o comprar dólares acá y cambiarlos allá. La segunda son dos operaciones,
        así que los costos se multiplican — y aun así suele ganar.
      </p>

      <VCard variant="flat" class="cu-panel pa-4 mb-4">
        <div class="d-flex flex-wrap align-center ga-3">
          <VTextField
            v-model.number="amountUyu"
            type="number"
            min="0"
            step="500"
            density="compact"
            variant="outlined"
            hide-details
            label="Pesos uruguayos"
            style="max-width: 200px"
          />
          <span class="text-body-2 text-medium-emphasis">
            Cuánta moneda del vecino te quedan por esa plata, en cada ruta.
          </span>
        </div>
      </VCard>

      <VRow>
        <VCol v-for="comparison in routes" :key="comparison.currency" cols="12" md="6">
          <VCard variant="outlined" class="pa-4 h-100">
            <div class="d-flex align-center ga-2 mb-2">
              <span class="flag" aria-hidden="true">{{ flagOf(comparison.country) }}</span>
              <span class="text-subtitle-1 font-weight-bold">
                {{ comparison.countryName }} · {{ comparison.currency }}
              </span>
            </div>

            <!-- Con una punta faltante lo dice el aviso de abajo, que además nombra cuál. -->
            <p v-if="!comparison.missing.length" class="verdict text-body-2 mb-3">
              {{ regionalRouteVerdict(comparison) }}
            </p>

            <VTable v-if="comparison.routes.length" density="compact" class="route-table">
              <tbody>
                <tr v-for="route in comparison.routes" :key="route.kind">
                  <td>
                    <span class="font-weight-medium">{{ routeShort(route.kind) }}</span>
                    <span class="d-block text-caption text-medium-emphasis">{{ route.note }}</span>
                  </td>
                  <td class="text-right text-no-wrap">
                    <span class="font-weight-bold">{{ unitsFor(route) }}</span>
                    <span class="d-block text-caption text-medium-emphasis">
                      {{ regionalRate(route.costPerUnit) }} UYU c/u
                    </span>
                  </td>
                </tr>
              </tbody>
            </VTable>

            <VAlert
              v-if="comparison.missing.length"
              type="info"
              variant="tonal"
              density="compact"
              class="mt-3"
            >
              No se puede comparar sin inventar una punta. Falta:
              {{ comparison.missing.join('; ') }}.
            </VAlert>
          </VCard>
        </VCol>
      </VRow>

      <VAlert
        type="info"
        variant="tonal"
        density="comfortable"
        icon="mdi-information-outline"
        class="mt-4"
      >
        <p class="alert-title font-weight-bold mb-1">Lo que esta cuenta no incluye</p>
        <p class="text-body-2 mb-2">
          Ni comisiones fijas por operación, ni el costo de cruzar, ni el riesgo de andar con
          efectivo, ni lo que cambia el precio si operás montos grandes. Compara precios publicados
          de mostrador, que es lo que se puede verificar. Para pesos argentinos, la cuenta larga
          —con el blue, el oficial y lo que cobra cada casa uruguaya— está en
          <NuxtLink :to="localePath('/dolar-blue-hoy')">dólar blue hoy</NuxtLink>.
        </p>
        <ProseText class="text-body-2 mb-0">
          <p>
            Y hay una tercera ruta que esta cuenta no puede comparar, porque no tiene precio de
            mostrador: pagar allá con tu tarjeta uruguaya.
          </p>
          <p>
            Ahí el tipo de cambio lo pone la red (Visa o Mastercard), no la pizarra de ningún banco
            uruguayo, así que lo que te debitan puede no coincidir con ninguno de los precios de
            este tablero. Y encima va lo que te recarga tu emisor por comprar en el exterior.
          </p>
          <p>
            Está desglosado, con lo que cobra cada tarjeta y qué dice el BCRA sobre los consumos de
            turistas, en
            <NuxtLink :to="localePath('/guias/usar-tarjeta-uruguaya-en-argentina')"
              >usar una tarjeta uruguaya en Argentina</NuxtLink
            >.
          </p>
        </ProseText>
      </VAlert>
    </section>

    <!-- 4. Cruces -->
    <section v-if="crossCurrencies.length" class="cu-gap-below" aria-labelledby="cruces">
      <h2 id="cruces" class="cu-section-title section-heading mb-1">Cruces de la región</h2>
      <p class="section-lead text-body-2 mb-4">
        Cuántas unidades de la moneda de la columna vale una unidad de la moneda de la fila. Todos
        los cruces pasan por el dólar, porque es la única moneda que los seis países cotizan
        directamente, y se anclan <strong>siempre en la cotización oficial</strong>: un cruce armado
        sobre un precio de calle mete la política de un país adentro del tipo de cambio de otro.
      </p>
      <!-- Cada fila es una moneda y cada columna otra: apilada, la tarjeta de una moneda lista lo
           que vale en las demás. Las celdas son el cruce crudo (ordena por número) y el slot de la
           columna lo formatea; la diagonal es null y se dibuja como raya. -->
      <DataTableTools :tools="false" :headers="crossHeaders" :items="crossRows" class="cross-table">
        <template
          v-for="currency in crossCurrencies"
          :key="currency"
          #[`item.${currency}`]="{ item }"
        >
          <span v-if="item.base === currency" class="text-disabled">—</span>
          <span v-else>{{ regionalRate(item[currency] as number | null, currency) }}</span>
        </template>
      </DataTableTools>
    </section>

    <!-- 5. Todas las cotizaciones -->
    <section class="cu-gap-below" aria-labelledby="todas">
      <h2 id="todas" class="cu-section-title section-heading mb-1">
        Todas las cotizaciones del tablero
      </h2>
      <p class="section-lead text-body-2 mb-4">
        {{ snapshot?.quotes.length || 0 }} cotizaciones vivas. <strong>Confirman</strong> dice
        cuántas otras fuentes publicaron ese mismo mercado y cuánto se alejó la que más se alejó:
        dos relevamientos honestos del blue difieren en décimas, y una diferencia grande es una
        señal, no un error escondido.
      </p>

      <div v-for="group in quotesByCountry" :key="group.country" class="mb-6">
        <h3 class="text-subtitle-1 font-weight-bold mb-2">
          {{ flagOf(group.country) }} {{ countryName(group.country) }}
        </h3>
        <DataTableTools
          :tools="false"
          :headers="QUOTE_HEADERS"
          :items="group.rows"
          density="compact"
        >
          <template #item.label="{ item }">
            {{ item.label }}
            <span v-if="item.base !== 'USD'" class="text-caption text-medium-emphasis">
              ({{ item.base }} → {{ item.quote }})
            </span>
          </template>
          <template #item.kind="{ item }">
            <VChip size="x-small" variant="tonal" :color="kindColor(item.kind)">
              {{ kindLabel(item.kind) }}
            </VChip>
          </template>
          <template #item.buy="{ item }">{{ regionalRate(item.buy, item.quote) }}</template>
          <template #item.sellOrAvg="{ item }">
            {{ regionalRate(item.sellOrAvg, item.quote) }}
          </template>
          <template #item.spreadPct="{ item }">
            {{ regionalPct(item.spreadPct, false) }}
          </template>
          <template #item.sourceLabel="{ item }">
            <a :href="item.sourceUrl" target="_blank" rel="noopener noreferrer nofollow">
              {{ item.sourceLabel }}
            </a>
          </template>
          <template #item.confirmations="{ item }">
            <span v-if="item.confirmations">
              {{ item.confirmations }}
              <span class="text-caption text-medium-emphasis">
                ({{ regionalPct(item.disagreementPct, false) }})
              </span>
            </span>
            <span v-else class="text-disabled">—</span>
          </template>
        </DataTableTools>
      </div>
    </section>

    <!-- 6. Fuentes -->
    <section id="fuentes" class="cu-gap-below" aria-labelledby="fuentes-h">
      <h2 id="fuentes-h" class="cu-section-title section-heading mb-1">
        De dónde sale cada número
      </h2>
      <p class="section-lead text-body-2 mb-4">
        Ninguna cifra de esta página es nuestra salvo la fila de Uruguay, que sale de las ~46 casas
        que este sitio releva cada cinco minutos. Todo lo demás es de quien lo publica, y el enlace
        va al original para que se pueda contrastar sin pasar por acá.
      </p>
      <VRow v-if="catalogueSummary" class="mb-4">
        <VCol v-for="tile in sourceTiles" :key="tile.label" cols="6" md="3">
          <VCard variant="flat" class="cu-panel pa-3 h-100">
            <p class="text-caption text-medium-emphasis mb-1">{{ tile.label }}</p>
            <p class="tile-value text-h6 font-weight-bold mb-0">{{ tile.value }}</p>
          </VCard>
        </VCol>
      </VRow>

      <DataTableTools :tools="false" :headers="SOURCE_HEADERS" :items="catalogueRows">
        <template #item.name="{ item }">
          <a :href="item.url" target="_blank" rel="noopener noreferrer nofollow">{{ item.name }}</a>
        </template>
        <template #item.countryLabel="{ item }">
          <span v-if="regionalIsGlobalSource(item)">🌐 Global</span>
          <span v-else-if="item.country">{{ flagOf(item.country) }} {{ item.countryLabel }}</span>
          <span v-else class="text-disabled">—</span>
        </template>
        <template #item.access="{ item }">
          <VChip
            size="x-small"
            variant="tonal"
            :color="item.access === 'api' ? 'primary' : 'secondary'"
          >
            {{ item.access === 'api' ? 'API' : 'Scraping' }}
          </VChip>
        </template>
        <template #item.lastRun="{ item }">
          <VChip
            v-if="item.status"
            size="x-small"
            variant="tonal"
            :color="item.status.ok ? 'success' : 'error'"
          >
            {{ item.status.ok ? 'respondió' : 'no respondió' }}
          </VChip>
          <span v-else-if="item.role === 'history'" class="text-caption text-medium-emphasis">
            sólo histórico
          </span>
          <span v-else class="text-disabled">—</span>
          <span
            v-if="item.status && item.status.ms > 0"
            class="d-block text-caption text-medium-emphasis"
          >
            {{ item.status.ms }} ms
          </span>
        </template>
        <template #item.corroboratesCount="{ item }">
          {{ item.corroboratesCount }}
          <span
            v-if="item.maxDisagreementPct !== null && item.maxDisagreementPct !== undefined"
            class="d-block text-caption text-medium-emphasis"
          >
            ±{{ regionalPct(item.maxDisagreementPct, false) }}
          </span>
        </template>
        <template #item.covers="{ item }">
          <span class="text-body-2">{{ item.covers }}</span>
        </template>
      </DataTableTools>

      <p class="text-body-2 mt-3 mb-0">
        <strong>Publica</strong> es en cuántos mercados su lectura es la que se muestra;
        <strong>corrobora</strong>, en cuántos otra fuente ganó y ésta quedó confirmándola, con la
        diferencia máxima al lado. El detalle completo, fuente por fuente, está en
        <code>GET /regional/sources</code>.
      </p>

      <p class="text-body-2 mt-3 mb-0">
        <strong>Un agradecimiento:</strong> la fuente abierta que más usa este tablero es
        <a href="https://dolarapi.com" target="_blank" rel="noopener">DolarAPI</a>, de Enzo Notario:
        cuatro de las filas de arriba son suyas (Argentina, Chile, Bolivia y el contraste externo de
        Uruguay), libres y sin clave. Si necesitás esos mercados desde tu código, andá directo a
        ella.
      </p>

      <div v-if="failedSources.length" class="mt-4">
        <p class="text-body-2 mb-2">
          <strong>En esta corrida no respondieron:</strong>
        </p>
        <BulletList class="text-body-2">
          <li v-for="source in failedSources" :key="source.id">
            {{ sourceName(source.id) }} — {{ source.note }}
          </li>
        </BulletList>
      </div>
    </section>

    <!-- 7. Descartadas -->
    <section v-if="snapshot?.rejected?.length" class="cu-gap-below" aria-labelledby="descartadas">
      <h2 id="descartadas" class="cu-section-title section-heading mb-1">
        Lo que se descartó, y por qué
      </h2>
      <p class="section-lead text-body-2 mb-4">
        Un tablero que tira filas en silencio no le enseña nada a nadie. Estas no entraron:
      </p>
      <VTable density="compact" class="cu-mobile-cards">
        <thead>
          <tr>
            <th>Cotización</th>
            <th>Fuente</th>
            <th>Motivo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in snapshot.rejected" :key="`${row.id}-${row.source}`">
            <td data-label="Cotización">
              <code>{{ row.id }}</code>
            </td>
            <td data-label="Fuente">{{ sourceName(row.source) }}</td>
            <td data-label="Motivo">{{ row.reason }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- 8. FAQ -->
    <section class="cu-gap-below">
      <FaqSection :items="FAQ" heading="Preguntas frecuentes" :expanded="true" />
    </section>

    <!-- 9. Seguir -->
    <section aria-labelledby="seguir">
      <h2 id="seguir" class="cu-section-title section-heading mb-3">Seguir por acá</h2>
      <VRow>
        <VCol v-for="link in LINKS" :key="link.to" cols="12" sm="6" md="4">
          <VCard variant="outlined" class="pa-4 h-100" :to="localePath(link.to)">
            <div class="d-flex align-center ga-2 mb-1">
              <VIcon size="small" color="primary">{{ link.icon }}</VIcon>
              <span class="text-subtitle-2 font-weight-bold">{{ link.title }}</span>
            </div>
            <p class="text-body-2 text-medium-emphasis mb-0">{{ link.text }}</p>
          </VCard>
        </VCol>
      </VRow>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FaqItem } from '~/utils/faqAnswers'
import {
  REGIONAL_COUNTRIES,
  REGIONAL_KIND_LABELS,
  regionalAge,
  regionalGapTone,
  regionalIsGlobalSource,
  regionalIsStale,
  regionalPct,
  regionalRate,
  regionalRouteVerdict,
  regionalSeriesChangePct,
  regionalSeriesValues,
  regionalSourceName,
  regionalUnitsFor,
  type RegionalBoardRow,
  type RegionalCountry,
  type RegionalKind,
  type RegionalQuote,
  type RegionalRoute,
  type RegionalSnapshot,
  type RegionalHistoryPoint,
} from '~/utils/regional'

const localePath = useLocalePath()

// Server-rendered: the board IS the page. A crawler and a reader on a slow
// connection both have to get the numbers in the HTML, not after a round trip.
const { data } = await useFetch<RegionalSnapshot | null>('/api/regional', {
  key: 'regional-board',
  default: () => null,
})
const snapshot = computed(() => (data.value?.quotes?.length ? data.value : null))

// Ninety days of the two series that have real history and move daily: the
// Argentine blue and the Brazilian fixing. The rest of the board has no public
// history to draw, and drawing a flat line from three of our own readings would
// imply a stability nobody measured.
// The useFetch keys below are deliberately word-only: gitleaks' generic-api-key
// rule reads `key: 'something-90d'` as a credential and the secret-scan gate blocks
// the deploy. Naming the window in words costs nothing and keeps CI green.
const HISTORY_FROM = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10)
const { data: blueHistory } = await useFetch<{ points: RegionalHistoryPoint[] }>(
  '/api/regional-history',
  {
    key: 'regional-blue-trimestre',
    query: { country: 'AR', market: 'blue', base: 'USD', quote: 'ARS', from: HISTORY_FROM },
    default: () => ({ points: [] }),
  }
)
const { data: ptaxHistory } = await useFetch<{ points: RegionalHistoryPoint[] }>(
  '/api/regional-history',
  {
    key: 'regional-ptax-trimestre',
    query: { country: 'BR', market: 'ptax', base: 'USD', quote: 'BRL', from: HISTORY_FROM },
    default: () => ({ points: [] }),
  }
)

const board = computed<RegionalBoardRow[]>(() => snapshot.value?.board ?? [])
const routes = computed(() => snapshot.value?.routes ?? [])
const catalogue = computed(() => snapshot.value?.catalogue ?? [])
// Los dos números del encabezado salen del catálogo que sirve la API: una lista
// de fuentes crece, y una frase escrita a mano envejece sin que nadie la mire.
const catalogueSummary = computed(() => snapshot.value?.catalogueSummary ?? null)
const sourceTiles = computed(() => {
  const summary = catalogueSummary.value
  if (!summary) return []
  return [
    { label: 'Fuentes', value: String(summary.total) },
    { label: 'Respondieron', value: `${summary.responding}/${summary.live}` },
    { label: 'Mercados con 2+ lecturas', value: String(summary.corroboratedMarkets) },
    // El número a vigilar: un mercado con una sola lectura no tiene forma de
    // notar que esa lectura se rompió.
    { label: 'Con una sola fuente', value: String(summary.singleSourceMarkets) },
  ]
})
const sourceCount = computed(() => catalogue.value.length || 22)
const centralBankCount = computed(
  () => catalogue.value.filter(source => source.publisher === 'central-bank').length || 5
)
const failedSources = computed(() => (snapshot.value?.sources ?? []).filter(source => !source.ok))

const freshness = computed(() => regionalAge(snapshot.value?.generatedAt ?? null))
const stale = computed(() => regionalIsStale(snapshot.value?.generatedAt ?? null))

const amountUyu = ref(5000)

const countryName = (country: RegionalCountry) => REGIONAL_COUNTRIES[country]?.name ?? country
const flagOf = (country: RegionalCountry) => REGIONAL_COUNTRIES[country]?.flag ?? ''
const kindLabel = (kind: RegionalKind) => REGIONAL_KIND_LABELS[kind]?.short ?? kind
const sourceName = (id: string) => regionalSourceName(id, catalogue.value)

function kindColor(kind: RegionalKind): string {
  if (kind === 'official' || kind === 'wholesale') return 'primary'
  if (kind === 'parallel') return 'warning'
  if (kind === 'card') return 'error'
  if (kind === 'retail') return 'success'
  return 'secondary'
}

const PUBLISHERS: Record<string, string> = {
  'central-bank': 'Banco central',
  'market-data': 'Proveedor de datos',
  media: 'Medio periodístico',
  'exchange-house': 'Casa de cambio',
}
const publisherLabel = (publisher: string) => PUBLISHERS[publisher] ?? publisher

/** The markets of a country other than the headline official one. */
function marketsOf(row: RegionalBoardRow): RegionalQuote[] {
  const currency = row.currency
  return row.quotes
    .filter(
      quote => quote.base === 'USD' && quote.quote === currency && quote.id !== row.official?.id
    )
    .slice(0, 6)
}

function gapPhrase(row: RegionalBoardRow): string {
  if (!row.gap) return ''
  const sign = row.gap.gapPct >= 0 ? 'por encima' : 'por debajo'
  const gap = regionalPct(Math.abs(row.gap.gapPct), false).replace(' %', '\u00A0%')
  return `${row.gap.label}: ${gap} ${sign} del oficial`
}

const SPARK_KEYS: Partial<Record<RegionalCountry, string>> = {
  AR: 'AR:blue:USDARS',
  BR: 'BR:ptax:USDBRL',
}

function sparklineFor(country: RegionalCountry): number[] {
  const key = SPARK_KEYS[country]
  if (!key) return []
  const points = country === 'AR' ? blueHistory.value?.points : ptaxHistory.value?.points
  return regionalSeriesValues(points ?? [], key)
}

function sparkCaption(country: RegionalCountry): string {
  const values = sparklineFor(country)
  const change = regionalSeriesChangePct(values)
  const label = country === 'AR' ? 'Blue' : 'PTAX'
  if (change === null) return `${label}, últimos 90 días`
  return `${label}, 90 días: ${regionalPct(change)}`
}

const crossCurrencies = computed(() => {
  const currencies = new Set<string>()
  for (const entry of snapshot.value?.cross ?? []) {
    currencies.add(entry.base)
    currencies.add(entry.quote)
  }
  return [...currencies].sort()
})

function crossRate(base: string, quote: string): number | null {
  return (
    snapshot.value?.cross.find(entry => entry.base === base && entry.quote === quote)?.rate ?? null
  )
}

// Las tablas de registros son VDataTable: por debajo de 960 px apilan cada fila con el rótulo de su
// columna (utils/vuetifyDefaults.ts) en vez de deslizarse de costado, y en la pantalla ancha
// ordenan. Cada columna ordenable lleva el número crudo en la fila; el slot lo formatea.
const END = 'end' as const
const GAP_HEADERS = [
  { title: 'País', key: 'countryLabel' },
  { title: 'Mercado', key: 'label' },
  { title: 'Oficial', key: 'official', align: END },
  { title: 'Se consigue a', key: 'parallel', align: END },
  { title: 'Brecha', key: 'gapPct', align: END },
]
const gapRows = computed(() =>
  (snapshot.value?.gaps ?? []).map(gap => ({ ...gap, countryLabel: countryName(gap.country) }))
)

const crossHeaders = computed(() => [
  { title: '1 unidad de…', key: 'base', cellProps: { class: 'cu-cell-title' } },
  ...crossCurrencies.value.map(currency => ({ title: currency, key: currency, align: END })),
])
const crossRows = computed(() =>
  crossCurrencies.value.map(base => {
    const row: Record<string, string | number | null> = { base }
    for (const quoteCurrency of crossCurrencies.value) {
      row[quoteCurrency] = base === quoteCurrency ? null : crossRate(base, quoteCurrency)
    }
    return row
  })
)

const QUOTE_HEADERS = [
  { title: 'Mercado', key: 'label', cellProps: { class: 'cu-cell-title' } },
  { title: 'Tipo', key: 'kind' },
  { title: 'Compra', key: 'buy', align: END },
  { title: 'Venta', key: 'sellOrAvg', align: END },
  { title: 'Spread', key: 'spreadPct', align: END },
  { title: 'Fuente', key: 'sourceLabel' },
  { title: 'Confirman', key: 'confirmations', align: END },
]

const quotesByCountry = computed(() => {
  const order: RegionalCountry[] = ['UY', 'AR', 'BR', 'PY', 'CL', 'BO']
  return order
    .map(country => ({
      country,
      rows: (snapshot.value?.quotes ?? [])
        .filter(quote => quote.country === country)
        .map(quote => ({
          ...quote,
          sellOrAvg: quote.sell ?? quote.avg,
          sourceLabel: sourceName(quote.source),
          confirmations: quote.corroboratedBy?.length ?? 0,
        })),
    }))
    .filter(group => group.rows.length > 0)
})

const SOURCE_HEADERS = [
  { title: 'Fuente', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'País', key: 'countryLabel' },
  { title: 'Quién publica', key: 'publisherLabel' },
  { title: 'Acceso', key: 'access' },
  { title: 'Última corrida', key: 'lastRun', sortable: false },
  { title: 'Publica', key: 'publishedCount', align: END },
  { title: 'Corrobora', key: 'corroboratesCount', align: END },
  { title: 'Qué aporta', key: 'covers', sortable: false, cellProps: { class: 'cu-cell-prose' } },
]
const catalogueRows = computed(() =>
  catalogue.value.map(source => ({
    ...source,
    countryLabel: regionalIsGlobalSource(source)
      ? 'Global'
      : source.country
        ? countryName(source.country)
        : '',
    publisherLabel: publisherLabel(source.publisher),
    publishedCount: source.published?.length || 0,
    corroboratesCount: source.corroborates?.length || 0,
  }))
)

const routeShort = (kind: 'local' | 'dollars') =>
  kind === 'local' ? 'Comprar la moneda en Uruguay' : 'Llevar dólares y cambiarlos allá'

function unitsFor(route: RegionalRoute): string {
  const units = regionalUnitsFor(route, amountUyu.value)
  if (units === null) return '—'
  return units.toLocaleString('es-UY', { maximumFractionDigits: units >= 100 ? 0 : 2 })
}

const FAQ: FaqItem[] = [
  {
    id: 'regional-que-dolar',
    question: '¿Por qué Argentina tiene siete dólares y los demás países uno?',
    answer:
      'Porque Argentina realmente tiene siete precios simultáneos y legales para la misma moneda. Los demás países no tienen esa fragmentación.\n' +
      'Los siete precios de Argentina son:\n' +
      '- Oficial.\n' +
      '- Blue: el de la calle.\n' +
      '- MEP y contado con liquidación: se compran con títulos.\n' +
      '- Mayorista: al que operan los bancos.\n' +
      '- Cripto.\n' +
      '- De tarjeta: suma impuestos.\n' +
      'Mostrar uno solo y llamarlo "el dólar en Argentina" es equivocarse seis veces de cada siete.\n' +
      'En los demás países, los precios son estos:\n' +
      '- Brasil: el fixing PTAX y el turismo.\n' +
      '- Bolivia: el oficial y el paralelo.\n' +
      '- Paraguay, Chile y Uruguay: la referencia y lo que cobra el mostrador.',
  },
  {
    id: 'regional-cada-cuanto',
    question: '¿Cada cuánto se actualiza?',
    answer:
      'Cada 10 minutos. Eso no quiere decir que cada precio sea de hace 10 minutos: el dólar observado chileno es de la rueda del día hábil anterior por definición, el PTAX se fija una vez al día y la planilla del Banco Central del Paraguay se publica una vez por jornada. Cada fila trae la hora que declara su propia fuente, y arriba se muestra la más vieja del tablero.',
  },
  {
    id: 'regional-de-donde',
    question: '¿De dónde salen los datos?',
    answer:
      'De veintidós fuentes públicas, salvo la fila de Uruguay, que es nuestra.\n' +
      'Las fuentes públicas son:\n' +
      '- Cinco bancos centrales: Argentina, Brasil, Paraguay, Chile y Bolivia.\n' +
      '- Proveedores de datos de mercado.\n' +
      '- Dos medios argentinos.\n' +
      '- Casas de cambio paraguayas.\n' +
      '- Cuatro referencias internacionales que se contrastan entre sí.\n' +
      'La fila de Uruguay sale de las casas que este sitio releva cada cinco minutos, y también se contrasta contra un tercero.\n' +
      'La tabla de fuentes de esta página enlaza a cada original.',
  },
  {
    id: 'regional-confiable',
    question: '¿Qué pasa si dos fuentes dicen cosas distintas?',
    answer:
      'Se publican las dos y se dice cuánto difieren. Cuando tres o más fuentes cubren el mismo mercado —hoy sólo pasa en Argentina—, la que se aleja más de un quinto de la mediana queda afuera. Además cada cotización que no está en dólares se contrasta contra lo que implican las dos patas en dólares del mismo país: así se cae un corrimiento de columna en una tabla scrapeada, que de otro modo pasa todos los filtros.',
  },
  {
    id: 'regional-brecha',
    question: '¿La brecha grande es siempre mala?',
    answer:
      'No, pero siempre significa algo. Una brecha del 2 % es un mercado competitivo con costos de intermediación normales. Una del 6 % como la del dólar turismo brasileño es un recargo comercial explícito. Una brecha persistente de dos dígitos, como la que tuvo Argentina durante años, indica que el precio oficial no es el precio al que se puede operar. Por eso la página muestra la brecha y no un solo número "correcto".',
  },
  {
    id: 'regional-api',
    question: '¿Puedo usar estos datos en mi propio proyecto?',
    answer:
      'Sí. Todo lo que muestra esta página sale de una API pública y gratuita, sin registro ni clave: GET /regional para el tablero, GET /regional/history para las series diarias —las argentinas arrancan en 2011 y el PTAX brasileño en 1995—, y GET /regional/convert para convertir entre monedas de la región. Está documentada en la página de la API regional.',
  },
  {
    id: 'regional-uruguay-mostrador',
    question: '¿Por qué la fila de Uruguay a veces muestra una compra mayor que la venta?',
    answer:
      'Porque no es una casa: es lo mejor del mercado. La compra es la más alta que paga alguna casa y la venta la más barata que cobra otra, y en un mercado fragmentado esas dos puntas pueden cruzarse. Medido en vivo, la mejor compra estaba en 40,00 y la venta más barata en 39,55, en casas distintas. Es un dato real sobre el mercado, no un error de cuenta.',
  },
]

const LINKS = [
  {
    to: '/dolar-blue-hoy',
    icon: 'mdi-swap-horizontal-bold',
    title: 'Dólar blue hoy',
    text: 'La cuenta completa para pesos argentinos: blue, oficial y qué cobra cada casa uruguaya.',
  },
  {
    to: '/llevar-dolares-o-reales-a-brasil',
    icon: 'mdi-beach',
    title: 'Dólares o reales para Brasil',
    text: 'El recargo del dólar turismo brasileño contra lo que cobra una casa acá.',
  },
  {
    to: '/api-cotizaciones-regionales',
    icon: 'mdi-api',
    title: 'La API regional',
    text: 'Endpoints, parámetros, series desde 1995 y el catálogo de fuentes.',
  },
  {
    to: '/cotizacion/real',
    icon: 'mdi-cash-multiple',
    title: 'El real en Uruguay',
    text: 'Qué paga y qué cobra cada casa de cambio uruguaya por reales.',
  },
  {
    to: '/cotizacion/peso-argentino',
    icon: 'mdi-cash',
    title: 'El peso argentino en Uruguay',
    text: 'El tablero de pesos argentinos casa por casa.',
  },
  {
    to: '/frontera/real-en-rivera',
    icon: 'mdi-map-marker-radius-outline',
    title: 'Cambio en la frontera',
    text: 'Reales en Rivera, Chuy y Artigas; pesos argentinos en Salto y Paysandú.',
  },
]

const title = 'El dólar en Argentina, Brasil y la región'
const description =
  'Los siete dólares argentinos, el PTAX y el turismo de Brasil, el referencial paraguayo, el observado chileno y el paralelo boliviano, con el de Uruguay.'
const canonicalUrl = 'https://cambio-uruguay.com/cotizaciones-de-la-region'

defineOgImageComponent('Cambio', {
  title: 'Cotizaciones de la región',
  subtitle: 'El dólar en Argentina, Brasil, Paraguay, Chile, Bolivia y Uruguay',
  tag: 'TABLERO REGIONAL',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Cotizaciones de la región',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'Dataset',
            name: 'Cotizaciones de la región (Argentina, Brasil, Paraguay, Chile, Bolivia, Uruguay)',
            description,
            url: canonicalUrl,
            inLanguage: 'es-UY',
            license: 'https://opensource.org/licenses/MIT',
            isAccessibleForFree: true,
            creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
            distribution: [
              {
                '@type': 'DataDownload',
                encodingFormat: 'application/json',
                contentUrl: 'https://api.cambio-uruguay.com/regional',
              },
              {
                '@type': 'DataDownload',
                encodingFormat: 'application/json',
                contentUrl: 'https://api.cambio-uruguay.com/regional/history',
              },
            ],
            temporalCoverage: '1995-01-02/..',
            spatialCoverage: ['Argentina', 'Brasil', 'Paraguay', 'Chile', 'Bolivia', 'Uruguay'],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.hero {
  position: relative;
  isolation: isolate;
  border-radius: 16px;
  padding: 28px 24px;
  background:
    radial-gradient(circle at 82% 16%, rgba(94, 154, 255, 0.24), transparent 34%),
    linear-gradient(135deg, #121b2e 0%, #17324f 58%, #123f52 100%);
  color: #f4f8ff;
}
.hero-lead {
  max-width: 74ch;
  margin-top: 0;
  color: rgba(244, 248, 255, 0.88);
}
.eyebrow {
  /* on-dark */
  display: inline-flex;
  align-items: center;
  margin-top: 0;
  margin-bottom: 12px;
  padding: 4px 12px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  color: #bcd8ff;
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.section-heading {
  margin-top: 0;
}
.section-lead {
  margin-top: 0;
  max-width: 80ch;
}
.alert-title {
  margin-top: 0;
}
.verdict {
  margin-top: 0;
}
.tile-value {
  margin-top: 0;
}
.flag {
  font-size: 1.25rem;
  line-height: 1;
}
.rate-big {
  margin-top: 0;
  font-size: var(--cu-font-section);
  font-weight: 700;
  line-height: 1.15;
}
.rate-unit {
  font-weight: 400;
  margin-left: 6px;
}
.market-list {
  margin-top: 0;
  padding-left: 0;
  list-style: none;
}
.market-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.875rem;
}
.market-item + .market-item {
  margin-top: 6px;
}
.market-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
}
.route-table :deep(td) {
  vertical-align: top;
}
.cross-table :deep(td) {
  font-variant-numeric: tabular-nums;
}
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--cu-font-list);
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.16);
}
</style>
