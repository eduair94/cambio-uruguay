<!--
THESIS: antes de gastar, las cuatro cuentas que deciden una PC: armar o comprar armada, qué placa y
qué procesador rinden más por dólar, qué piezas conviene comprar usadas y si los precios se mueven.
OWN-WORLD: lo que dicen los datos primero, en frases; después una tabla por pregunta, con la cantidad
de avisos detrás de cada cifra y el enlace a esos avisos.
Todo lo calcula sync_computadoras.ts (`classes/computadoras/analysis.ts`); acá sólo se escribe.
-->
<template>
  <VContainer class="pca">
    <VBreadcrumbs
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Computadoras usadas', to: localePath(COMPUTADORAS_PATH) },
        { title: 'Análisis de precios', disabled: true },
      ]"
      class="px-0 pb-2"
    />

    <PageHead title="¿Conviene armar una PC o comprarla armada?" align="start">
      Los números para decidir en Uruguay: cuánto rinde cada presupuesto, qué placa y qué procesador
      dan más por dólar, y qué piezas conviene comprar usadas.
      <template v-if="analysis">
        Salen de {{ analysis.counts.offers.toLocaleString('es-UY') }} ofertas leídas el
        {{ readAt }}.
      </template>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
    </PageHead>

    <VAlert v-if="payload.status === 'preparing'" type="info" variant="tonal" class="my-6">
      El primer análisis todavía no terminó. Mientras tanto, podés ver
      <NuxtLink :to="localePath(COMPUTER_COMPONENTS_PATH)">cuánto sale cada componente</NuxtLink>.
    </VAlert>
    <LoadError v-else-if="!analysis" class="my-6" @retry="refresh()" />

    <template v-else>
      <PageSection id="que-dicen" title="Lo que dicen los datos hoy">
        <ul class="cu-list-reset pca-findings">
          <li v-for="finding in findings" :key="finding.id" class="cu-surface pca-finding">
            <h3 class="cu-block-title">{{ finding.title }}</h3>
            <p>{{ finding.text }}</p>
          </li>
        </ul>
      </PageSection>

      <PageSection
        id="armar-o-comprar"
        title="¿Armar o comprar armada?"
        intro="Cuánto rinde, de 1 a 100, lo que se consigue con cada presupuesto para jugar."
        :note="`La PC armada es la del medio entre las usadas de escritorio que se venden por esa plata, con procesador y placa a la vista y sin fallas declaradas. Con menos de ${analysis.minSample} avisos no la publicamos.`"
      >
        <FactTable
          :headers="BUDGET_HEADERS"
          :items="analysis.budgets"
          caption="Armar o comprar armada"
        >
          <template #item.budgetUsd="{ item }">
            <NuxtLink class="cu-link cu-target" :to="builderLink(item.budgetUsd)">
              {{ computerUsd(item.budgetUsd) }}
            </NuxtLink>
          </template>
          <template #item.nuevo="{ item }">
            <PcBar v-if="item.nuevo" :value="item.nuevo.score" :max="100" />
            <span v-else class="cu-ink-soft">No alcanza</span>
          </template>
          <template #item.mixto="{ item }">
            <PcBar v-if="item.mixto" :value="item.mixto.score" :max="100" />
            <span v-else class="cu-ink-soft">No alcanza</span>
          </template>
          <template #item.armed="{ item }">
            <template v-if="item.armed">
              <PcBar :value="item.armed.medianScore" :max="100" />
              <span class="pca-detail">{{ item.armed.n }} avisos</span>
            </template>
            <span v-else class="cu-ink-soft">Pocos avisos</span>
          </template>
        </FactTable>
        <VBtn
          :to="localePath(PC_BUILDER_PATH)"
          color="primary"
          variant="flat"
          prepend-icon="mdi-desktop-tower"
        >
          Armar la mía con mi presupuesto
        </VBtn>
      </PageSection>

      <PageSection
        v-for="table in valueTables"
        :id="table.id"
        :key="table.id"
        :title="table.title"
        :intro="table.intro"
      >
        <DataTableTools
          :headers="VALUE_HEADERS"
          :items="table.rows"
          :noun="table.noun"
          :noun-gender="table.gender"
          :label="table.label"
        >
          <template #item.label="{ item }">
            <NuxtLink class="cu-link cu-target" :to="offersLink(item.slug)">
              {{ item.label }}
            </NuxtLink>
          </template>
          <template #item.score="{ item }"><PcBar :value="item.score" :max="100" /></template>
        </DataTableTools>
      </PageSection>

      <PageSection
        id="usado"
        title="Qué se ahorra comprando cada pieza usada"
        intro="La misma pieza, nueva y usada: precio del medio de cada lado y cuánto menos pide la usada."
      >
        <DataTableTools
          :headers="SAVING_HEADERS"
          :items="savings.cheaper"
          noun="piezas"
          label="las piezas usadas que piden menos"
        >
          <template #item.label="{ item }">
            <NuxtLink class="cu-link cu-target" :to="offersLink(item.slug, 'used')">
              {{ item.label }}
            </NuxtLink>
          </template>
        </DataTableTools>
        <p v-if="savings.dearer.length" class="cu-measure">
          <strong>Ojo:</strong> en {{ savings.dearer.length }} de las
          {{ analysis.savings.length }} piezas comparadas la usada no pide menos que la nueva ({{
            savings.dearer.map(row => row.label).join(', ')
          }}). Suele pasar cuando quien vende puso el precio que pagó y la nueva bajó después.
        </p>
      </PageSection>

      <PageSection
        v-if="payload.abroad.length"
        id="traer-de-eeuu"
        title="¿Conviene traer la pieza de EE.UU.?"
        :intro="`Cada pieza traída sola por courier, contra la más barata del mismo estado acá. Hoy sale menos traer ${worthBringing} de ${payload.abroad.length}.`"
        :note="`«Puesta acá» suma el impuesto de venta de Florida, el flete y, si la factura pasa de US$ ${USA_IVA_EXEMPTION_USD}, el IVA. Cuenta con que te quede franquicia: son ${FRANCHISE_MAX_SHIPMENTS} envíos y US$ ${FRANCHISE_ANNUAL_USD} por año. Lo de eBay y las otras tiendas de usados se compara con lo usado de acá. En el armador podés repartirlas en varias compras y restar lo que ya usaste.`"
      >
        <DataTableTools
          :headers="IMPORT_HEADERS"
          :items="payload.abroad"
          noun="piezas"
          label="las piezas de EE.UU."
        >
          <template #item.label="{ item }">
            <a class="cu-link cu-target" :href="item.url" target="_blank" rel="nofollow noopener">
              {{ item.label }}
            </a>
          </template>
        </DataTableTools>
        <VBtn :to="localePath(PC_BUILDER_PATH)" color="primary" variant="tonal">
          Ver qué combinación conviene en tu armado
        </VBtn>
      </PageSection>

      <PageSection
        v-if="analysis.trend"
        id="precios"
        title="¿Los precios suben o bajan?"
        :intro="`Las mismas piezas, del ${computerLongDate(analysis.trend.fromDay)} al ${computerLongDate(analysis.trend.toDay)}.`"
        note="Cada línea sigue la mediana de las mismas piezas desde el primer día. Todas usan la misma escala y la raya fina es el precio de arranque."
      >
        <FactTable
          :headers="TREND_HEADERS"
          :items="trendRows"
          caption="Movimiento de precios por rubro"
        >
          <template #item.name="{ item }">
            <span class="font-weight-medium">{{ item.name }}</span>
          </template>
          <template #item.line="{ item }">
            <PcTrendLine :values="item.values" :min="scale.min" :max="scale.max" />
          </template>
        </FactTable>
        <template v-if="movers.length">
          <h3 class="cu-block-title">Las piezas que más cambiaron</h3>
          <FactTable :headers="MOVER_HEADERS" :items="movers" caption="Piezas que más cambiaron">
            <template #item.label="{ item }">
              <NuxtLink class="cu-link cu-target" :to="offersLink(item.slug, item.state)">
                {{ item.label }}
              </NuxtLink>
            </template>
          </FactTable>
        </template>
      </PageSection>
    </template>

    <PageSection id="como-se-calcula" class="cu-gap-above" title="Cómo se calcula">
      <ul class="cu-list cu-measure pca-list">
        <li>
          <strong>Son precios pedidos, no de venta.</strong> Nadie publica cuánto se pagó. Usamos la
          mediana, el precio que parte los avisos en dos mitades, para que uno disparatado no la
          mueva, y pedimos al menos tres avisos por pieza.
        </li>
        <li>
          <strong>El índice de rendimiento es nuestro.</strong> Ordena procesadores y placas de 1 a
          100 según su generación y su gama. Sirve para comparar dos opciones; no son cuadros por
          segundo.
        </li>
        <li>
          <strong>«Puntos por US$ 100» no elige solo.</strong> Lo muy barato rinde mucho por dólar y
          no alcanza para jugar a lo de hoy. Mirá primero el rendimiento que necesitás y después
          quién te lo da por menos.
        </li>
        <li>
          <strong>El armado incluye todo lo de la torre.</strong> Fuente, gabinete y cooler también
          suman. Monitor, teclado, mouse y Windows van aparte, igual que en la usada.
        </li>
      </ul>
    </PageSection>

    <FaqSection :items="faq" heading="Preguntas frecuentes" :expanded="true" :ad="false" />
    <PageNextSteps :links="NEXT" class="cu-gap-above" />
  </VContainer>
