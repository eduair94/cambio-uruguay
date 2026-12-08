<!--
THESIS: A B2B lead desk over the agency phones the site already reads, with the number behind the
ad-free donation.
OWN-WORLD: Cambio Uruguay surfaces, blue actions, the shared filter-sheet pattern for phones.
STORY: Filter the market, see who is advertising it, donate to read and download the numbers.
FIRST VIEWPORT: What it is, the censored-number notice, the filters, then the table.
-->
<template>
  <VContainer class="property-leads">
    <header class="property-leads__head">
      <p class="text-overline mb-1">Herramienta B2B · datos públicos de InfoCasas</p>
      <h1 class="text-h4">Contactos inmobiliarios</h1>
      <p class="property-leads__intro">
        Teléfonos de las inmobiliarias que publican en Uruguay, con la operación, la zona, el precio
        y el anunciante de cada aviso. Los números salen censurados: con el
        <NuxtLink to="/cuenta/sin-publicidad">aporte sin anuncios</NuxtLink> se ven completos y se
        pueden descargar.
      </p>
    </header>

    <VAlert v-if="data && !data.access.full" type="info" variant="tonal" class="mb-4" role="status">
      <div class="font-weight-bold mb-1">
        {{
          data.access.signedIn
            ? 'Tus números están censurados'
            : 'Iniciá sesión para ver y descargar'
        }}
      </div>
      <p class="mb-2">
        {{ CENSOR_NOTE }}
      </p>
      <div class="d-flex flex-wrap ga-2">
        <VBtn v-if="!data.access.signedIn" color="primary" @click="auth.openDialog()">
          Iniciar sesión
        </VBtn>
        <VBtn color="primary" variant="outlined" to="/cuenta/sin-publicidad">
          Quitar anuncios y ver los números
        </VBtn>
      </div>
    </VAlert>

    <CollapsibleSection icon="mdi-filter" class="mb-4">
      <template #title>
        Filtros
        <span v-if="activeFilters" class="text-body-2 text-medium-emphasis">
          · {{ activeFilters }}</span
        >
      </template>
      <div class="property-leads__filters">
        <VTextField
          v-model="filters.q"
          label="Buscar inmobiliaria, título o barrio"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          @keydown.enter="apply"
        />
        <VSelect
          v-model="filters.operation"
          :items="operationOptions"
          label="Operación"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.department"
          :items="departmentOptions"
          label="Departamento"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VTextField
          v-model="filters.neighborhood"
          label="Barrio"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.propertyType"
          :items="typeOptions"
          label="Tipo"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.bedrooms"
          :items="bedroomOptions"
          label="Dormitorios"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VTextField
          v-model.number="filters.priceMin"
          label="Precio desde"
          type="number"
          min="0"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VTextField
          v-model.number="filters.priceMax"
          label="Precio hasta"
          type="number"
          min="0"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.currency"
          :items="currencyOptions"
          label="Moneda"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VTextField
          v-model="filters.agency"
          label="Inmobiliaria"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.sellerType"
          :items="sellerOptions"
          label="Anunciante"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.origin"
          :items="originOptions"
          label="Cómo se obtuvo"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <VSelect
          v-model="filters.days"
          :items="dayOptions"
          label="Leído"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
      </div>
      <div class="property-leads__actions">
        <VBtn color="primary" @click="apply">Aplicar filtros</VBtn>
        <VBtn variant="text" @click="clearFilters">Limpiar</VBtn>
        <VSpacer />
        <VBtn variant="outlined" prepend-icon="mdi-download" :loading="exporting" @click="download">
          Descargar CSV
        </VBtn>
      </div>
    </CollapsibleSection>

    <p class="property-leads__count" aria-live="polite">
      {{ data ? `${data.total.toLocaleString('es-UY')} contactos` : 'Cargando…' }}
      <span v-if="data && !data.access.full"> · teléfonos censurados</span>
    </p>

    <VDataTableServer
      v-model:page="page"
      v-model:items-per-page="perPage"
      :headers="headers"
      :items="data?.rows ?? []"
      :items-length="data?.total ?? 0"
      :loading="pending"
      :sort-by="sortBy"
      item-value="id"
      mobile-breakpoint="md"
      density="compact"
      class="elevation-1"
      @update:options="onOptions"
    >
      <template #item.phone="{ item }">
        <div class="lead-phone">
          <span class="lead-phone__value" :class="{ 'is-masked': item.masked }">{{
            item.phone
          }}</span>
          <template v-if="!item.masked">
            <VBtn
              icon="mdi-content-copy"
              size="x-small"
              variant="text"
              :aria-label="`Copiar ${item.phone}`"
              @click="copyPhone(item.phone)"
            />
            <VBtn
              icon="mdi-whatsapp"
              size="x-small"
              variant="text"
              color="success"
              :href="`https://wa.me/${item.phone.replace(/\D/g, '')}`"
              target="_blank"
              rel="noopener"
              :aria-label="`WhatsApp de ${item.agency ?? 'la inmobiliaria'}`"
            />
          </template>
        </div>
      </template>

      <template #item.operation="{ item }">
        <VChip size="small" :color="item.operation === 'sale' ? 'info' : 'primary'" variant="tonal">
          {{ item.operation === 'sale' ? 'Venta' : 'Alquiler' }}
        </VChip>
      </template>

      <template #item.price="{ item }">
        <span v-if="item.price">{{ money(item.price, item.currency) }}</span>
        <span v-else class="text-medium-emphasis">—</span>
      </template>

      <template #item.place="{ item }">
        {{ [item.neighborhood, item.department].filter(Boolean).join(', ') || '—' }}
      </template>

      <template #item.details="{ item }">
        {{
          [item.propertyType, item.bedrooms ? `${item.bedrooms} dorm.` : null]
            .filter(Boolean)
            .join(' · ') || '—'
        }}
      </template>

      <template #item.observedAt="{ item }">{{ day(item.observedAt) }}</template>

      <template #item.actions="{ item }">
        <VBtn
          icon="mdi-open-in-new"
          size="x-small"
          variant="text"
          :href="item.url"
          target="_blank"
          rel="noopener"
          aria-label="Abrir el aviso original"
        />
      </template>

      <template #item="{ item }">
        <div class="lead-card">
          <div class="lead-card__top">
            <span class="lead-card__agency">{{ item.agency ?? 'Sin inmobiliaria' }}</span>
            <VChip
              size="x-small"
              :color="item.operation === 'sale' ? 'info' : 'primary'"
              variant="tonal"
            >
              {{ item.operation === 'sale' ? 'Venta' : 'Alquiler' }}
            </VChip>
          </div>
          <p class="lead-card__title">{{ item.title ?? '—' }}</p>
          <p class="lead-card__meta">
            {{
              [
                item.propertyType,
                item.bedrooms ? `${item.bedrooms} dorm.` : null,
                item.neighborhood,
                item.department,
              ]
                .filter(Boolean)
                .join(' · ') || '—'
            }}
          </p>
          <p class="lead-card__price">{{ item.price ? money(item.price, item.currency) : '—' }}</p>
          <div class="lead-phone mt-1">
            <span class="lead-phone__value" :class="{ 'is-masked': item.masked }">{{
              item.phone
            }}</span>
            <VBtn
              v-if="!item.masked"
              icon="mdi-whatsapp"
              size="x-small"
              variant="text"
              color="success"
              :href="`https://wa.me/${item.phone.replace(/\D/g, '')}`"
              target="_blank"
              rel="noopener"
              aria-label="WhatsApp"
            />
            <VBtn
              icon="mdi-open-in-new"
              size="x-small"
              variant="text"
              :href="item.url"
              target="_blank"
              rel="noopener"
              aria-label="Abrir el aviso"
            />
          </div>
        </div>
      </template>

      <template #bottom>
        <div class="d-flex flex-wrap align-center justify-space-between ga-2 py-2">
          <span class="text-body-2 text-medium-emphasis">{{ originNote }}</span>
          <VPagination v-model="page" :length="data?.pages ?? 1" total-visible="5" size="small" />
        </div>
      </template>
    </VDataTableServer>

    <p class="property-leads__foot">
      Los teléfonos se leen del gesto de contacto de cada aviso con la sesión del dueño del sitio.
      «Respaldo del aviso» es el número que la inmobiliaria registró en InfoCasas cuando el gesto no
      lo devolvió. Fecha y enlace del aviso acompañan cada fila: si el número cambió, se vuelve a
      leer. Política en <NuxtLink to="/privacidad">privacidad</NuxtLink>.
    </p>
  </VContainer>
