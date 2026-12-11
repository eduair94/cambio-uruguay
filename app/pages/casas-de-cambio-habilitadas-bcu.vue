<template>
  <div class="bcu-registry-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="10">
          <header class="mb-6">
            <VChip class="mb-3" color="primary" size="small" variant="tonal">
              <VIcon start size="small">mdi-bank-check</VIcon>
              Banco Central del Uruguay
            </VChip>
            <h1 class="text-h4 text-md-h3 font-weight-bold mb-3">
              Casas de cambio habilitadas por el BCU
            </h1>
            <p v-if="hasData" class="cu-lead mt-0">
              El Banco Central lista <strong>{{ byCategory.casa }} casas de cambio</strong> y
              <strong>{{ byCategory.esf }} empresas de servicios financieros</strong> habilitadas
              para cambiar moneda. De esos {{ registry.counts.active }},
              <strong>{{ registry.counts.withRates }} publican su cotización en este sitio</strong>
              y {{ withoutRates }} todavía no: igual están acá, con su dirección, su teléfono y su
              ficha del BCU.
            </p>
            <p v-else class="cu-lead mt-0">
              Todas las casas de cambio y empresas de servicios financieros que el Banco Central
              habilita para cambiar moneda, con sus sucursales, cuáles publican su cotización en
              este sitio y qué cambió en el registro.
            </p>
            <p v-if="hasData" class="text-body-2 text-medium-emphasis mb-0">
              Registro leído el {{ updatedLabel }}.
            </p>
          </header>

          <VAlert v-if="!hasData" type="info" variant="tonal" class="mb-8">
            Todavía no tenemos una lectura del registro del Banco Central para mostrar. La lista se
            arma sola en cuanto el registro se lee; mientras tanto, las dos listas oficiales están
            en las fuentes, al pie de la página.
          </VAlert>

          <template v-else>
            <section class="bcu-stats mb-10" aria-label="El registro en cuatro cifras">
              <StatTile
                label="Habilitados"
                :value="String(registry.counts.active)"
                :note="`${byCategory.casa} casas y ${byCategory.esf} empresas`"
              />
              <StatTile
                label="Con cotización en el sitio"
                :value="String(registry.counts.withRates)"
                note="su pizarra se compara con las demás"
              />
              <StatTile
                label="Sin cotización publicada"
                :value="String(withoutRates)"
                note="no encontramos su pizarra"
              />
              <StatTile
                label="Sucursales activas"
                :value="String(registry.counts.branchesActive)"
                note="las que cada uno declara"
              />
            </section>

            <section class="mb-10" aria-labelledby="bcu-lista">
              <h2 id="bcu-lista" class="text-h5 font-weight-bold mb-1">Todos los habilitados</h2>
              <p class="text-body-2 text-medium-emphasis cu-measure mt-0 mb-4">
                Primero los que tienen cotización en el sitio, después el resto, cada grupo por
                nombre. El departamento filtra por dónde tiene sucursal.
              </p>

              <div class="bcu-filters mb-4">
                <VBtnToggle
                  v-model="category"
                  mandatory
                  color="primary"
                  class="cu-btn-grid"
                  aria-label="Tipo de habilitación"
                >
                  <VBtn value="all">Todos</VBtn>
                  <VBtn value="casa">Casas de cambio</VBtn>
                  <VBtn value="esf">Servicios financieros</VBtn>
                </VBtnToggle>
                <VBtnToggle
                  v-model="rates"
                  mandatory
                  color="primary"
                  class="cu-btn-grid"
                  aria-label="Cotización en el sitio"
                >
                  <VBtn value="all">Todas</VBtn>
                  <VBtn value="with">Con cotización</VBtn>
                  <VBtn value="without">Sin cotización</VBtn>
                </VBtnToggle>
                <VRow dense>
                  <VCol cols="12" sm="6">
                    <VSelect
                      v-model="department"
                      :items="departmentItems"
                      label="Departamento"
                      hide-details
                    />
                  </VCol>
                  <VCol cols="12" sm="6">
                    <VTextField
                      v-model="query"
                      label="Buscar por nombre o dirección"
                      prepend-inner-icon="mdi-magnify"
                      clearable
                      hide-details
                      autocomplete="off"
                    />
                  </VCol>
                </VRow>
              </div>

              <p class="text-body-2 mb-4" aria-live="polite">
                {{ resultsLabel }}
              </p>

              <EmptyResults
                v-if="!visible.length"
                title="Ningún habilitado con esos filtros"
                art="busqueda"
                clearable
                @clear="clearFilters"
              />

              <VRow v-else>
                <VCol v-for="item in visible" :key="item.nroinst" cols="12" md="6">
                  <VCard tag="article" variant="outlined" class="bcu-card h-100 pa-4">
                    <h3 class="text-subtitle-1 font-weight-bold mb-1">
                      {{ registryDisplayName(item) }}
                    </h3>
                    <p
                      v-if="officialName(item)"
                      class="text-caption text-medium-emphasis mt-0 mb-2"
                    >
                      En el BCU: {{ officialName(item) }}
                    </p>
                    <div class="d-flex flex-wrap ga-2 mb-3">
                      <VChip size="small" variant="tonal">
                        {{ REGISTRY_CATEGORY_LABEL[item.category] }}
                      </VChip>
                      <VChip
                        size="small"
                        variant="tonal"
                        :color="item.hasRates ? 'success' : undefined"
                      >
                        <VIcon start size="small">
                          {{
                            item.hasRates ? 'mdi-check-circle-outline' : 'mdi-minus-circle-outline'
                          }}
                        </VIcon>
                        {{ item.hasRates ? 'Cotización en el sitio' : 'Sin cotización publicada' }}
                      </VChip>
                    </div>

                    <ul class="cu-list-reset bcu-facts text-body-2">
                      <li v-if="item.address">
                        <VIcon size="small" class="bcu-facts__icon" aria-hidden="true">
                          mdi-map-marker-outline
                        </VIcon>
                        <span class="d-sr-only">Dirección: </span>{{ item.address }}
                      </li>
                      <li v-if="item.phone">
                        <VIcon size="small" class="bcu-facts__icon" aria-hidden="true">
                          mdi-phone-outline
                        </VIcon>
                        <span class="d-sr-only">Teléfono: </span>{{ item.phone }}
                      </li>
                      <li v-if="siteOf(item)">
                        <VIcon size="small" class="bcu-facts__icon" aria-hidden="true">
                          mdi-web
                        </VIcon>
                        <a
                          :href="siteOf(item)"
                          target="_blank"
                          rel="noopener nofollow"
                          class="cu-link"
                        >
                          {{ hostOf(siteOf(item)) }}
                        </a>
                      </li>
                      <li v-if="item.bcuUrl">
                        <VIcon size="small" class="bcu-facts__icon" aria-hidden="true">
                          mdi-bank-outline
                        </VIcon>
                        <a :href="item.bcuUrl" target="_blank" rel="noopener" class="cu-link">
                          Ficha en el Banco Central
                        </a>
                      </li>
                    </ul>

                    <div v-if="!item.hasRates && item.research" class="bcu-research mt-3">
                      <p class="text-body-2 mt-0 mb-1">
                        <strong>{{ REGISTRY_RESEARCH_STATUS_LABEL[item.research.status] }}.</strong
                        >{{ ' ' }}
                        <template v-if="item.research.ratesUrl">
                          <a
                            :href="item.research.ratesUrl"
                            target="_blank"
                            rel="noopener nofollow"
                            class="cu-link"
                          >
                            {{ REGISTRY_RATES_SOURCE_LABEL[item.research.ratesSource] }}</a
                          >.
                        </template>
                        <template v-else>
                          {{ REGISTRY_RATES_SOURCE_LABEL[item.research.ratesSource] }}.
                        </template>
                      </p>
                      <p v-if="socialLinks(item).length" class="text-body-2 mt-0 mb-1">
                        <template v-for="(social, index) in socialLinks(item)" :key="social.label">
                          <template v-if="index">· </template>
                          <a
                            :href="social.url"
                            target="_blank"
                            rel="noopener nofollow"
                            class="cu-link"
                            >{{ social.label }}</a
                          >
                        </template>
                      </p>
                      <p v-if="item.research.notes" class="text-body-2 mt-0 mb-1">
                        {{ item.research.notes }}
                      </p>
                      <p class="text-caption text-medium-emphasis mt-0 mb-0">
                        Lo revisamos a mano el {{ formatRegistryDay(item.research.checkedAt) }}.
                      </p>
                    </div>

                    <VBtn
                      v-if="item.hasRates && item.origin"
                      :to="localePath(`/casa/${item.origin}`)"
                      color="primary"
                      variant="tonal"
                      class="mt-4 cu-cta-btn"
                      prepend-icon="mdi-cash-multiple"
                    >
                      Ver su cotización de hoy
                    </VBtn>

                    <CollapsibleSection
                      v-if="registryActiveBranches(item).length"
                      class="mt-4"
                      icon="mdi-store-marker-outline"
                      :title="branchesTitle(item)"
                    >
                      <ul class="cu-list-reset bcu-branches">
                        <li
                          v-for="branch in registryActiveBranches(item)"
                          :key="branch.n"
                          class="bcu-branch"
                        >
                          <div class="text-body-2 font-weight-bold">
                            {{ branch.name || `Sucursal ${branch.n}` }}
                          </div>
                          <div class="text-body-2">
                            {{ branchPlace(branch) }}
                          </div>
                          <div v-if="branch.phone || branch.hours" class="text-caption">
                            <template v-if="branch.phone">Tel. {{ branch.phone }}</template>
                            <template v-if="branch.phone && branch.hours"> · </template>
                            <template v-if="branch.hours">{{ branch.hours }}</template>
                          </div>
                          <div v-if="branch.notes" class="text-caption text-medium-emphasis">
                            {{ branch.notes }}
                          </div>
                          <div
                            v-if="isNewSinceBaseline(branch.firstSeenAt)"
                            class="text-caption bcu-new"
                          >
                            En el registro desde el {{ formatRegistryDay(branch.firstSeenAt) }}
                          </div>
                        </li>
                      </ul>
                    </CollapsibleSection>
                    <p v-else class="text-caption text-medium-emphasis mt-4 mb-0">
                      El BCU no lista sucursales para este habilitado.
                    </p>
                  </VCard>
                </VCol>
              </VRow>
            </section>

            <section class="mb-10" aria-labelledby="bcu-cambios">
              <h2 id="bcu-cambios" class="text-h5 font-weight-bold mb-1">Cambios recientes</h2>
              <p class="text-body-2 text-medium-emphasis cu-measure mt-0 mb-4">
                Cada lectura se compara con la anterior: una habilitación nueva, una que deja de
                figurar, una sucursal que abre, cierra o se muda. El registro se lleva desde la
                primera lectura, el {{ baselineLabel }}.
              </p>
              <DataTableTools
                v-if="events.length"
                :headers="eventHeaders"
                :items="events"
                noun="cambios"
                noun-gender="m"
                label="los cambios del registro"
              />
              <p v-else class="cu-note">
                Desde el {{ baselineLabel }} no hubo altas, bajas ni cambios de sucursales. Cuando
                los haya aparecen acá, con su fecha.
              </p>
              <p v-if="registry.counts.removed" class="text-body-2 mt-3 mb-0">
                {{ removedSentence }}
              </p>
            </section>
          </template>

          <section class="cu-panel mb-10 pa-4 pa-md-5" aria-labelledby="bcu-metodo">
            <h2 id="bcu-metodo" class="text-h6 font-weight-bold mb-0">De dónde sale esta lista</h2>
            <ul class="cu-list bcu-list">
              <li>
                <strong>Del Banco Central, no de nosotros.</strong> La Superintendencia de Servicios
                Financieros publica dos listas: las casas de cambio y las empresas de servicios
                financieros, que también pueden cambiar moneda. Leemos las dos, con la ficha y las
                sucursales de cada habilitado, una vez por día.
              </li>
              <li>
                <strong>«Con cotización en el sitio»</strong> quiere decir que este sitio lee su
                pizarra y la compara con las demás. <strong>«Sin cotización publicada»</strong>
                quiere decir que no encontramos un lugar público donde la publique; que figure en el
                registro no dice si su precio conviene.
              </li>
              <li>
                <strong>Lo que revisamos a mano dice su fecha.</strong> Para los que no publican
                cotización buscamos su marca, sus redes y dónde dan sus precios, y cada tarjeta dice
                el día en que lo miramos.
              </li>
              <li>
                <strong>Habilitada no quiere decir abierta.</strong> El registro lista lo que cada
                institución declara: un local puede cambiar de horario o cerrar antes de que el BCU
                lo actualice. Antes de ir, llamá.
              </li>
            </ul>
          </section>

          <section class="mb-8" aria-labelledby="bcu-seguir">
            <h2 id="bcu-seguir" class="text-h6 font-weight-bold mb-0">Seguir desde acá</h2>
            <ul class="cu-list bcu-list">
              <li v-for="link in nextLinks" :key="link.to">
                <NuxtLink :to="localePath(link.to)" class="cu-link">
                  {{ link.label }}
                </NuxtLink>
              </li>
            </ul>
          </section>

          <section aria-labelledby="bcu-fuentes">
            <h2 id="bcu-fuentes" class="text-subtitle-2 font-weight-bold mb-2">Fuentes</h2>
            <ul class="cu-sources cu-list cu-links">
              <li v-for="source in BCU_OFFICIAL_LISTS" :key="source.url">
                <a :href="source.url" target="_blank" rel="noopener">{{ source.label }}</a>
              </li>
            </ul>
          </section>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BCU_OFFICIAL_LISTS,
  REGISTRY_CATEGORY_LABEL,
  REGISTRY_EVENT_LABEL,
  REGISTRY_RATES_SOURCE_LABEL,
  REGISTRY_RESEARCH_STATUS_LABEL,
  emptyRegistry,
  filterRegistry,
  formatRegistryDay,
  hasRegistryData,
  registryActiveBranches,
  registryDepartmentName,
  registryDepartments,
  registryDisplayName,
  registryEventDetail,
  registryWebsiteUrl,
  sortRegistry,
  sortRegistryEvents,
  type RatesFilter,
  type RegistryBranch,
  type RegistryCategory,
  type RegistryEvent,
  type RegistryInstitution,
  type RegistryResponse,
} from '~/utils/bcuRegistry'
import type { DataTableToolsHeader } from '~/utils/tableTools'

