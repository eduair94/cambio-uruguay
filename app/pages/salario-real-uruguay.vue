<template>
  <VContainer class="salario-real py-8" style="max-width: 1100px">
    <VBreadcrumbs :items="crumbs" class="px-0 pb-2" />

    <header class="mb-6">
      <VChip color="primary" variant="tonal" size="small" class="mb-3">
        Datos del INE<template v-if="latestLabel">
          · último mes publicado: {{ latestLabel }}</template
        >
      </VChip>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-3">
        Salario real en Uruguay: ¿los sueldos le ganan a la inflación?
      </h1>
      <p v-if="verdictText" class="text-body-1" style="max-width: 68ch">{{ verdictText }}</p>
      <p v-if="sectorText" class="text-body-2 text-medium-emphasis" style="max-width: 68ch">
        {{ sectorText }}
      </p>
    </header>

    <section class="mb-8" aria-label="Las cuatro cifras del último año">
      <VRow dense>
        <VCol v-for="m in metrics" :key="m.label" cols="6" md="3">
          <VCard variant="tonal" :color="m.color" class="pa-4 h-100">
            <div class="text-caption text-medium-emphasis">{{ m.label }}</div>
            <div class="text-h5 font-weight-bold my-1">{{ m.value }}</div>
            <div class="text-caption">{{ m.hint }}</div>
          </VCard>
        </VCol>
      </VRow>
      <p class="text-caption text-medium-emphasis mt-2" style="max-width: 68ch">
        La inflación es la de los mismos doce meses, implícita entre el salario nominal y el real
        que publica el INE, así que las tres cifras cierran entre sí. {{ asOfLabel }}
      </p>
    </section>

    <section class="mb-8">
      <h2 class="text-h5 font-weight-bold mb-3">
        Mes a mes: cuánto ganó o perdió cada sector en un año
      </h2>
      <p class="text-body-2 mb-3" style="max-width: 68ch">
        Cada fila compara el salario real de ese mes con el del mismo mes del año anterior.
        Positivo: los sueldos subieron más que los precios.
      </p>
      <div class="table-wrap">
        <VTable class="cu-mobile-cards" density="compact">
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col" class="text-right">General</th>
              <th scope="col" class="text-right">Privado</th>
              <th scope="col" class="text-right">Público</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in recent" :key="r.periodo">
              <td data-label="Mes">{{ periodShort(r.periodo) }}</td>
              <td data-label="General" class="text-right" :class="tone(r.yoyGeneral)">
                {{ pct(r.yoyGeneral, true) }}
              </td>
              <td data-label="Privado" class="text-right" :class="tone(r.yoyPrivado)">
                {{ pct(r.yoyPrivado, true) }}
              </td>
              <td data-label="Público" class="text-right" :class="tone(r.yoyPublico)">
                {{ pct(r.yoyPublico, true) }}
              </td>
            </tr>
          </tbody>
        </VTable>
      </div>
    </section>

    <section class="mb-8">
      <h2 class="text-h5 font-weight-bold mb-3">Desde 2015</h2>
      <p class="text-body-2 mb-3" style="max-width: 68ch">
        Índice de salario real del INE (julio de 2008 = 100): si la línea sube, el sueldo promedio
        compra más que antes. Los saltos de enero y julio son los ajustes de los convenios.
      </p>
      <div class="chart-wrap">
        <ClientOnly>
          <LineChart
            :chart-data="chartData"
            :options="chartOptions"
            aria-label="Índice de salario real general, privado y público desde 2015"
          />
          <template #fallback>
            <VSkeletonLoader type="image" />
          </template>
        </ClientOnly>
      </div>
    </section>

    <section class="mb-8">
      <h2 class="text-h5 font-weight-bold mb-3">Año por año</h2>
      <p class="text-body-2 mb-3" style="max-width: 68ch">
        Promedio del salario real de cada año contra el del año anterior. Sólo años completos.
      </p>
      <div class="table-wrap">
        <VTable class="cu-mobile-cards" density="compact">
          <thead>
            <tr>
              <th scope="col">Año</th>
              <th scope="col" class="text-right">Salario real</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="y in yearsDesc" :key="y.year">
              <td data-label="Año">{{ y.year }}</td>
              <td data-label="Salario real" class="text-right" :class="tone(y.change)">
                {{ pct(y.change, true) }}
              </td>
            </tr>
          </tbody>
        </VTable>
      </div>
    </section>

    <section class="mb-8">
      <h2 class="text-h5 font-weight-bold mb-3">Cómo leer estos números</h2>
      <p class="text-body-2 mb-3" style="max-width: 68ch">
        El salario real es el sueldo medido por lo que alcanza a comprar. El INE lo calcula con el
        Índice Medio de Salarios, que promedia a todos los asalariados del país, y lo deflacta por
        el IPC. No es tu sueldo: es el promedio, y tu aumento depende de tu convenio.
      </p>
      <ul class="facts text-body-2" style="max-width: 68ch">
        <li v-if="data">
          Hoy el salario real promedio está <strong>{{ pct(data.vsBase) }}</strong> por encima de
          julio de 2008, el mes que el INE usa como base.
        </li>
        <li v-if="data && recordLabel">
          <template v-if="data.record.gapPct >= 0">
            {{ latestLabel }} es el máximo de la serie, que empieza en 1996.
          </template>
          <template v-else>
            El máximo fue en {{ recordLabel }}; {{ latestLabel }} está
            <strong>{{ pct(Math.abs(data.record.gapPct)) }}</strong> por debajo.
          </template>
        </li>
        <li v-if="data && data.vs2019 != null">
          El promedio de los últimos doce meses está
          <strong>{{ pct(Math.abs(data.vs2019)) }}</strong>
          {{ data.vs2019 >= 0 ? 'por encima' : 'por debajo' }} del de 2019, el año antes de la caída
          de 2020 a 2022.
        </li>
      </ul>
    </section>

    <section class="mb-8">
      <h2 class="text-h5 font-weight-bold mb-3">¿Y tu sueldo?</h2>
      <p class="text-body-2 mb-3" style="max-width: 68ch">
        Para saber si a vos te alcanzó, compará tu aumento con la inflación del mismo período y mirá
        cuánto te corresponde por laudo.
      </p>
      <div class="d-flex flex-wrap ga-2">
        <VBtn
          v-for="l in tools"
          :key="l.to"
          :to="localePath(l.to)"
          variant="tonal"
          color="primary"
          size="small"
        >
          {{ l.label }}
        </VBtn>
      </div>
    </section>

    <FaqSection :items="faq" heading="Preguntas frecuentes" expanded />

    <section class="mt-8 mb-8">
      <h2 class="text-h5 font-weight-bold mb-3">Fuentes</h2>
      <ul class="sources">
        <li v-for="s in sources" :key="s.url">
          <a :href="s.url" target="_blank" rel="noopener noreferrer" class="cu-link">{{
            s.label
          }}</a>
          ·
          <a :href="s.page" target="_blank" rel="noopener noreferrer" class="cu-link"
            >página del INE</a
          >
        </li>
      </ul>
    </section>

    <section>
      <h2 class="text-h5 font-weight-bold mb-3">Seguir leyendo</h2>
      <div class="d-flex flex-wrap ga-2">
        <VBtn
          v-for="l in related"
          :key="l.to"
          :to="localePath(l.to)"
          variant="tonal"
          color="primary"
          size="small"
        >
          {{ l.label }}
        </VBtn>
      </div>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import { computed } from 'vue'
