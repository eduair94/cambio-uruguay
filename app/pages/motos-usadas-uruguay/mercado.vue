<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs
      :items="[
        { title: 'Motos usadas', to: localePath(MOTOS_PATH) },
        { title: 'Informe del mercado' },
      ]"
      class="px-0 mb-2"
    />

    <header class="mb-6">
      <h1 class="cu-page-title mb-2">El mercado de motos usadas en Uruguay</h1>
      <p class="text-body-1 mb-3">
        Qué hay a la venta hoy, en qué cilindrada, de qué marca, a qué precio y cuánto pierde por
        año cada modelo.
        <template v-if="report">
          Sale de
          <strong>{{ advertsLabel }} avisos</strong> vigentes de
          <strong>{{ report.brands.length }} marcas</strong>, leídos todos los días en Mercado Libre
          y en las tarjetas de Facebook Marketplace.
          <template v-if="dateLabel">Datos del {{ dateLabel }}.</template>
        </template>
      </p>
      <VAlert type="info" variant="outlined" density="comfortable" icon="mdi-information-outline">
        <strong>Esto mide oferta, no ventas.</strong> En Uruguay no se publica cuántas motos usadas
        se transfieren por modelo, así que cuando acá dice «el modelo con más avisos» quiere decir
        eso y nada más: puede ser el más buscado o el que más cuesta vender.
      </VAlert>
    </header>

    <VAlert v-if="!report" type="info" variant="outlined" class="mb-4">
      El informe se está calculando. Volvé en unos minutos.
    </VAlert>

    <template v-else>
      <section class="cu-gap-below">
        <h2 class="cu-section-title mb-3">El mercado en cuatro números</h2>
        <VRow>
          <VCol v-for="card in headline" :key="card.label" cols="6" md="3">
            <div class="report-card">
              <p class="text-caption text-medium-emphasis mb-1">{{ card.label }}</p>
              <p class="text-h6 font-weight-bold mb-0">{{ card.value }}</p>
              <p class="text-caption text-medium-emphasis mb-0">{{ card.note }}</p>
            </div>
          </VCol>
        </VRow>
      </section>

      <section v-if="report.displacements.length" class="cu-gap-below">
        <h2 class="cu-section-title mb-3">Cuántas motos hay en cada cilindrada</h2>
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th scope="col">Cilindrada</th>
              <th scope="col">Avisos</th>
              <th scope="col">Parte de la oferta</th>
              <th scope="col">Precio mediano</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in report.displacements" :key="row.band">
              <td data-label="" class="cu-cell-title">{{ row.label }}</td>
              <td data-label="Avisos">{{ row.adverts.toLocaleString('es-UY') }}</td>
              <td data-label="Parte de la oferta">
                {{ motoReportPercent(row.adverts / report.adverts) }}
              </td>
              <td data-label="Precio mediano">
                {{ row.medianUsd ? motoUsd(row.medianUsd) : 'sin muestra' }}
              </td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-body-2 text-medium-emphasis report-note">
          La fila de los avisos sin cilindrada declarada, cuando aparece, son los que no la dicen en
          el título y cuya ficha propia todavía no se leyó. No entran en ningún tramo: la ausencia
          del dato se publica, no se reparte entre los demás.
        </p>
      </section>

      <section v-if="report.brands.length" class="cu-gap-below">
        <h2 class="cu-section-title mb-3">Qué marcas tienen más avisos</h2>
        <DataTableTools :headers="brandHeaders" noun="marcas" :items="topBrands">
          <template #item.share="{ item: brand }">
            {{ motoReportPercent(brand.adverts / report.adverts) }}
          </template>
          <template #item.medianUsd="{ item: brand }">
            {{ brand.medianUsd ? motoUsd(brand.medianUsd) : 'sin muestra' }}
          </template>
        </DataTableTools>
        <p class="text-body-2 text-medium-emphasis report-note">
          La mediana de una marca mezcla todas sus cilindradas y todos sus años: sirve para ubicarla
          frente a las demás, no para tasar una moto. Para eso está
          <NuxtLink :to="localePath(MOTO_VALUATION_PATH)">cuánto vale mi moto</NuxtLink>, que
          compara contra el mismo modelo y año.
        </p>
      </section>

      <section v-if="composition.length" class="cu-gap-below">
        <h2 class="cu-section-title mb-3">Qué se ofrece: tipo, motor y quién vende</h2>
        <VRow>
          <VCol v-for="block in composition" :key="block.title" cols="12" md="4">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ block.title }}</h3>
            <ul class="report-list cu-list-reset">
              <li v-for="row in block.rows" :key="row.label">
                <span>{{ row.label }}</span>
                <strong>{{ motoReportPercent(row.adverts / report.adverts, 0) }}</strong>
              </li>
            </ul>
          </VCol>
        </VRow>
      </section>

      <section v-if="depreciation.keeps.length" class="cu-gap-below">
        <h2 class="cu-section-title mb-3">Cuánto pierde por año cada modelo</h2>
        <p class="text-body-2 mb-3">
          Es la pendiente de la mediana de lo que se pide por el mismo modelo en cada año, no una
          tasación: sólo se publica un modelo con al menos dos años medidos.
        </p>
        <VTable class="cu-mobile-cards cu-stack-md" density="comfortable">
          <thead>
            <tr>
              <th scope="col">Modelo</th>
              <th scope="col">Pierde por año</th>
              <th scope="col">Años medidos</th>
              <th scope="col">Avisos</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in depreciation.keeps" :key="`keeps-${row.slug}`">
              <td data-label="" class="cu-cell-title">{{ row.brand }} {{ row.model }}</td>
              <td data-label="Pierde por año">{{ motoReportPercent(row.annualDrop) }}</td>
              <td data-label="Años medidos">{{ yearRange(row) }}</td>
              <td data-label="Avisos">{{ row.adverts.toLocaleString('es-UY') }}</td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-body-2 text-medium-emphasis report-note">
          Los que más pierden, de los medidos:
          <template v-for="(row, index) in depreciation.loses" :key="`loses-${row.slug}`">
            <template v-if="index">, </template>{{ row.brand }} {{ row.model }} ({{
              motoReportPercent(row.annualDrop)
            }}) </template
          >.
        </p>
      </section>

      <section v-if="report.budgets.length" class="cu-gap-below">
        <h2 class="cu-section-title mb-3">Qué compra cada presupuesto</h2>
        <VRow>
          <VCol v-for="budget in report.budgets" :key="budget.maxUsd" cols="12" sm="6" md="4">
            <div class="report-card">
              <p class="text-subtitle-1 font-weight-bold mb-1">
                Hasta {{ motoUsd(budget.maxUsd) }}
              </p>
              <p class="text-caption text-medium-emphasis mb-2">
                {{ budget.adverts.toLocaleString('es-UY') }} avisos ({{
                  motoReportPercent(budget.adverts / report.adverts, 0)
                }}
                de la oferta)
              </p>
              <ul v-if="budget.models.length" class="report-list cu-list-reset">
                <li v-for="model in budget.models.slice(0, 5)" :key="model.slug || model.model">
                  <span>{{ model.brand }} {{ model.model }}</span>
                  <strong>{{ model.adverts.toLocaleString('es-UY') }}</strong>
                </li>
              </ul>
              <p v-else class="text-body-2 text-medium-emphasis mb-0">
                Ningún modelo de este tramo llega a la muestra mínima.
              </p>
            </div>
          </VCol>
        </VRow>
      </section>

      <section class="mb-6">
        <h2 class="cu-section-title mb-3">Qué no dice este informe</h2>
        <ul class="report-caveats">
          <li v-for="line in report.caveats" :key="line">{{ line }}</li>
          <li>
            No hay oportunidades de motos. La regla que las hace válidas en autos compara dentro de
            una cohorte cerrada (modelo, año, versión, motor y caja) y en motos no hay un
            equivalente medido todavía.
          </li>
          <li>Se recalcula todos los días con la corrida del directorio.</li>
        </ul>
      </section>

      <section>
        <h2 class="cu-section-title mb-3">Seguir por acá</h2>
        <div class="report-chips">
          <NuxtLink
            v-for="link in related"
            :key="link.to"
            :to="localePath(link.to)"
            class="report-chip"
          >
            <strong>{{ link.label }}</strong>
            <span>{{ link.note }}</span>
          </NuxtLink>
        </div>
      </section>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import {
  MOTOS_PATH,
  MOTO_FUEL_LABEL,
  MOTO_SELLER_LABEL,
  MOTO_TYPE_LABEL,
  motoLongDate,
  motoUsd,
} from '~/utils/motos'
import { MOTO_VALUATION_PATH } from '~/utils/motoValuation'
import type { DataTableToolsHeader } from '~/utils/tableTools'
import {
  MOTO_REPORT_NO_DATA_LABEL,
  MOTO_REPORT_PATH,
  MOTO_REPORT_PUBLISHED_ON,
  motoReportDepreciationEdges,
  motoReportPercent,
  type MotoMarketReport,
  type MotoReportDepreciation,
} from '~/utils/motosReport'