/**
 * «¿Esta casa de cambio está habilitada?» y «¿hay casas que el sitio no compara?».
 *
 * El sitio compara la pizarra de las casas que publican su precio, pero el universo de quienes
 * pueden cambiar moneda en Uruguay lo fija el Banco Central, y no todas publican. Esta página
 * muestra el registro entero —casas de cambio y empresas de servicios financieros— leído por el
 * job `currency-bcu-registry`: cuáles cotizan acá, cuáles no (con lo que averiguamos de ellas) y el
 * libro de altas, bajas y sucursales desde la primera lectura.
 *
 * Nada está escrito a mano y nada se inventa: sin lectura del registro la página lo dice y no
 * publica ceros.
 */
const localePath = useLocalePath()

const { data } = await useFetch<RegistryResponse>('/api/bcu-registry', {
  key: 'bcu-registry',
  default: emptyRegistry,
})

const registry = computed<RegistryResponse>(() => data.value ?? emptyRegistry())
const hasData = computed(() => hasRegistryData(registry.value))

const activeInstitutions = computed(() =>
  registry.value.institutions.filter(item => item.status === 'active')
)

const byCategory = computed(() => ({
  casa: activeInstitutions.value.filter(item => item.category === 'casa').length,
  esf: activeInstitutions.value.filter(item => item.category === 'esf').length,
}))