</template>

<script setup lang="ts">
import {
  COMPUTADORAS_PATH,
  COMPUTER_COMPONENTS_PATH,
  COMPUTER_NOTEBOOKS_PATH,
  computerLongDate,
  computerUsd,
} from '~/utils/computadoras'
import {
  FRANCHISE_ANNUAL_USD,
  FRANCHISE_MAX_SHIPMENTS,
  USA_IVA_EXEMPTION_USD,
} from '~/utils/importRules'
import {
  pcAnalysisFaq,
  pcFindings,
  pcPct,
  pcSavingsSplit,
  pcValueTable,
  PC_VALUE_FLOOR,
  type PcAnalysisResponse,
  type PcSavingRow,
  type PcValueTableRow,
} from '~/utils/pcAnalysis'
import {
  PC_ANALYSIS_PATH,
  PC_BUILDER_PATH,
  PC_DEFAULT_BUDGET,
  PC_PARTS_PATH,
  PC_ROLE_LABEL,
  PC_ROLE_PLURAL,
} from '~/utils/pcBuilder'
import { pcUsWhere, type PcImportRow } from '~/utils/pcImport'
import { pcOffersOf } from '~/utils/pcOffers'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const localePath = useLocalePath()
const { data, refresh } = await useAsyncData('analisis-computadoras', () =>
  $fetch<PcAnalysisResponse>('/api/computadoras/analisis')
)
const payload = computed<PcAnalysisResponse>(
  () => data.value ?? { status: 'unavailable', analysis: null, abroad: [] }
)
const analysis = computed(() => payload.value.analysis)
const readAt = computed(() => computerLongDate(analysis.value?.generatedAt))

