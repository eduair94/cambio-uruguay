<template>
  <div class="interior-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="10">
          <header class="mb-6">
            <VChip class="mb-3" color="primary" size="small" variant="tonal">
              <VIcon start size="small">mdi-map-marker-multiple</VIcon>
              Sucursales
            </VChip>
            <h1 class="text-h4 text-md-h3 font-weight-bold mb-3">
              Casas de cambio y bancos con mostrador en el interior
            </h1>
            <p v-if="hasData" class="interior-lead">
              De las <strong>{{ totals.casas }}</strong> casas de cambio y bancos que declaran
              mostrador ante el Banco Central,
              <strong>{{ totals.withInterior }} tienen al menos uno fuera de Montevideo</strong> y
              {{ totals.capitalOnly }} no salen de la capital.
              {{ nationwideSentence }}
            </p>
            <p v-else class="interior-lead">
              Qué casas de cambio y bancos tienen mostrador fuera de Montevideo, departamento por
              departamento, con lo que cada uno declara ante el Banco Central.
            </p>
          </header>

          <VAlert v-if="!hasData" type="info" variant="tonal" class="mb-6">
            No pudimos leer el registro de sucursales en este momento. Probá de nuevo en unos
            minutos.
          </VAlert>

          <template v-else>
            <section class="mb-10">
              <h2 class="text-h5 font-weight-bold mb-1">Quién llega a más departamentos</h2>
              <p class="text-body-2 text-medium-emphasis interior-note mb-4">
                Ordenado por departamentos alcanzados y no por cantidad de mostradores: la pregunta
                de quien vive en el interior es si hay uno cerca, y
                {{ totals.capitalOnly }} de estas {{ totals.casas }} entidades tienen todos sus
                mostradores en Montevideo.
              </p>

              <DataTableTools
                :headers="casaHeaders"
                noun="casas"
                :items="casas"
                label="la cobertura de cada casa"
                class="mb-2"
              >
                <template #item.name="{ item }">
                  <NuxtLink
                    v-if="item.hasPage"
                    :to="localePath(`/sucursales/${item.origin}`)"
                    class="interior-link"
                  >
                    {{ item.name }}
                  </NuxtLink>
                  <span v-else>{{ item.name }}</span>
                </template>
                <template #item.reach="{ item }">
                  <VChip
                    size="small"
                    variant="tonal"
                    :color="item.capitalOnly ? undefined : 'primary'"
                  >
                    {{ item.capitalOnly ? 'Solo Montevideo' : `${item.interiorCounters} afuera` }}
                  </VChip>
                </template>
              </DataTableTools>
            </section>

            <section class="mb-10">
              <h2 class="text-h5 font-weight-bold mb-1">Departamento por departamento</h2>
              <p class="text-body-2 text-medium-emphasis interior-note mb-4">
                {{ totals.counters }} mostradores en {{ totals.departments }} de los
                {{ URUGUAY_DEPARTMENTS }} departamentos.
                {{ thinnestSentence }}
              </p>

              <DataTableTools
                :headers="deptHeaders"
                noun="departamentos"
                noun-gender="m"
                :items="departments"
                label="los mostradores por departamento"
                class="mb-2"
              >
                <template #item.label="{ item }">
                  <NuxtLink :to="localePath(`/dolar/${item.slug}`)" class="interior-link">
                    {{ item.label }}
                  </NuxtLink>
                </template>
              </DataTableTools>
            </section>

            <section class="interior-caveats mb-10 pa-4 pa-md-5">
              <h2 class="text-h6 font-weight-bold mb-0">Lo que este cuadro no dice</h2>
              <ul class="interior-list">
                <li>
                  <strong>Un mostrador no es una promesa.</strong> Que una casa tenga sucursal en un
                  departamento no quiere decir que ese día tenga billetes de la moneda que buscás,
                  ni que su precio sea el mismo que en Montevideo. El precio del día por
                  departamento está en las páginas de
                  <NuxtLink :to="localePath('/dolar/montevideo')" class="interior-link">
                    dólar por departamento </NuxtLink
                  >.
                </li>
                <li>
                  <strong>La unidad es el departamento, no la ciudad.</strong> El registro trae un
                  campo de localidad que viene mal en parte de las filas —hay mostradores de Rivera
                  y de Rocha anotados en «Montevideo»—, así que acá nunca se agrupa por ciudad ni
                  por balneario. La dirección sí es confiable y está en la ficha de cada sucursal.
                </li>
                <li>
                  <strong>Casas de cambio y bancos van juntos.</strong> Es el mismo criterio del
                  directorio: en el cuadro conviven los dos porque los dos atienden al público con
                  una pizarra, aunque en un banco el precio puede depender de que seas cliente.
                </li>
                <li>
                  <strong>Nada de esto lo escribimos nosotros.</strong> Los conteos salen de las
                  sucursales que cada entidad declara, leídas del registro del Banco Central; si una
                  casa no declara una sucursal, acá no aparece.
                </li>
              </ul>
            </section>

            <section class="mb-8">
              <h2 class="text-h6 font-weight-bold mb-0">Seguir desde acá</h2>
              <ul class="interior-list">
                <li>
                  <NuxtLink :to="localePath('/sucursal')" class="interior-link">
                    Las {{ totals.counters }} sucursales, con dirección, teléfono y horario
                  </NuxtLink>
                </li>
                <li>
                  <NuxtLink :to="localePath('/casa-de-cambio-cerca-de-mi')" class="interior-link">
                    La más cercana a donde estás
                  </NuxtLink>
                </li>
                <li>
                  <NuxtLink
                    :to="localePath('/casas-de-cambio-abiertas-fin-de-semana')"
                    class="interior-link"
                  >
                    Cuáles abren el sábado y el domingo
                  </NuxtLink>
                </li>
                <li>
                  <NuxtLink :to="localePath('/mejor-casa-de-cambio')" class="interior-link">
                    Qué casa paga mejor hoy
                  </NuxtLink>
                </li>
              </ul>
            </section>
          </template>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import type { BranchPage } from '~/utils/branches'
