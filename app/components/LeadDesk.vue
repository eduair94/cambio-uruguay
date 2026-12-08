<!--
THESIS: A B2B lead desk over phones the site already reads, with the number behind the ad-free
donation. Two verticals share one shell: viviendas (InfoCasas) and autos.
OWN-WORLD: Cambio Uruguay surfaces, blue actions, the shared filter-sheet pattern for phones.
STORY: Pick the vertical, filter the market, see who is advertising it, donate to read and download.
FIRST VIEWPORT: What it is, the censored-number notice, the vertical switch, the filters, the table.
-->
<template>
  <div class="lead-desk">
    <header class="lead-desk__head">
      <slot name="head" />
    </header>

    <VTabs :model-value="vertical" class="mb-4" density="compact">
      <VTab value="viviendas" to="/contactos-inmobiliarios-uruguay">Viviendas</VTab>
      <VTab value="autos" to="/contactos-autos-uruguay">Autos</VTab>
    </VTabs>

    <VAlert v-if="data && !data.access.full" type="info" variant="tonal" class="mb-4" role="status">
      <div class="font-weight-bold mb-1">
        {{
          data.access.signedIn
            ? 'Tus números están censurados'
            : 'Iniciá sesión para ver y descargar'
        }}
      </div>
      <p class="mb-2">{{ CENSOR_NOTE }}</p>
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

      <div v-if="vertical === 'viviendas'" class="lead-desk__filters">
        <VTextField
          v-model="propertyFilters.q"
          label="Buscar inmobiliaria, título o barrio"
          @keydown.enter="apply"
        />
        <VSelect v-model="propertyFilters.operation" :items="operationOptions" label="Operación" />
        <VSelect
          v-model="propertyFilters.department"
          :items="departmentOptions"
          label="Departamento"
        />
        <VTextField v-model="propertyFilters.neighborhood" label="Barrio" />
        <VSelect v-model="propertyFilters.propertyType" :items="typeOptions" label="Tipo" />
        <VSelect v-model="propertyFilters.bedrooms" :items="bedroomOptions" label="Dormitorios" />
        <VTextField
          v-model.number="propertyFilters.priceMin"
          label="Precio desde"
          type="number"
          min="0"
        />
        <VTextField
          v-model.number="propertyFilters.priceMax"
          label="Precio hasta"
          type="number"
          min="0"
        />
        <VSelect v-model="propertyFilters.currency" :items="currencyOptions" label="Moneda" />
        <VTextField v-model="propertyFilters.agency" label="Inmobiliaria" />
        <VSelect
          v-model="propertyFilters.sellerType"
          :items="propertySellerOptions"
          label="Anunciante"
        />
        <VSelect
          v-model="propertyFilters.origin"
          :items="propertyOriginOptions"
          label="Cómo se obtuvo"
        />
        <VSelect v-model="propertyFilters.days" :items="dayOptions" label="Leído" />
      </div>

      <div v-else class="lead-desk__filters">
        <VTextField
          v-model="carFilters.q"
          label="Buscar marca, modelo o automotora"
          @keydown.enter="apply"
        />
        <VTextField v-model="carFilters.brand" label="Marca" />
        <VTextField v-model="carFilters.model" label="Modelo" />
        <VTextField
          v-model.number="carFilters.yearMin"
          label="Año desde"
          type="number"
          min="1950"
        />
        <VTextField
          v-model.number="carFilters.yearMax"
          label="Año hasta"
          type="number"
          min="1950"
        />
        <VTextField v-model.number="carFilters.kmMax" label="Km hasta" type="number" min="0" />
        <VTextField
          v-model.number="carFilters.priceMin"
          label="Precio desde"
          type="number"
          min="0"
        />
        <VTextField
          v-model.number="carFilters.priceMax"
          label="Precio hasta"
          type="number"
          min="0"
        />
        <VSelect v-model="carFilters.currency" :items="currencyOptions" label="Moneda" />
        <VSelect v-model="carFilters.fuel" :items="fuelOptions" label="Combustible" />
        <VSelect v-model="carFilters.bodyType" :items="bodyOptions" label="Carrocería" />
        <VSelect v-model="carFilters.sellerType" :items="carSellerOptions" label="Vendedor" />
        <VTextField v-model="carFilters.agency" label="Automotora" />
        <VSelect v-model="carFilters.department" :items="departmentOptions" label="Departamento" />
        <VSelect v-model="carFilters.origin" :items="carOriginOptions" label="Cómo se obtuvo" />
        <VSelect v-model="carFilters.days" :items="dayOptions" label="Leído" />
      </div>

      <div class="lead-desk__actions">
        <VBtn color="primary" @click="apply">Aplicar filtros</VBtn>
        <VBtn variant="text" @click="clearFilters">Limpiar</VBtn>
        <VSpacer />
        <VBtn variant="outlined" prepend-icon="mdi-download" :loading="exporting" @click="download">
          Descargar CSV
        </VBtn>
      </div>
    </CollapsibleSection>

    <p class="lead-desk__count" aria-live="polite">
      {{ data ? `${data.total.toLocaleString('es-UY')} ${copy.noun}` : 'Cargando…' }}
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
              aria-label="WhatsApp"
            />
          </template>
        </div>
      </template>

      <template #item.operation="{ item }">
        <VChip size="small" :color="item.operation === 'sale' ? 'info' : 'primary'" variant="tonal">
          {{ item.operation === 'sale' ? 'Venta' : 'Alquiler' }}
        </VChip>
      </template>

      <template #item.car="{ item }">
        {{ [item.brand, item.model].filter(Boolean).join(' ') }}
        <span class="text-medium-emphasis"> · {{ item.year ?? '—' }}</span>
      </template>

      <template #item.km="{ item }">{{
        item.km === null ? '—' : item.km.toLocaleString('es-UY')
      }}</template>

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

      <template #item.seller="{ item }">
        {{ item.dealerName ?? (item.sellerType === 'private' ? 'Particular' : 'Automotora') }}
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
            <span class="lead-card__agency">
              {{
                vertical === 'viviendas'
                  ? (item.agency ?? 'Sin inmobiliaria')
                  : `${item.brand ?? ''} ${item.model ?? ''}`.trim()
              }}
            </span>
            <VChip
              v-if="vertical === 'viviendas'"
              size="x-small"
              :color="item.operation === 'sale' ? 'info' : 'primary'"
              variant="tonal"
            >
              {{ item.operation === 'sale' ? 'Venta' : 'Alquiler' }}
            </VChip>
            <span v-else class="text-body-2 text-medium-emphasis">{{ item.year ?? '—' }}</span>
          </div>
          <p class="lead-card__title">{{ item.title ?? '—' }}</p>
          <p class="lead-card__meta">
            {{
              vertical === 'viviendas'
                ? [
                    item.propertyType,
                    item.bedrooms ? `${item.bedrooms} dorm.` : null,
                    item.neighborhood,
                    item.department,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'
                : [
                    item.km === null ? null : `${item.km.toLocaleString('es-UY')} km`,
                    item.fuel,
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

    <p class="lead-desk__foot">{{ copy.foot }}</p>
  </div>
</template>

<script setup lang="ts">
import { VDataTableServer, VPagination } from 'vuetify/components'

const props = defineProps<{ vertical: 'viviendas' | 'autos'; eyebrow: string }>()

type Row = Record<string, any>
interface DeskData {
  rows: Row[]
  total: number
  pages: number
  access: { full: boolean; signedIn: boolean }
}

const CENSOR_NOTE =
  'Se ve el prefijo y los últimos dígitos, suficiente para reconocer un número que ya tenés.'

const COPY = {
  viviendas: {
    noun: 'contactos',
    foot: 'Los teléfonos se leen del gesto de contacto de cada aviso con la sesión del dueño del sitio. «Respaldo del aviso» es el número que la inmobiliaria registró en InfoCasas cuando el gesto no lo devolvió. Fecha y enlace del aviso acompañan cada fila.',
  },
  autos: {
    noun: 'contactos',
    foot: 'Los teléfonos salen del texto público de cada aviso, de la página de contacto de la automotora y de Mercado Libre con la sesión del dueño. Vencen a los 21 días: la fecha y el enlace del aviso acompañan cada fila.',
  },
} as const
const copy = computed(() => COPY[props.vertical])

const auth = useAuthStore()
const { authFetch } = useAuthFetch()
const data = ref<DeskData | null>(null)
const pending = ref(false)
const exporting = ref(false)
const page = ref(1)
const perPage = ref(25)
const sortBy = ref([{ key: 'observedAt', order: 'desc' as const }])

const emptyPropertyFilters = () => ({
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
const emptyCarFilters = () => ({
  q: '',
  brand: '',
  model: '',
  yearMin: '' as number | '',
  yearMax: '' as number | '',
  kmMax: '' as number | '',
  priceMin: '' as number | '',
  priceMax: '' as number | '',
  currency: '',
  fuel: '',
  bodyType: '',
  sellerType: '',
  agency: '',
  department: '',
  origin: '',
  days: '',
})
const propertyFilters = reactive(emptyPropertyFilters())
const carFilters = reactive(emptyCarFilters())
const filters = computed(() => (props.vertical === 'viviendas' ? propertyFilters : carFilters))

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
const propertySellerOptions = [
  { title: 'Inmobiliaria', value: 'inmobiliaria' },
  { title: 'Particular', value: 'particular' },
]
const carSellerOptions = [
  { title: 'Particular', value: 'private' },
  { title: 'Automotora', value: 'dealer' },
]
const propertyOriginOptions = [
  { title: 'WhatsApp del aviso', value: 'ui_whatsapp' },
  { title: 'Teléfono del aviso', value: 'ui_call' },
  { title: 'Respaldo del aviso', value: 'page_json' },
  { title: 'Mercado Libre', value: 'ml_session' },
]
const carOriginOptions = [
  { title: 'Texto del aviso', value: 'advert_text' },
  { title: 'Página de la automotora', value: 'dealer_site' },
  { title: 'Mercado Libre', value: 'ml_session' },
]
const fuelOptions = ['nafta', 'diesel', 'electrico', 'hibrido', 'gnc'].map(value => ({
  title: value,
  value,
}))
const bodyOptions = [
  'sedan',
  'hatchback',
  'suv',
  'pickup',
  'rural',
  'furgon',
  'monovolumen',
  'coupe',
  'cabriolet',
].map(value => ({ title: value, value }))
const dayOptions = [
  { title: 'Últimas 24 h', value: 1 },
  { title: 'Últimos 7 días', value: 7 },
  { title: 'Últimos 30 días', value: 30 },
]

const propertyHeaders = [
  { title: 'Teléfono', key: 'phone', sortable: false },
  { title: 'Operación', key: 'operation', sortable: false },
  { title: 'Inmobiliaria', key: 'agency', sortable: true },
  { title: 'Aviso', key: 'title', sortable: false },
  { title: 'Lugar', key: 'place', sortable: true },
  { title: 'Tipo', key: 'details', sortable: false },
  { title: 'Precio', key: 'price', sortable: true },
  { title: 'Leído', key: 'observedAt', sortable: true },
  { title: '', key: 'actions', sortable: false },
]
const carHeaders = [
  { title: 'Teléfono', key: 'phone', sortable: false },
  { title: 'Auto', key: 'car', sortable: true },
  { title: 'Km', key: 'km', sortable: true },
  { title: 'Precio', key: 'price', sortable: true },
  { title: 'Ubicación', key: 'place', sortable: false },
  { title: 'Vendedor', key: 'seller', sortable: false },
  { title: 'Leído', key: 'observedAt', sortable: true },
  { title: '', key: 'actions', sortable: false },
]
const headers = computed(() => (props.vertical === 'viviendas' ? propertyHeaders : carHeaders))
const activeFilters = computed(
  () => Object.values(filters.value).filter(value => value !== '' && value !== null).length
)
const originNote = computed(() =>
  data.value
    ? `${copy.value.eyebrow} · ${data.value.access.full ? 'números completos' : 'números censurados'}`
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

const apiBase = computed(() =>
  props.vertical === 'viviendas' ? '/api/property-leads' : '/api/car-leads'
)
const params = () => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters.value)) {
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
    data.value = await authFetch<DeskData>(`${apiBase.value}?${params()}`)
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
  if (props.vertical === 'viviendas') Object.assign(propertyFilters, emptyPropertyFilters())
  else Object.assign(carFilters, emptyCarFilters())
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
    const csv = await authFetch<string>(`${apiBase.value}/export?${params()}`, {
      responseType: 'text',
    })
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `contactos-${props.vertical}-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  } finally {
    exporting.value = false
  }
}

watch(
  () => props.vertical,
  () => {
    page.value = 1
    data.value = null
    void load()
  }
)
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
.lead-desk {
  padding-top: 28px;
  padding-bottom: 48px;
}
:slotted(.lead-desk__head h1) {
  margin: 0;
}
:slotted(.lead-desk__intro) {
  max-width: 74ch;
  margin-top: 10px;
  line-height: 1.6;
}
.lead-desk__filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
}
.lead-desk__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}
.lead-desk__count {
  margin: 18px 0 8px;
  font-weight: 600;
}
.lead-desk__foot {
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