const findings = computed(() => (analysis.value ? pcFindings(analysis.value) : []))
const faq = computed(() => pcAnalysisFaq(analysis.value))
const savings = computed(() => pcSavingsSplit(analysis.value?.savings ?? []))

const builderLink = (budget: number) => ({
  path: localePath(PC_BUILDER_PATH),
  query: budget === PC_DEFAULT_BUDGET ? {} : { presupuesto: String(budget) },
})
function offersLink(slug: string, state?: 'new' | 'used') {
  const { path, query } = pcOffersOf(slug, state)
  return { path: localePath(path), query }
}

// ── Las tablas ─────────────────────────────────────────────────────────────
const BUDGET_HEADERS = [
  { key: 'budgetUsd', title: 'Presupuesto' },
  { key: 'mixto', title: 'Armar con nuevo y usado' },
  { key: 'nuevo', title: 'Armar todo nuevo' },
  { key: 'armed', title: 'Comprar armada y usada' },
]
const usdCell = (usd: number | null, n: number) =>
  usd ? `${computerUsd(usd)} (${n.toLocaleString('es-UY')})` : '—'
const perCell = (row: PcValueTableRow) =>
  row.per100 == null
    ? '—'
    : `${row.per100.toLocaleString('es-UY')} ${row.per100 === row.usedPer100 ? 'usado' : 'nuevo'}`