/** Lo que no tiene cotización en el sitio, siga o no el sitio a la casa. */
const withoutRates = computed(() => registry.value.counts.active - registry.value.counts.withRates)

const updatedLabel = computed(() => formatRegistryDay(registry.value.updatedAt))
const baselineLabel = computed(
  () => formatRegistryDay(registry.value.baselineAt) || updatedLabel.value
)

const category = ref<RegistryCategory | 'all'>('all')
const rates = ref<RatesFilter>('all')
const department = ref('')
const query = ref<string | null>('')

const departmentItems = computed(() => [
  { title: 'Todos los departamentos', value: '' },
  ...registryDepartments(activeInstitutions.value).map(name => ({ title: name, value: name })),
])

const visible = computed<RegistryInstitution[]>(() =>
  sortRegistry(
    filterRegistry(registry.value.institutions, {
      category: category.value,
      rates: rates.value,
      department: department.value,
      query: query.value ?? '',
    })
  )
)

function clearFilters() {
  category.value = 'all'
  rates.value = 'all'
  department.value = ''
  query.value = ''
}

const resultsLabel = computed(() => {
  const n = visible.value.length
  const total = activeInstitutions.value.length
  if (n === total) return `${total} habilitados.`
  return `${n} de ${total} habilitados con esos filtros.`
})