// Explícito: components/charts/ no se auto-importa plano (sería `ChartsLineChart`).
import LineChart from '~/components/charts/LineChart.vue'
import {
  buildSalarioRealFaq,
  lastMonths,
  pct,
  periodLabel,
  periodShort,
  sectorLine,
  verdict,
} from '~/utils/salarioReal'
import type { SalarioRealSnapshot } from '~/utils/salarioReal'

const localePath = useLocalePath()

// La ruta del servidor siempre contesta (cae a la foto horneada si el backend no responde).
const { data } = await useFetch<SalarioRealSnapshot>('/api/salario-real', { key: 'salario-real' })

const latestLabel = computed(() => (data.value ? periodLabel(data.value.latest) : ''))
const recordLabel = computed(() => (data.value ? periodLabel(data.value.record.periodo) : ''))
const verdictText = computed(() => (data.value ? verdict(data.value) : ''))
const sectorText = computed(() => (data.value ? sectorLine(data.value) : ''))
const recent = computed(() => (data.value ? lastMonths(data.value, 12) : []))
const yearsDesc = computed(() => [...(data.value?.years ?? [])].reverse())
const faq = computed(() => (data.value ? buildSalarioRealFaq(data.value) : []))
const sources = computed(() => data.value?.sources ?? [])

const tone = (n: number | null): string => (n == null ? '' : n < 0 ? 'text-error' : 'text-success')

const metrics = computed(() => {
  const s = data.value
  if (!s) return []
  return [
    {
      label: 'Salario real, 12 meses',
      value: pct(s.general.yoy, true),
      hint: 'lo que ganaron los sueldos por encima de los precios',
      color: (s.general.yoy ?? 0) >= 0 ? 'success' : 'error',
    },
    {
      label: 'Sueldos en pesos, 12 meses',
      value: pct(s.nominalYoy, true),
      hint: 'salario nominal promedio',
      color: 'primary',
    },
    {
      label: 'Inflación, 12 meses',
      value: pct(s.impliedInflation),
      hint: 'la de los mismos meses',
      color: 'primary',
    },
    {
      label: 'Contra el máximo',
      value: s.record.gapPct >= 0 ? 'Récord' : pct(s.record.gapPct, true),
      hint:
        s.record.gapPct >= 0
          ? 'el más alto desde 1996'
          : `máximo: ${periodShort(s.record.periodo)}`,
      color: 'secondary',
    },
  ]
})