import {
  URUGUAY_DEPARTMENTS,
  casaCoverage,
  coverageTotals,
  deptCoverage,
  listInSpanish,
  type CasaCoverage,
  type DeptCoverage,
} from '~/utils/casaCoverage'
import type { DataTableToolsHeader } from '~/utils/tableTools'

/**
 * «¿Hay casa de cambio en mi departamento, y con quién me conviene operar si vivo acá?»
 *
 * El sitio ya publicaba las dos mitades del dato y ninguna contestaba eso: `/sucursal` agrupa los
 * mostradores por departamento (una grilla de más de quinientas tarjetas) y `/dolar/<departamento>`
 * da el precio del día en cada uno. Lo que faltaba era el cruce al revés —de las entidades que el
 * sitio compara lado a lado, cuántas llegan de verdad al interior—, que es un ranking y no una
 * lista, y que el registro contesta solo: una sola entidad tiene mostrador en los 19 departamentos
 * y un tercio de las que cotizan no sale nunca de Montevideo.
 *
 * Nada está escrito a mano. Los dos cuadros se derivan del mismo `/api/branches` que usan el
 * directorio y el sitemap, y cuando el registro no se puede leer la página lo dice en vez de
 * publicar ceros: un «0 llegan al interior» es una afirmación, y sería falsa.
 */
const localePath = useLocalePath()

const { data } = await useAsyncData('branch-directory-interior', () =>
  $fetch<{ branches: BranchPage[]; casas: Record<string, { name?: string }> }>('/api/branches')
)

const branches = computed<BranchPage[]>(() => data.value?.branches ?? [])
const casaData = computed(() => data.value?.casas ?? {})

/** Fila del ranking: la cobertura más si la entidad tiene página propia de sucursales. */
interface CasaRow extends CasaCoverage {
  hasPage: boolean
}

const casas = computed<CasaRow[]>(() =>
  casaCoverage(branches.value, casaData.value).map(casa => ({
    ...casa,
    // `/sucursales/<casa>` 404ea si el origen no está en el mapa de casas, así que el enlace
    // existe sólo cuando está: un enlace interno roto es peor que un nombre sin enlace.
    hasPage: Boolean(casaData.value[casa.origin]),
  }))
)

const departments = computed<DeptCoverage[]>(() => deptCoverage(branches.value, casaData.value))
const totals = computed(() => coverageTotals(branches.value, casaData.value))

/**
 * Si hay algo que publicar.
 *
 * No es `branches.length > 0`: cuando el directorio de arriba no contesta, el endpoint responde
 * igual con el puñado de ubicaciones que se mantienen a mano, y una página que dice «1 casa llega
 * al interior» afirma algo falso. Se exige una lectura con forma de registro.
 */
const hasData = computed(() => totals.value.casas >= 5 && totals.value.departments >= 2)