/** El nombre del BCU, sólo si no es el que ya encabeza la tarjeta. */
function officialName(item: RegistryInstitution): string {
  const official = item.name.trim() || item.razonSocial.trim()
  return official && official !== registryDisplayName(item) ? official : ''
}

const siteOf = (item: RegistryInstitution) =>
  registryWebsiteUrl(item.website) || registryWebsiteUrl(item.research?.website)

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function socialLinks(item: RegistryInstitution) {
  const research = item.research
  if (!research) return []
  return [
    { label: 'Instagram', url: registryWebsiteUrl(research.instagram) },
    { label: 'Facebook', url: registryWebsiteUrl(research.facebook) },
    { label: 'Google Maps', url: registryWebsiteUrl(research.googleMaps) },
  ].filter(link => link.url)
}

function branchesTitle(item: RegistryInstitution): string {
  const n = registryActiveBranches(item).length
  return n === 1 ? '1 sucursal' : `${n} sucursales`
}

function branchPlace(branch: RegistryBranch): string {
  const department = registryDepartmentName(branch.department)
  const locality = registryDepartmentName(branch.locality)
  return [branch.address.trim(), locality !== department ? locality : '', department]
    .filter(Boolean)
    .join(', ')
}

/** Una sucursal que apareció después de la primera lectura es una apertura que vimos. */
function isNewSinceBaseline(firstSeenAt: string): boolean {
  const baseline = registry.value.baselineAt
  return Boolean(baseline && firstSeenAt && firstSeenAt.slice(0, 10) > baseline.slice(0, 10))
}