</template>

<script setup lang="ts">
import type { LeadRow } from '~/utils/propertyLeads'
import { VDataTableServer, VPagination } from 'vuetify/components'

const CENSOR_NOTE =
  'Se ve el prefijo y los últimos dígitos, suficiente para reconocer un número que ya tenés.'

const auth = useAuthStore()
const { authFetch } = useAuthFetch()
const data = ref<{
  rows: LeadRow[]
  total: number
  pages: number
  access: { full: boolean; signedIn: boolean }
} | null>(null)
const pending = ref(false)
const exporting = ref(false)
const page = ref(1)
const perPage = ref(25)
const sortBy = ref([{ key: 'observedAt', order: 'desc' as const }])

const emptyFilters = () => ({
  q: '',
  operation: '',
  department: '',
  neighborhood: '',
  propertyType: '',
  bedrooms: '',
  priceMin: '' as number | '',
  priceMax: '' as number | '',
  currency: '',
  agency: '',
  sellerType: '',
  origin: '',
  days: '',
})
const filters = reactive(emptyFilters())

const operationOptions = [
  { title: 'Alquiler', value: 'rent' },
  { title: 'Venta', value: 'sale' },
]
const departmentOptions = [
  'Montevideo',
  'Canelones',
  'Maldonado',
  'Rocha',
  'Colonia',
  'San José',
  'Flores',
  'Florida',
  'Lavalleja',
  'Durazno',
  'Soriano',
  'Río Negro',
  'Paysandú',
  'Salto',
  'Artigas',
  'Rivera',
  'Tacuarembó',
  'Cerro Largo',
  'Treinta y Tres',
].map(value => ({ title: value, value }))
const typeOptions = [
  'apartamento',
  'casa',
  'cochera',
  'local',
  'oficina',
  'terreno',
  'galpon',
  'campo',
  'chacra',
].map(value => ({ title: value, value }))
const bedroomOptions = [0, 1, 2, 3, 4, 5].map(value => ({
  title: value === 0 ? 'Monoambiente' : String(value),
  value,
}))
const currencyOptions = ['UYU', 'USD'].map(value => ({ title: value, value }))
const sellerOptions = [
  { title: 'Inmobiliaria', value: 'inmobiliaria' },
  { title: 'Particular', value: 'particular' },
]
const originOptions = [
  { title: 'WhatsApp del aviso', value: 'ui_whatsapp' },
  { title: 'Teléfono del aviso', value: 'ui_call' },
  { title: 'Respaldo del aviso', value: 'page_json' },
]
const dayOptions = [
  { title: 'Últimas 24 h', value: 1 },
  { title: 'Últimos 7 días', value: 7 },
  { title: 'Últimos 30 días', value: 30 },
]