/** Hasta cuántas entidades se nombran en la celda del departamento antes de sólo contarlas. */
const NAMES_IN_CELL = 8

const casaNamesLabel = (dept: DeptCoverage) =>
  dept.casas <= NAMES_IN_CELL
    ? listInSpanish([...dept.casaNames])
    : `${dept.casas} entidades distintas`

const nationwideSentence = computed(() => {
  const all = totals.value.nationwide
  if (!all.length) {
    return `Ninguna tiene mostrador en los ${URUGUAY_DEPARTMENTS} departamentos.`
  }
  const names = listInSpanish(all.map(casa => casa.name))
  return all.length === 1
    ? `La única con mostrador en los ${URUGUAY_DEPARTMENTS} departamentos es ${names}.`
    : `Con mostrador en los ${URUGUAY_DEPARTMENTS} departamentos: ${names}.`
})

const thinnestSentence = computed(() => {
  const thinnest = totals.value.thinnest
  if (!thinnest) return ''
  return `El más flaco es ${thinnest.label}, con ${thinnest.counters}.`
})

const casaHeaders: DataTableToolsHeader<CasaRow>[] = [
  { title: 'Casa o banco', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Departamentos', key: 'departments' },
  { title: 'Mostradores', key: 'counters' },
  {
    title: 'Fuera de Montevideo',
    key: 'reach',
    text: casa => (casa.capitalOnly ? 'Solo Montevideo' : `${casa.interiorCounters} afuera`),
    sortValue: casa => casa.interiorCounters,
  },
]

const deptHeaders: DataTableToolsHeader<DeptCoverage>[] = [
  { title: 'Departamento', key: 'label', cellProps: { class: 'cu-cell-title' } },
  { title: 'Mostradores', key: 'counters' },
  { title: 'Entidades', key: 'casas' },
  {
    title: 'Cuáles',
    key: 'casaNames',
    sortable: false,
    text: casaNamesLabel,
    cellProps: { class: 'text-body-2 cu-cell-prose' },
  },
]

const canonicalUrl = computed(
  () => `https://cambio-uruguay.com${localePath('/casas-de-cambio-en-el-interior-uruguay')}`
)

/**
 * El título lleva la cifra del día porque es la respuesta, no el tema: en este sitio las páginas
 * cuya línea de resultado trae un número corren a ~1,4 % de CTR contra 0,03–0,2 % de una genérica
 * desde la misma posición. Entra en 60 con la marca incluso con los dos conteos en tres cifras.
 */
const title = computed(() =>
  hasData.value
    ? `Casas de cambio en el interior: ${totals.value.withInterior} de ${totals.value.casas}`
    : 'Casas de cambio en el interior del país'
)

const description = computed(() =>
  hasData.value
    ? `De las ${totals.value.casas} casas de cambio y bancos con mostrador, ${totals.value.withInterior} tienen uno fuera de Montevideo y ${totals.value.capitalOnly} no. Los ${totals.value.counters} mostradores, departamento por departamento.`
    : 'Qué casas de cambio y bancos tienen mostrador fuera de Montevideo, departamento por departamento, con lo que cada uno declara ante el Banco Central.'
)

defineOgImageComponent('Cambio', {
  title: () => title.value,
  subtitle: () => description.value,
  tag: 'SUCURSALES',
})

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description: () => description.value,
  ogTitle: () => title.value,
  ogDescription: () => description.value,
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => title.value,
  twitterDescription: () => description.value,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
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
                name: 'Sucursales',
                item: 'https://cambio-uruguay.com/sucursal',
              },
              { '@type': 'ListItem', position: 3, name: title.value, item: canonicalUrl.value },
            ],
          },
          {
            '@type': 'ItemList',
            name: 'Casas de cambio y bancos por departamento',
            numberOfItems: departments.value.length,
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.interior-lead {
  margin-top: 0;
  line-height: 1.7;
  color: rgba(var(--v-theme-on-surface), 0.86);
}

.interior-note {
  margin-top: 0;
  line-height: 1.7;
}

.interior-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: none;
}
.interior-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.interior-caveats {
  background: rgba(var(--v-theme-on-surface), 0.03);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 12px;
}

.interior-list {
  margin-top: 0.75rem;
  padding-left: 1.1rem;
}
.interior-list li {
  margin-top: 0.6rem;
  line-height: 1.7;
  font-size: 0.92rem;
}
</style>