// `asOf` vacío = la foto horneada en el build, no una lectura de hoy.
const asOfLabel = computed(() =>
  data.value?.asOf
    ? `Planillas del INE leídas el ${new Date(data.value.asOf).toLocaleDateString('es-UY', { timeZone: 'America/Montevideo' })}.`
    : 'Datos del INE guardados en la página; se actualizan solos cuando el INE publica.'
)

const chartData = computed(() => {
  const months = data.value?.months ?? []
  return {
    labels: months.map(m => periodShort(m.periodo)),
    datasets: [
      {
        label: 'General',
        data: months.map(m => m.general),
        borderColor: '#1976d2',
        tension: 0.15,
        pointRadius: 0,
      },
      {
        label: 'Privado',
        data: months.map(m => m.privado),
        borderColor: '#388e3c',
        tension: 0.15,
        pointRadius: 0,
      },
      {
        label: 'Público',
        data: months.map(m => m.publico),
        borderColor: '#f57c00',
        tension: 0.15,
        pointRadius: 0,
      },
    ],
  }
})

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { position: 'bottom' } },
  scales: { x: { ticks: { maxRotation: 0, autoSkipPadding: 16 } } },
}

const tools = [
  { label: 'Calculadora de inflación', to: '/herramientas/calculadora-inflacion' },
  { label: 'Sueldo líquido', to: '/herramientas/calculadora-sueldo-liquido' },
  { label: 'Cuánto me tienen que pagar (laudos)', to: '/cuanto-me-tienen-que-pagar-uruguay' },
  { label: 'Calculadora de aguinaldo', to: '/herramientas/calculadora-aguinaldo' },
]

const related = [
  { label: 'Vivir con el salario mínimo', to: '/vivir-con-el-salario-minimo-uruguay' },
  { label: 'Calculadora de IRPF', to: '/herramientas/calculadora-irpf' },
  { label: 'Economía de Uruguay', to: '/economia-uruguay' },
  { label: 'Indicadores', to: '/indicadores' },
  { label: 'Precio de la nafta', to: '/precio-de-la-nafta-uruguay' },
]

const crumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Salario real', disabled: true },
])

const canonicalUrl = 'https://cambio-uruguay.com/salario-real-uruguay'

// La cifra va al título sólo si vino: un "—" en el SERP no es un degradado elegante.
const STATIC_TITLE = 'Salario real en Uruguay: ¿le gana a la inflación?'
const STATIC_DESCRIPTION =
  'Cuánto ganaron o perdieron los sueldos contra la inflación en Uruguay según el INE: el último año, sector privado y público, el récord y la serie desde 2008.'

const title = computed(() => {
  const yoy = data.value?.general.yoy
  return yoy == null ? STATIC_TITLE : `Salario real en Uruguay: ${pct(yoy, true)} en un año`
})
const description = computed(() => {
  const s = data.value
  if (!s || s.general.yoy == null || !latestLabel.value) return STATIC_DESCRIPTION
  return `Según el INE, a ${latestLabel.value} el salario real ${s.general.yoy >= 0 ? 'subió' : 'bajó'} ${pct(Math.abs(s.general.yoy))} en un año: sueldos ${pct(s.nominalYoy, true)}, inflación ${pct(s.impliedInflation)}. Privado, público y la serie desde 2008.`
})

defineOgImageComponent('Cambio', {
  title: 'Salario real en Uruguay',
  subtitle:
    data.value?.general.yoy != null
      ? `${pct(data.value.general.yoy, true)} en un año (INE)`
      : 'Sueldos contra inflación',
  tag: 'SALARIOS',
})

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description: () => description.value,
  ogTitle: () => title.value,
  ogDescription: () => description.value,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: () => title.value,
  twitterDescription: () => description.value,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'salario real uruguay, salario real, poder de compra uruguay, salarios inflacion uruguay, indice medio de salarios, ims ine, los sueldos le ganan a la inflacion, salario real 2026, salario real privado publico',
    },
  ],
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
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              { '@type': 'ListItem', position: 2, name: 'Salario real', item: canonicalUrl },
            ],
          },
          {
            '@type': 'Article',
            headline: title.value,
            description: description.value,
            inLanguage: 'es-UY',
            dateModified: data.value?.asOf || undefined,
            mainEntityOfPage: canonicalUrl,
            author: { '@type': 'Organization', name: 'Cambio Uruguay' },
            publisher: { '@type': 'Organization', name: 'Cambio Uruguay' },
            citation: sources.value.map(s => ({
              '@type': 'CreativeWork',
              name: s.label,
              url: s.url,
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.table-wrap {
  overflow-x: auto;
}
.salario-real :deep(.v-table) {
  width: 100%;
}
/* El contenedor del canvas mide 100 % de alto: sin una altura acá el gráfico colapsa a cero. */
.chart-wrap {
  position: relative;
  height: clamp(240px, 44vw, 360px);
}
.cu-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
}
.cu-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.facts,
.sources {
  padding-left: 1.1rem;
}
.facts li,
.sources li {
  margin-bottom: 6px;
}
.sources {
  font-size: 0.9rem;
}
</style>