const headers = [
  { title: 'Teléfono', key: 'phone', sortable: false },
  { title: 'Operación', key: 'operation', sortable: false },
  { title: 'Inmobiliaria', key: 'agency', sortable: true },
  { title: 'Aviso', key: 'title', sortable: false },
  { title: 'Lugar', key: 'place', sortable: true },
  { title: 'Tipo', key: 'details', sortable: false },
  { title: 'Precio', key: 'price', sortable: true },
  { title: 'Leído', key: 'observedAt', sortable: true },
  { title: '', key: 'actions', sortable: false },
] as const

const activeFilters = computed(
  () => Object.values(filters).filter(value => value !== '' && value !== null).length
)
const originNote = computed(() =>
  data.value
    ? `Datos públicos de InfoCasas · ${data.value.access.full ? 'números completos' : 'números censurados'}`
    : ''
)

const money = (value: number, currency: string | null) =>
  new Intl.NumberFormat('es-UY', {
    style: 'currency',
    currency: currency === 'USD' ? 'USD' : 'UYU',
    maximumFractionDigits: 0,
  }).format(value)
const day = (value: string) =>
  new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    timeZone: 'America/Montevideo',
  }).format(new Date(value))

const params = () => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) query.set(key, String(value))
  }
  const sort = sortBy.value[0]
  if (sort) {
    query.set('sort', sort.key)
    query.set('order', sort.order)
  }
  query.set('page', String(page.value))
  query.set('perPage', String(perPage.value))
  return query
}

