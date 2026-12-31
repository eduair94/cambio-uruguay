<!--
  The report of one home, for the owner or to be sent to them: what it asks against similar ones, the
  weeks each price takes, its zone and the adverts behind the figure. Anybody with the link reads it.
-->
<template>
  <VContainer v-if="report" class="panel-report" data-testid="panel-report">
    <PageHead
      align="start"
      eyebrow="INFORME DE PRECIO"
      icon="mdi-home-analytics"
      :title="home.title"
    >
      <span translate="no">{{ place }}</span>
      <template v-if="panelSize(home)"> · {{ panelSize(home) }}</template> ·
      <span>{{ home.operation === 'rent' ? 'En alquiler' : 'En venta' }}</span>
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      <template #after>
        <div class="cu-actions d-print-none">
          <VBtn
            v-if="home.url"
            :href="home.url"
            target="_blank"
            rel="noopener noreferrer nofollow"
            variant="tonal"
            prepend-icon="mdi-open-in-new"
            >Ver el aviso</VBtn
          >
          <VBtn variant="tonal" prepend-icon="mdi-printer-outline" @click="print">Imprimir</VBtn>
          <VBtn
            variant="tonal"
            prepend-icon="mdi-home-analytics"
            :to="localePath(PROPERTY_PANEL_PATH)"
            >Panel para dueños</VBtn
          >
        </div>
      </template>
    </PageHead>

    <div class="panel-report__row cu-gap-below">
      <SurfaceCard>
        <h2 class="cu-block-title">El precio</h2>
        <p class="cu-page-title mb-1" data-testid="report-price">{{ panelPrice(home.price) }}</p>
        <p v-if="home.currencyInferred" class="text-body-2 text-warning mb-1">
          El portal dice pesos. Hay que corregir la moneda.
        </p>
        <template v-if="home.estimate">
          <p class="font-weight-bold">
            <span>{{ signedPct(home.estimate.gapPct) }}</span> ·
            <span>{{ VERDICT[priceStateOf(home.estimate.gapPct)] }}</span>
          </p>
          <RangeScale
            :min="scale.min"
            :max="scale.max"
            :band="[home.estimate.lowUsd, home.estimate.highUsd]"
            :median="home.estimate.usd"
            :value="home.priceUsd"
            value-label="Este aviso"
            :label="scaleInWords"
            class="my-4"
          />
          <p>
            <span>Las parecidas piden cerca de</span>{{ ' ' }}
            <strong>{{ money(home.estimate.usd) }}</strong
            >. <span>Ocho de cada diez están en este rango:</span>{{ ' ' }}
            <strong>{{ money(home.estimate.lowUsd) }}</strong> –
            <strong>{{ money(home.estimate.highUsd) }}</strong
            >.
          </p>
          <p class="text-body-2 text-medium-emphasis">
            Comparada con {{ formatNumber(home.estimate.n, 0) }} avisos parecidos.
          </p>
        </template>
        <p v-else>No hay avisos parecidos suficientes para decir si está en precio.</p>
      </SurfaceCard>

      <SurfaceCard>
        <h2 class="cu-block-title">El tiempo</h2>
        <FactsGrid v-if="facts.length" :facts="facts" class="mb-4" />
        <p v-if="weeks.length || home.time" class="text-body-2 text-medium-emphasis">
          Que un aviso se vaya no prueba que se alquiló: puede vencer o bajarlo el dueño.
        </p>
        <p v-else class="text-body-2 text-medium-emphasis">
          Todavía no tenemos historia suficiente para decir cuánto tardan en irse las parecidas.
        </p>
      </SurfaceCard>
    </div>

    <PageSection v-if="weeks.length" id="semanas" title="Cuánto tardan en irse a cada precio">
      <p>
        <strong>Semanas</strong> hasta que se fue la mitad de los avisos parecidos, desde el día en
        que se publicaron.
      </p>
      <FactTable :headers="WEEK_HEADERS" :items="weeks">
        <template #[`item.usd`]="{ item }">{{ money(item.usd) }}</template>
      </FactTable>
    </PageSection>

    <PageSection v-if="report.zone" id="zona">
      <template #title
        ><span translate="no">{{ panelPlace(report.zone) }}</span> ·
        <span>{{ panelZoneKind(report.zone.id) }}</span></template
      >
      <PropertyPanelZoneFacts :zone="report.zone" :usd-uyu="report.usdUyu" />
    </PageSection>

    <PageSection v-if="tiles.length" id="parecidas" title="Las más parecidas entre las publicadas">
      <PhotoTiles :items="tiles" icon="mdi-home-outline" />
    </PageSection>

    <p class="text-body-2 text-medium-emphasis cu-gap-above">
      <span>Calculado con los avisos del</span>{{ ' ' }}
      <strong>{{ closedDay(report.generatedAt, locale) }}</strong
      >. <span>Compara precios pedidos: no es una tasación.</span>
    </p>
  </VContainer>