const events = computed(() => sortRegistryEvents(registry.value.events))

const eventHeaders: DataTableToolsHeader<RegistryEvent>[] = [
  {
    title: 'Fecha',
    key: 'at',
    text: event => formatRegistryDay(event.at),
    sortValue: event => Date.parse(event.at) || null,
    nowrap: true,
  },
  { title: 'Quién', key: 'name', cellProps: { class: 'cu-cell-title' } },
  { title: 'Cambio', key: 'type', text: event => REGISTRY_EVENT_LABEL[event.type] ?? event.type },
  {
    title: 'Detalle',
    key: 'detail',
    sortable: false,
    text: registryEventDetail,
    cellProps: { class: 'text-body-2 cu-cell-prose' },
  },
]

const removedSentence = computed(() => {
  const n = registry.value.counts.removed
  return n === 1
    ? 'Una institución que figuraba en la primera lectura ya no está en el registro.'
    : `${n} instituciones que figuraban en lecturas anteriores ya no están en el registro.`
})

const nextLinks = [
  { to: '/casas-de-cambio', label: 'El directorio de casas de cambio, con reseñas y comparativa' },
  { to: '/mapa', label: 'El mapa de sucursales, con la cotización de cada una' },
  { to: '/sucursal', label: 'Todas las sucursales, con dirección, teléfono y horario' },
  {
    to: '/casas-de-cambio-en-el-interior-uruguay',
    label: 'Quién tiene mostrador en cada departamento',
  },
  { to: '/mejor-casa-de-cambio', label: 'Qué casa paga mejor hoy' },
]