let request = 0
async function load() {
  const current = ++request
  pending.value = true
  try {
    data.value = await authFetch(`/api/property-leads?${params()}`)
  } catch {
    if (current === request) data.value = null
  } finally {
    if (current === request) pending.value = false
  }
}
function apply() {
  page.value = 1
  void load()
}
function clearFilters() {
  Object.assign(filters, emptyFilters())
  apply()
}
function onOptions(options: { page: number; itemsPerPage: number; sortBy: typeof sortBy.value }) {
  page.value = options.page
  perPage.value = options.itemsPerPage
  sortBy.value = options.sortBy
  void load()
}
async function copyPhone(phone: string) {
  try {
    await navigator.clipboard.writeText(phone)
  } catch {
    // sin clipboard queda el enlace de WhatsApp
  }
}
async function download() {
  exporting.value = true
  try {
    const csv = await authFetch<string>(`/api/property-leads/export?${params()}`, {
      responseType: 'text',
    })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `contactos-inmobiliarios-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  } finally {
    exporting.value = false
  }
}

useSeoMeta({
  title: 'Contactos inmobiliarios de Uruguay',
  description:
    'Teléfonos de inmobiliarias de Uruguay por zona, tipo y precio. Con el aporte sin anuncios se ven completos.',
})
useHead({
  link: [{ rel: 'canonical', href: 'https://cambio-uruguay.com/contactos-inmobiliarios-uruguay' }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Dataset',
            name: 'Contactos de inmobiliarias de Uruguay',
            description:
              'Teléfonos de inmobiliarias que publican avisos en Uruguay, con operación, zona, tipo, precio y anunciante.',
            spatialCoverage: 'Uruguay',
            isAccessibleForFree: true,
            creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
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
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Contactos inmobiliarios',
                item: 'https://cambio-uruguay.com/contactos-inmobiliarios-uruguay',
              },
            ],
          },
        ],
      }),
    },
  ],
})

onMounted(() =>
  watch(
    () => [auth.ready, auth.user?.uid] as const,
    ([ready]) => {
      if (ready) void load()
    },
    { immediate: true }
  )
)
onBeforeUnmount(() => {
  ++request
})
</script>

<style scoped>
.property-leads {
  padding-top: 28px;
  padding-bottom: 48px;
}
.property-leads__intro {
  max-width: 74ch;
  margin-top: 10px;
  line-height: 1.6;
}
.property-leads__filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
}
.property-leads__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}
.property-leads__count {
  margin: 18px 0 8px;
  font-weight: 600;
}
.property-leads__foot {
  max-width: 90ch;
  margin-top: 18px;
  font-size: 0.82rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.lead-phone {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}
.lead-phone__value.is-masked {
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.lead-card {
  padding: 10px 2px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.lead-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.lead-card__agency {
  font-weight: 600;
}
.lead-card__title {
  margin: 6px 0 2px;
  font-size: 0.9rem;
}
.lead-card__meta,
.lead-card__price {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