const VALUE_HEADERS: DataTableToolsHeader<PcValueTableRow>[] = [
  { key: 'label', title: 'Modelo' },
  { key: 'score', title: 'Rendimiento', filterable: false },
  {
    key: 'newUsd',
    title: 'Nuevo (avisos)',
    align: 'end',
    filterable: false,
    text: row => usdCell(row.newUsd, row.newN),
    sortValue: row => row.newUsd,
  },
  {
    key: 'usedUsd',
    title: 'Usado (avisos)',
    align: 'end',
    filterable: false,
    text: row => usdCell(row.usedUsd, row.usedN),
    sortValue: row => row.usedUsd,
  },
  {
    key: 'per100',
    title: 'Puntos por US$ 100',
    align: 'end',
    filterable: false,
    text: perCell,
    sortValue: row => row.per100,
  },
]
const valueTables = computed(() =>
  analysis.value
    ? [
        {
          id: 'placas',
          title: 'Placas de video: cuál rinde más por dólar',
          intro:
            'Primero las que llegan al nivel de una RTX 2060 y reciben drivers para juegos, de la que más rinde por dólar a la que menos. Abajo, las demás.',
          noun: 'placas',
          gender: 'f' as const,
          label: 'las placas de video',
          rows: pcValueTable(analysis.value.gpus, PC_VALUE_FLOOR.gpu),
        },
        {
          id: 'procesadores',
          title: 'Procesadores: cuál rinde más por dólar',
          intro:
            'Primero los que llegan al nivel de un Ryzen 5 3600, del que más rinde por dólar al que menos. Antes de elegir uno barato mirá su mother: a veces lo que ahorrás se va en ella.',
          noun: 'procesadores',
          gender: 'm' as const,
          label: 'los procesadores',
          rows: pcValueTable(analysis.value.cpus, PC_VALUE_FLOOR.cpu),
        },
      ]
    : []
)
const SAVING_HEADERS: DataTableToolsHeader<PcSavingRow>[] = [
  { key: 'label', title: 'Pieza' },
  { key: 'role', title: 'Rubro', text: row => PC_ROLE_LABEL[row.role] },
  {
    key: 'newUsd',
    title: 'Nueva (avisos)',
    align: 'end',
    filterable: false,
    text: row => usdCell(row.newUsd, row.newN),
    sortValue: row => row.newUsd,
  },
  {
    key: 'usedUsd',
    title: 'Usada (avisos)',
    align: 'end',
    filterable: false,
    text: row => usdCell(row.usedUsd, row.usedN),
    sortValue: row => row.usedUsd,
  },
  {
    key: 'savingPct',
    title: 'Ahorro',
    align: 'end',
    filterable: false,
    text: row => `${row.savingPct} % (${computerUsd(row.savingUsd)})`,
    sortValue: row => row.savingPct,
  },
]