</template>

<script setup lang="ts">
import { closedDay } from '~/utils/closedListings'
import { formatNumber } from '~/utils/format'
import {
  askingGapLabel,
  propertyEstimateMoney,
  signedPct,
  weeksLabel,
} from '~/utils/propertyEstimate'
import {
  panelPlace,
  panelPrice,
  panelSize,
  panelWeeks,
  panelWeeksRange,
  panelZoneKind,
  priceStateOf,
  PROPERTY_PANEL_PATH,
  propertyPanelReportPath,
  type PanelReport,
} from '~/utils/propertyPanel'
import { comparableTiles } from '~/utils/propertyEstimateTiles'

const route = useRoute()
const localePath = useLocalePath()
const { locale } = useI18n()
const id = computed(() => String(route.params.id))

const { data: report, error } = await useFetch<PanelReport>(
  () => `/api/property-panel/informe/${encodeURIComponent(id.value)}`,
  { key: `property-panel-report-${id.value}` }
)
if (error.value || !report.value) {
  const statusCode = error.value?.statusCode ?? 404
  throw createError({
    statusCode,
    statusMessage:
      statusCode === 404 ? 'El aviso ya no está publicado' : 'No pudimos armar el informe',
    fatal: true,
  })
}

const home = computed(() => report.value!.home)
const place = computed(() =>
  [home.value.neighborhood, home.value.department].filter(Boolean).join(', ')
)
const { canonicalUrl } = usePageSeo(() => ({
  path: propertyPanelReportPath(id.value),
  title: `Informe de precio: ${home.value.title}`,
  description:
    'Cuánto pide esta propiedad contra las parecidas de su zona, cuánto llevan publicadas y cuánto suelen tardar en irse los avisos.',
  crumb: 'Informe de precio',
  parents: [{ label: 'Panel para dueños', path: PROPERTY_PANEL_PATH }],
  type: 'website',
  robots: 'noindex, nofollow',
  fixedImage: true,
}))

const VERDICT = {
  above: 'Pide más que las parecidas',
  price: 'Está en precio',
  below: 'Pide menos que las parecidas',
  unlike: 'Es muy distinta de las parecidas: revisá sus metros',
} as const
const WEEK_HEADERS = [
  { key: 'label', title: 'Si pide' },
  { key: 'usd', title: 'Precio' },
  { key: 'weeks', title: 'Semanas' },
]
const money = (usd: number): string =>
  propertyEstimateMoney(usd, home.value.operation, home.value.price.currency, report.value!.usdUyu)

const scale = computed(() => {
  const { lowUsd, highUsd } = home.value.estimate!
  const low = Math.min(lowUsd, home.value.priceUsd)
  const high = Math.max(highUsd, home.value.priceUsd)
  const room = (high - low) * 0.12
  return { min: Math.max(0, low - room), max: high + room }
})
const scaleInWords = computed(() => {
  const { usd, lowUsd, highUsd } = home.value.estimate!
  return `Estimado ${money(usd)}, entre ${money(lowUsd)} y ${money(highUsd)}. Este aviso: ${panelPrice(home.value.price)}`
})
const facts = computed(() => {
  const { days, zoneDays, time } = home.value
  const left = panelWeeksRange(time)
  return [
    days !== null && {
      label: 'Semanas publicada',
      value: formatNumber(panelWeeks(days), 0),
    },
    zoneDays !== null && {
      label: 'Las de su zona',
      value: formatNumber(panelWeeks(zoneDays), 0),
    },
    left !== null && { label: 'Semanas hasta irse', value: left },
  ].filter(stat => stat !== false)
})
const weeks = computed(() =>
  home.value.estimate
    ? report.value!.weeks.map(step => ({
        label: askingGapLabel(step),
        usd: home.value.estimate!.usd * (1 + step.gapPct / 100),
        weeks: weeksLabel(step.halfWeeks),
      }))
    : []
)
const tiles = computed(() =>
  comparableTiles(report.value!.comparables).map(tile => ({ ...tile, href: localePath(tile.href) }))
)
const print = () => window.print()
</script>

<style scoped>
.panel-report__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cu-space-4);
}
@media (max-width: 959px) {
  .panel-report__row {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}
@media print {
  .panel-report__row {
    break-inside: avoid;
  }
}
</style>