const localePath = useLocalePath()

const { data } = await useAsyncData('moto-market-report', () =>
  $fetch<MotoMarketReport | null>('/api/motos/mercado').catch(() => null)
)

const report = computed(() => data.value ?? null)
const advertsLabel = computed(() => (report.value?.adverts ?? 0).toLocaleString('es-UY'))
const dateLabel = computed(() => motoLongDate(report.value?.generatedAt))
const topBrands = computed(() => (report.value?.brands ?? []).slice(0, 20))

const brandHeaders: DataTableToolsHeader<(typeof topBrands.value)[number]>[] = [
  { title: 'Marca', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Avisos', key: 'adverts', text: brand => brand.adverts.toLocaleString('es-UY') },
  {
    title: 'Parte de la oferta',
    key: 'share',
    text: brand => motoReportPercent(brand.adverts / (report.value?.adverts ?? 0)),
    sortValue: brand => brand.adverts,
  },
  {
    title: 'Precio mediano',
    key: 'medianUsd',
    text: brand => (brand.medianUsd ? motoUsd(brand.medianUsd) : 'sin muestra'),
  },
]
const depreciation = computed(() => motoReportDepreciationEdges(report.value?.depreciation ?? []))

/** El tramo de cilindrada con más avisos: el número que resume la composición en una línea. */
const biggestBand = computed(() =>
  (report.value?.displacements ?? []).reduce<MotoMarketReport['displacements'][number] | null>(
    (best, row) => (!best || row.adverts > best.adverts ? row : best),
    null
  )
)

const dealerShare = computed(() => {
  const rows = report.value?.sellers ?? []
  const dealer = rows.find(row => row.sellerType === 'dealer')?.adverts ?? 0
  const known = rows
    .filter(row => row.sellerType !== 'sin-dato')
    .reduce((total, row) => total + row.adverts, 0)
  return known > 0 ? dealer / known : null
})

const headline = computed(() => {
  const value = report.value
  if (!value) return []
  return [
    {
      label: 'Avisos vigentes',
      value: advertsLabel.value,
      note: `${value.brands.length} marcas`,
    },
    {
      label: 'Cilindrada más ofrecida',
      value: biggestBand.value?.label ?? 'sin dato',
      note: biggestBand.value
        ? `${motoReportPercent(biggestBand.value.adverts / value.adverts, 0)} de la oferta`
        : 'el informe todavía no la calcula',
    },
    {
      label: 'Precio mediano de ese tramo',
      value: biggestBand.value?.medianUsd ? motoUsd(biggestBand.value.medianUsd) : 'sin muestra',
      note: 'lo que se pide, no lo que se paga',
    },
    {
      label: 'Vende una agencia',
      value: dealerShare.value === null ? 'sin dato' : motoReportPercent(dealerShare.value, 0),
      note: 'de los avisos que declaran quién vende',
    },
  ]
})

const composition = computed(() => {
  const value = report.value
  if (!value) return []
  const label = (map: Record<string, string>, key: string) =>
    key === 'sin-dato' ? MOTO_REPORT_NO_DATA_LABEL : (map[key] ?? key)
  const blocks = [
    {
      title: 'Tipo de moto',
      rows: value.types.map(row => ({
        label: label(MOTO_TYPE_LABEL, row.type),
        adverts: row.adverts,
      })),
    },
    {
      title: 'Motor',
      rows: value.fuels.map(row => ({
        label: label(MOTO_FUEL_LABEL, row.fuel),
        adverts: row.adverts,
      })),
    },
    {
      title: 'Quién vende',
      rows: value.sellers.map(row => ({
        label: label(MOTO_SELLER_LABEL, row.sellerType),
        adverts: row.adverts,
      })),
    },
  ]
  return blocks.filter(block => block.rows.length > 0)
})

const related = [
  {
    to: MOTOS_PATH,
    label: 'Motos usadas, aviso por aviso',
    note: 'el directorio con filtros por cilindrada, tipo y precio',
  },
  {
    to: MOTO_VALUATION_PATH,
    label: '¿Cuánto vale mi moto?',
    note: 'contra el mismo modelo y año, no contra el mercado entero',
  },
  {
    to: '/conviene-auto-moto-o-omnibus-uruguay',
    label: '¿Moto, auto u ómnibus?',
    note: 'el costo por mes de cada uno, según el trayecto',
  },
]

const yearRange = (row: MotoReportDepreciation): string => {
  const years = row.points.map(point => point.year).sort((a, b) => a - b)
  const first = years[0]
  const last = years[years.length - 1]
  return first !== undefined && last !== undefined && first !== last
    ? `${first}–${last}`
    : `${first ?? '—'}`
}

const canonical = `https://cambio-uruguay.com${MOTO_REPORT_PATH}`
const title = 'Mercado de motos usadas en Uruguay'
// La cifra del día al frente: una descripción con el número corre a ~1,4 % de CTR en este sitio y
// una genérica a 0,03–0,2 % desde la misma posición. Las dos entran en 155 (151 con cinco dígitos
// de avisos, 148 la otra), y la SEGUNDA existe porque la primera, sin informe, publicaba «0 motos
// usadas a la venta hoy» — una cifra falsa en el único renglón que el SERP imprime, y el día del
// deploy es el estado normal: el job no corrió todavía.
const description = computed(() =>
  report.value
    ? `${advertsLabel.value} motos usadas a la venta: cuántas por cilindrada y marca, el precio mediano de cada una, la depreciación por modelo y qué compra cada presupuesto.`
    : 'Las motos usadas a la venta hoy por cilindrada y marca, con el precio mediano de cada una, la depreciación por modelo y qué compra cada presupuesto.'
)

useSeoMeta({
  title: `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  ogType: 'article',
  twitterCard: 'summary_large_image',
})

defineOgImageComponent('Cambio', {
  title: 'Mercado de motos usadas',
  subtitle: 'Cilindrada, marcas, depreciación y presupuesto',
  tag: 'INFORME',
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonical }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            headline: title,
            description: description.value,
            url: canonical,
            datePublished: MOTO_REPORT_PUBLISHED_ON,
            dateModified: report.value?.generatedAt || MOTO_REPORT_PUBLISHED_ON,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Motos usadas',
                item: `https://cambio-uruguay.com${MOTOS_PATH}`,
              },
              { '@type': 'ListItem', position: 2, name: 'Informe del mercado', item: canonical },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.report-card {
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 12px 14px;
  height: 100%;
}
.report-list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.15);
}
.report-caveats {
  margin: 0;
  padding-left: 20px;
}
.report-caveats li {
  margin-top: 6px;
}
.report-note {
  margin-top: 8px;
}
.report-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.report-chip {
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: 12px;
  padding: 8px 12px;
  font-size: var(--cu-font-list);
}
.report-chip span {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.8rem;
}
</style>