const worthBringing = computed(() => payload.value.abroad.filter(row => row.savingUsd > 0).length)
const IMPORT_HEADERS: DataTableToolsHeader<PcImportRow>[] = [
  { key: 'label', title: 'Pieza' },
  { key: 'role', title: 'Rubro', text: row => PC_ROLE_LABEL[row.role] },
  { key: 'condition', title: 'Dónde', text: pcUsWhere },
  {
    key: 'usUsd',
    title: 'Allá',
    align: 'end',
    filterable: false,
    text: row => computerUsd(row.usUsd),
  },
  {
    key: 'landedUsd',
    title: 'Puesta acá',
    align: 'end',
    filterable: false,
    text: row => `${computerUsd(row.landedUsd)}${row.taxFree ? '' : ' con IVA'}`,
  },
  {
    key: 'localUsd',
    title: 'Comprada acá',
    align: 'end',
    filterable: false,
    text: row => computerUsd(row.localUsd),
  },
  {
    key: 'savingUsd',
    title: 'Diferencia',
    align: 'end',
    filterable: false,
    text: row => `${computerUsd(Math.abs(row.savingUsd))} ${row.savingUsd >= 0 ? 'menos' : 'más'}`,
  },
]

const TREND_HEADERS = [
  { key: 'name', title: 'Rubro' },
  { key: 'line', title: 'Evolución' },
  { key: 'change', title: 'Cambio', align: 'end' as const },
  { key: 'n', title: 'Piezas seguidas', align: 'end' as const },
]
const stateName = (state: 'new' | 'used') => (state === 'new' ? 'nuevo' : 'usado')
const trendRows = computed(() =>
  (analysis.value?.trend?.roles ?? []).map(row => ({
    name: `${PC_ROLE_PLURAL[row.role]}, ${stateName(row.state)}`,
    values: row.points.map(point => point.index),
    change: pcPct(row.pct),
    n: row.n,
  }))
)
/** Una escala para todas las líneas, de al menos ±10 %. */
const scale = computed(() => {
  const all = trendRows.value.flatMap(row => row.values)
  return { min: Math.min(90, ...all), max: Math.max(110, ...all) }
})
const MOVER_HEADERS = [
  { key: 'label', title: 'Pieza' },
  { key: 'stateName', title: 'Estado' },
  { key: 'from', title: 'Antes', align: 'end' as const },
  { key: 'to', title: 'Hoy', align: 'end' as const },
  { key: 'change', title: 'Cambio', align: 'end' as const },
]
const movers = computed(() =>
  (analysis.value?.trend?.parts ?? []).slice(0, 10).map(row => ({
    slug: row.slug,
    label: row.label,
    state: row.state,
    stateName: row.state === 'new' ? 'Nuevo' : 'Usado',
    from: computerUsd(row.fromUsd),
    to: computerUsd(row.toUsd),
    change: pcPct(row.pct),
  }))
)

const NEXT = [
  {
    label: 'Armar una PC con tu presupuesto',
    to: PC_BUILDER_PATH,
    note: 'Con las ofertas de hoy y piezas que entran entre sí.',
  },
  {
    label: 'Todas las piezas publicadas',
    to: PC_PARTS_PATH,
    note: 'Con el precio de cada aviso contra la mediana de su pieza.',
  },
  {
    label: 'Precios de notebooks usadas',
    to: COMPUTER_NOTEBOOKS_PATH,
    note: 'Por marca, procesador y generación.',
  },
]

const { canonicalUrl } = usePageSeo(() => ({
  path: PC_ANALYSIS_PATH,
  title: '¿Armar una PC o comprarla armada en Uruguay?',
  description:
    'Qué rinde más con tu presupuesto, qué placa y qué procesador dan más por dólar y qué piezas conviene comprar usadas, con precios de hoy en Uruguay.',
  crumb: 'Análisis de precios',
  parents: [{ label: 'Computadoras usadas', path: COMPUTADORAS_PATH }],
  type: 'website',
  card: { subtitle: 'Precios de hoy, nuevos y usados', tag: 'ANÁLISIS' },
  robots: payload.value.status === 'ok' ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>

<style scoped>
.pca-findings {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: var(--cu-space-4);
}
.pca-finding {
  display: grid;
  gap: var(--cu-space-2);
  align-content: start;
  padding: var(--cu-space-4);
}
.pca-finding > * {
  margin: 0;
}
.pca-detail {
  display: block;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.pca-list {
  display: grid;
  gap: var(--cu-space-2);
}
</style>