const canonicalUrl = 'https://cambio-uruguay.com/casas-de-cambio-habilitadas-bcu'

const title = computed(() =>
  hasData.value
    ? `Casas de cambio habilitadas por el BCU: ${registry.value.counts.active}`
    : 'Casas de cambio habilitadas por el BCU'
)

const description = computed(() =>
  hasData.value
    ? `El BCU habilita ${byCategory.value.casa} casas de cambio y ${byCategory.value.esf} empresas de servicios financieros. ${registry.value.counts.withRates} publican cotización acá; el resto, con dirección y teléfono.`
    : 'Las casas de cambio y empresas de servicios financieros que habilita el Banco Central, con sus sucursales y cuáles publican su cotización.'
)

defineOgImageComponent('Cambio', {
  title: 'Casas de cambio habilitadas por el BCU',
  subtitle: () =>
    hasData.value
      ? `${registry.value.counts.active} habilitados, ${registry.value.counts.withRates} con cotización en el sitio`
      : 'El registro del Banco Central, con sus sucursales',
  tag: 'CASAS DE CAMBIO',
})

useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description: () => description.value,
  ogTitle: () => title.value,
  ogDescription: () => description.value,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: () => title.value,
  twitterDescription: () => description.value,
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
                name: 'Casas de cambio',
                item: 'https://cambio-uruguay.com/casas-de-cambio',
              },
              { '@type': 'ListItem', position: 3, name: title.value, item: canonicalUrl },
            ],
          },
          ...(hasData.value
            ? [
                {
                  '@type': 'Dataset',
                  name: 'Casas de cambio y empresas de servicios financieros habilitadas por el BCU',
                  description: description.value,
                  url: canonicalUrl,
                  inLanguage: 'es-UY',
                  dateModified: registry.value.updatedAt,
                  creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
                  isBasedOn: BCU_OFFICIAL_LISTS.map(source => source.url),
                },
              ]
            : []),
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.bcu-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
  gap: var(--cu-space-4);
}

.bcu-filters {
  display: grid;
  gap: var(--cu-space-3);
}

.bcu-facts {
  display: grid;
  gap: var(--cu-space-1);
}
.bcu-facts li {
  display: flex;
  gap: var(--cu-space-2);
  align-items: flex-start;
  min-width: 0;
  overflow-wrap: anywhere;
}
.bcu-facts__icon {
  margin-top: 2px;
  opacity: 0.7;
}

.bcu-research {
  padding-top: var(--cu-space-3);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.bcu-branches {
  display: grid;
  gap: var(--cu-space-3);
}
.bcu-branch {
  overflow-wrap: anywhere;
}
.bcu-new {
  margin-top: var(--cu-space-1);
  color: var(--cu-success-ink);
}

.bcu-list {
  margin-top: 0.75rem;
}
.bcu-list li {
  margin-top: 0.6rem;
  line-height: 1.7;
  font-size: 0.92rem;
}
</style>
