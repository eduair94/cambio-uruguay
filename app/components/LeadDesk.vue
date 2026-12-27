<!--
THESIS: A B2B lead desk over phones the site already reads, with the number behind the ad-free
donation. Three verticals share one shell: viviendas, autos and productos.
OWN-WORLD: Cambio Uruguay surfaces, blue actions, the shared filter-sheet pattern for phones.
STORY: Pick the vertical, filter the market, see who is advertising it, donate to read and download.
FIRST VIEWPORT: What it is, the censored-number notice, the vertical switch, the filters, the table.
-->
<template>
  <div class="lead-desk">
    <header class="lead-desk__head">
      <slot name="head" />
    </header>

    <VTabs :model-value="vertical" class="lead-desk__tabs mb-4" density="compact">
      <VTab v-for="desk in DESKS" :key="desk.value" :value="desk.value" :to="desk.to">
        {{ desk.label }}
      </VTab>
    </VTabs>

    <!-- The hook: what the donation unlocks here, measured as a GA4 promotion (slot `lead-desk`). -->
    <VAlert
      v-if="data && !data.access.full"
      ref="unlockPanel"
      type="info"
      variant="tonal"
      class="mb-4"
      role="status"
      data-testid="lead-unlock"
    >
      <div class="font-weight-bold mb-1">Con el plan Completo ves todos los teléfonos</div>
      <p class="mb-2">
        {{ CENSOR_NOTE }} Podés probar con uno de cada {{ LEAD_SAMPLE_ONE_IN }} números, marcado
        como «muestra gratis».
      </p>
      <BulletList class="mb-3">
        <li>Copiá los teléfonos o abrí WhatsApp desde cada fila.</li>
        <li>Descargá un CSV con una fila por aviso o por anunciante, o una libreta .vcf.</li>
        <li>
          Recibí por correo los contactos nuevos de hasta {{ LEAD_ALERT_LIMITS.completo }}
          búsquedas cada día.
        </li>
        <li>Navegá sin anuncios en todo el sitio.</li>
      </BulletList>
      <p class="mb-2">
        <strong>Pago único de {{ completoOnce }} por {{ AD_FREE_MONTHS }} meses.</strong>
        Podés pagar sin cuenta y activarlo después. No se renueva solo.
      </p>
      <p class="mb-3">
        También podés
        <NuxtLink
          class="cu-link"
          data-cta="lead-completo-mensual"
          :to="`${offerUrl('completo')}&periodo=mes`"
          @click="trackPlanLink"
          >suscribirte por {{ completoMonthly }} al mes</NuxtLink
        >. Necesitás una cuenta y podés cancelar cuando quieras.
      </p>
      <div class="cu-actions">
        <VBtn
          color="primary"
          variant="flat"
          class="cu-cta-btn"
          prepend-icon="mdi-lock-open-variant"
          :href="offerUrl('completo')"
          @click.exact.prevent="unlock('lead-desk')"
        >
          Ver los números completos
        </VBtn>
        <VBtn
          v-if="!data.access.signedIn"
          variant="outlined"
          class="cu-cta-btn"
          @click="auth.openDialog()"
        >
          Iniciar sesión si ya aportaste
        </VBtn>
      </div>
      <p class="text-body-2 mt-3 mb-0">
        El
        <NuxtLink
          class="cu-link"
          data-cta="lead-empresa"
          :to="offerUrl('empresa')"
          @click="trackPlanLink"
          >plan Empresa</NuxtLink
        >
        ({{ empresaOnce }} por {{ AD_FREE_MONTHS }} meses) incluye descargas de hasta
        {{ EMPRESA_ROWS }} filas, {{ LEAD_ALERT_LIMITS.empresa }} búsquedas con aviso diario, la API
        con el cupo Empresa y el monitor de competencia con una clave activa.
      </p>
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
          hide-details
          clearable
          label="Buscar inmobiliaria, título o barrio"
          @keydown.enter="apply"
        />
        <VSelect
          v-model="propertyFilters.operation"
          hide-details
          clearable
          :items="operationOptions"
          label="Operación"
        />
        <VSelect
          v-model="propertyFilters.department"
          hide-details
          clearable
          :items="departmentOptions"
          label="Departamento"
        />
        <VTextField v-model="propertyFilters.neighborhood" hide-details clearable label="Barrio" />
        <VSelect
          v-model="propertyFilters.propertyType"
          hide-details
          clearable
          :items="typeOptions"
          label="Tipo"
        />
        <VSelect
          v-model="propertyFilters.bedrooms"
          hide-details
          clearable
          :items="bedroomOptions"
          label="Dormitorios"
        />
        <VTextField
          v-model.number="propertyFilters.priceMin"
          hide-details
          clearable
          label="Precio desde"
          type="number"
          min="0"
        />
        <VTextField
          v-model.number="propertyFilters.priceMax"
          hide-details
          clearable
          label="Precio hasta"
          type="number"
          min="0"
        />
        <VSelect
          v-model="propertyFilters.currency"
          hide-details
          clearable
          :items="currencyOptions"
          label="Moneda"
        />
        <VTextField v-model="propertyFilters.agency" hide-details clearable label="Inmobiliaria" />
        <VSelect
          v-model="propertyFilters.sellerType"
          hide-details
          clearable
          :items="propertySellerOptions"
          label="Anunciante"
        />
        <VSelect
          v-model="propertyFilters.origin"
          hide-details
          clearable
          :items="propertyOriginOptions"
          label="Cómo se obtuvo"
        />
        <VSelect
          v-model="propertyFilters.days"
          hide-details
          clearable
          :items="dayOptions"
          label="Leído"
        />
        <VSelect
          v-model="propertyFilters.wa"
          hide-details
          clearable
          :items="waOptions"
          label="WhatsApp"
        />
      </div>

      <LeadsProductFilters
        v-else-if="vertical === 'productos'"
        class="lead-desk__filters"
        :filters="productFilters"
        :categories="data?.categories ?? []"
        :currency-options="currencyOptions"
        :day-options="dayOptions"
        :wa-options="waOptions"
        @change="(key, value) => Object.assign(productFilters, { [key]: value })"
        @apply="apply"
      />

      <div v-else class="lead-desk__filters">
        <VTextField
          v-model="carFilters.q"
          hide-details
          clearable
          label="Buscar marca, modelo o automotora"
          @keydown.enter="apply"
        />
        <VTextField v-model="carFilters.brand" hide-details clearable label="Marca" />
        <VTextField v-model="carFilters.model" hide-details clearable label="Modelo" />
        <VTextField
          v-model.number="carFilters.yearMin"
          hide-details
          clearable
          label="Año desde"
          type="number"
          min="1950"
        />
        <VTextField
          v-model.number="carFilters.yearMax"
          hide-details
          clearable
          label="Año hasta"
          type="number"
          min="1950"
        />
        <VTextField
          v-model.number="carFilters.kmMax"
          hide-details
          clearable
          label="Km hasta"
          type="number"
          min="0"
        />
        <VTextField
          v-model.number="carFilters.priceMin"
          hide-details
          clearable
          label="Precio desde"
          type="number"
          min="0"
        />
        <VTextField
          v-model.number="carFilters.priceMax"
          hide-details
          clearable
          label="Precio hasta"
          type="number"
          min="0"
        />
        <VSelect
          v-model="carFilters.currency"
          hide-details
          clearable
          :items="currencyOptions"
          label="Moneda"
        />
        <VSelect
          v-model="carFilters.fuel"
          hide-details
          clearable
          :items="fuelOptions"
          label="Combustible"
        />
        <VSelect
          v-model="carFilters.bodyType"
          hide-details
          clearable
          :items="bodyOptions"
          label="Carrocería"
        />
        <VSelect
          v-model="carFilters.sellerType"
          hide-details
          clearable
          :items="carSellerOptions"
          label="Vendedor"
        />
        <VSelect
          v-model="carFilters.fit"
          hide-details
          clearable
          :items="fitOptions"
          label="Precio vs. automotora"
        />
        <VSelect
          v-model="carFilters.negotiable"
          hide-details
          clearable
          :items="negotiableOptions"
          label="Negociable"
        />
        <VTextField v-model="carFilters.agency" hide-details clearable label="Automotora" />
        <VSelect
          v-model="carFilters.department"
          hide-details
          clearable
          :items="departmentOptions"
          label="Departamento"
        />
        <VSelect
          v-model="carFilters.origin"
          hide-details
          clearable
          :items="carOriginOptions"
          label="Cómo se obtuvo"
        />
        <VSelect
          v-model="carFilters.days"
          hide-details
          clearable
          :items="dayOptions"
          label="Leído"
        />
        <VSelect
          v-model="carFilters.wa"
          hide-details
          clearable
          :items="waOptions"
          label="WhatsApp"
        />
      </div>

      <div class="lead-desk__actions">
        <VBtn v-if="activeFilters" variant="text" @click="clearFilters">Limpiar filtros</VBtn>
        <VSpacer />
        <!-- Aviso diario de contactos nuevos para estos filtros: con el aporte (kind lead-search). -->
        <VBtn
          id="lead-desk-alert"
          variant="outlined"
          prepend-icon="mdi-bell-plus-outline"
          data-testid="lead-alert"
          @click="followSearch"
        >
          Avisarme de contactos nuevos
        </VBtn>
        <VMenu location="bottom end">
          <template #activator="{ props: menu }">
            <VBtn
              v-bind="menu"
              variant="outlined"
              prepend-icon="mdi-download"
              append-icon="mdi-menu-down"
              :loading="exporting"
              data-testid="lead-download"
            >
              Descargar
            </VBtn>
          </template>
          <VList density="comfortable" max-width="340">
            <VListItem
              v-for="option in downloadOptions"
              :key="option.format"
              :prepend-icon="option.icon"
              :title="option.title"
              :subtitle="option.subtitle"
              :data-testid="`lead-download-${option.format}`"
              @click="download(option.format)"
            >
              <template v-if="option.locked" #append>
                <VIcon icon="mdi-lock" size="small" aria-label="Con el aporte" />
              </template>
            </VListItem>
          </VList>
        </VMenu>
      </div>
    </CollapsibleSection>

    <p v-if="data" class="lead-desk__count" aria-live="polite">
      {{ data.total.toLocaleString('es-UY') }} {{ copy.noun }}
      <span v-if="!data.access.full" class="text-medium-emphasis"> · teléfonos censurados</span>
    </p>
    <LoadingState v-else-if="!failed" class="lead-desk__count" label="Cargando contactos" />

    <VAlert
      v-if="downloadError"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-4"
      role="alert"
      closable
      @click:close="downloadError = ''"
    >
      {{ downloadError }}
    </VAlert>

    <VAlert v-if="failed" type="warning" variant="tonal" class="mb-4" role="alert">
      No se pudieron leer los contactos.
      <template #append>
        <VBtn variant="text" @click="load">Reintentar</VBtn>
      </template>
    </VAlert>

    <VDataTableServer
      v-model:page="page"
      v-model:items-per-page="perPage"
      v-model:sort-by="sortBy"
      :headers="headers"
      :items="data?.rows ?? []"
      :items-length="data?.total ?? 0"
      :loading="pending"
      item-value="id"
      must-sort
      class="lead-desk__table"
      loading-text="Cargando contactos…"
      no-data-text="Ningún contacto con esos filtros."
      @update:options="onOptions"
    >
      <template #item.agency="{ item }">
        <div class="lead-ad">
          <div class="lead-ad__top">
            <span class="font-weight-medium">{{ item.agency ?? 'Sin inmobiliaria' }}</span>
            <VChip
              size="x-small"
              :color="item.operation === 'sale' ? 'info' : 'primary'"
              variant="tonal"
            >
              {{ item.operation === 'sale' ? 'Venta' : 'Alquiler' }}
            </VChip>
          </div>
          <a :href="item.url" target="_blank" rel="noopener" class="lead-ad__title">
            {{ item.title ?? 'Ver el aviso' }}
            <VIcon icon="mdi-open-in-new" size="x-small" aria-label="(se abre en otra pestaña)" />
          </a>
        </div>
      </template>

      <template #item.brand="{ item }">
        <div class="lead-ad">
          <div class="lead-ad__top">
            <span class="font-weight-medium">
              {{ [item.brand, item.model, item.year].filter(Boolean).join(' ') }}
            </span>
            <VChip size="x-small" variant="tonal">
              {{ item.sellerType === 'private' ? 'Particular' : 'Automotora' }}
            </VChip>
          </div>
          <a :href="item.url" target="_blank" rel="noopener" class="lead-ad__title">
            {{ item.title || 'Ver el aviso' }}
            <VIcon icon="mdi-open-in-new" size="x-small" aria-label="(se abre en otra pestaña)" />
          </a>
          <span v-if="carMeta(item)" class="lead-ad__meta">{{ carMeta(item) }}</span>
        </div>
      </template>

      <template #item.category="{ item }">
        <div class="lead-ad">
          <div class="lead-ad__top">
            <span class="font-weight-medium">{{ item.categoryLabel }}</span>
            <VChip v-if="item.condition" size="x-small" variant="tonal">
              {{ item.condition === 'new' ? 'Nuevo' : 'Usado' }}
            </VChip>
          </div>
          <a :href="item.url" target="_blank" rel="noopener" class="lead-ad__title">
            {{ item.title || 'Ver el aviso' }}
            <VIcon icon="mdi-open-in-new" size="x-small" aria-label="(se abre en otra pestaña)" />
          </a>
        </div>
      </template>

      <template #item.department="{ item }">
        <div class="lead-place">
          <span>{{ placeHeading(item) }}</span>
          <span class="text-medium-emphasis">{{
            [item.neighborhood, item.department].filter(Boolean).join(', ')
          }}</span>
        </div>
      </template>

      <template #item.km="{ item }">
        <span class="text-no-wrap">{{
          item.km === null ? '—' : `${item.km.toLocaleString('es-UY')} km`
        }}</span>
      </template>

      <template #item.price="{ item }">
        <div class="lead-price">
          <span v-if="item.price" class="text-no-wrap">{{ money(item.price, item.currency) }}</span>
          <span v-else class="text-medium-emphasis">—</span>
          <span
            v-if="typeof item.dealerMid === 'number'"
            class="lead-price__dealer"
            :title="`Lo que pagaría una automotora, estimado: ${money(item.dealerMid, 'USD')}`"
            >Automotora {{ money(item.dealerMid, 'USD') }} · {{ dealerGapText(item.dealerGap)
            }}<template v-if="item.saysNegotiable"> · negociable</template></span
          >
        </div>
      </template>

      <template #item.phone="{ item }">
        <div class="lead-phone">
          <span class="lead-phone__value" :class="{ 'is-masked': item.masked }">{{
            leadPhoneText(item.phone)
          }}</span>
          <VChip
            v-if="item.sample"
            size="x-small"
            color="success"
            variant="tonal"
            class="lead-phone__sample"
            :title="`Uno de cada ${LEAD_SAMPLE_ONE_IN} números se ve completo para todos, para que veas que los datos existen.`"
            >muestra gratis</VChip
          >
          <VBtn
            v-if="!item.masked"
            icon="mdi-content-copy"
            size="x-small"
            variant="text"
            :aria-label="`Copiar ${item.phone}`"
            @click="copyPhone(item.phone)"
          />
          <VBtn
            v-if="item.masked"
            icon="mdi-lock-open-variant-outline"
            size="x-small"
            variant="text"
            color="primary"
            :href="offerUrl('completo')"
            aria-label="Ver el número completo"
            title="Ver el número completo"
            @click.exact.prevent="unlock('lead-desk-row')"
          />
          <!-- El popup con lo que dijo WhatsApp y el botón para escribir (LeadWhatsappDialog.vue):
               verde si el barrido confirmó que el número tiene WhatsApp. -->
          <VBtn
            icon="mdi-whatsapp"
            size="x-small"
            variant="text"
            :color="item.whatsapp === true ? 'success' : undefined"
            :class="{ 'text-medium-emphasis': item.whatsapp !== true }"
            :aria-label="whatsappLabel(item)"
            :title="whatsappLabel(item)"
            data-testid="lead-whatsapp-open"
            @click="openWhatsapp(item)"
          />
        </div>
      </template>

      <template #item.observedAt="{ item }">
        <span class="text-no-wrap">{{ day(item.observedAt) }}</span>
      </template>

      <template #bottom>
        <div class="lead-desk__bottom">
          <span class="text-body-2 text-medium-emphasis">{{ originNote }}</span>
          <VPagination
            v-if="(data?.pages ?? 1) > 1"
            v-model="page"
            :length="data?.pages ?? 1"
            size="small"
          />
        </div>
      </template>
    </VDataTableServer>

    <p class="lead-desk__foot">{{ copy.foot }}</p>

    <LeadWhatsappDialog
      v-model:open="whatsappOpen"
      :vertical="vertical"
      :row-id="whatsappRow ? rowId(whatsappRow) : null"
      :listing-title="whatsappRow?.title ?? null"
      :optout-endpoint="optoutEndpoint"
      @removed="onOptedOut"
    />
    <RentalAlertDialogHost />
  </div>
</template>

<script setup lang="ts">
import { VDataTableServer, VPagination } from 'vuetify/components'
import {
  AD_FREE_COMPLETO_MIN,
  AD_FREE_EMPRESA_MIN,
  AD_FREE_MONTHLY_PRICE,
  AD_FREE_MONTHS,
} from '~/utils/adFree'
import { promotionParams, type AdFreeSlot } from '~/utils/adFreeFunnel'
import { advertContactId, advertContactOptOut } from '~/utils/advertContact'
import { observeFirstImpression } from '~/utils/newsletterFunnel'
import {
  FACEBOOK_LEAD_ORIGIN,
  LEAD_DEPARTMENTS,
  LEAD_DESK_PATH,
  LEAD_EXPORT_LIMITS,
  LEAD_FILTER_KEYS,
  LEAD_SAMPLE_ONE_IN,
  leadExportLimits,
  leadFilterMax,
  leadPhoneText,
  type LeadExportFormat,
  type LeadVertical,
  type ProductLeadCategory,
} from '~/utils/propertyLeads'
import { LEAD_ALERT_LIMITS } from '~/utils/leadAlerts'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'

const props = defineProps<{ vertical: LeadVertical; eyebrow: string }>()

type Row = Record<string, any>
interface DeskData {
  rows: Row[]
  total: number
  pages: number
  access: { full: boolean; signedIn: boolean; tier?: string }
  /** Sólo la mesa de productos: los rubros que hoy tienen contactos. */
  categories?: ProductLeadCategory[]
}

const DESKS = [
  { value: 'viviendas', label: 'Viviendas', to: LEAD_DESK_PATH.viviendas },
  { value: 'autos', label: 'Autos', to: LEAD_DESK_PATH.autos },
  { value: 'productos', label: 'Productos', to: LEAD_DESK_PATH.productos },
] as const
/** La API de cada mesa y el campo que identifica una fila por su aviso, nunca por el teléfono. */
const SOURCE: Record<LeadVertical, { api: string; id: string }> = {
  viviendas: { api: '/api/property-leads', id: 'listingId' },
  autos: { api: '/api/car-leads', id: 'key' },
  productos: { api: '/api/product-leads', id: 'id' },
}

const CENSOR_NOTE =
  'Se ve el prefijo y los últimos dígitos, suficiente para reconocer un número que ya tenés.'
const { offerUrl, start, priceText } = useAdFreeOffer()
const completoOnce = priceText(AD_FREE_COMPLETO_MIN)
const completoMonthly = priceText(AD_FREE_MONTHLY_PRICE.completo)
const empresaOnce = priceText(AD_FREE_EMPRESA_MIN)
const EMPRESA_ROWS = LEAD_EXPORT_LIMITS.empresa.rows.toLocaleString('es-UY')

const COPY = {
  viviendas: {
    noun: 'contactos',
    foot: 'Los teléfonos se leen del gesto de contacto de cada aviso con la sesión del dueño del sitio. «Respaldo del aviso» es el número que la inmobiliaria registró en InfoCasas cuando el gesto no lo devolvió. «Facebook Marketplace» es el que el vendedor escribió en su propio aviso. Fecha y enlace del aviso acompañan cada fila.',
  },
  autos: {
    noun: 'contactos',
    foot: 'Los teléfonos salen del texto público de cada aviso, de la página de contacto de la automotora y de Mercado Libre con la sesión del dueño. En los de Facebook Marketplace, es el que el vendedor escribió en su aviso. Vencen a los 21 días: la fecha y el enlace del aviso acompañan cada fila.',
  },
  productos: {
    noun: 'contactos',
    foot: 'Los teléfonos son los que cada vendedor escribió en el título o la descripción de su aviso público. Vencen a los 30 días de la última vez que se vio el aviso: la fecha y el enlace acompañan cada fila. ¿Es tu número? Abrí el ícono de WhatsApp de la fila y pedí que lo saquemos.',
  },
} as const
const copy = computed(() => COPY[props.vertical])

const auth = useAuthStore()
const { authFetch } = useAuthFetch()
const route = useRoute()
const router = useRouter()
const track = useTrack()
const data = ref<DeskData | null>(null)
const pending = ref(false)
const failed = ref(false)
const exporting = ref(false)
const downloadError = ref('')
const page = ref(1)
const perPage = ref(25)
const sortBy = ref<{ key: string; order: 'asc' | 'desc' }[]>([{ key: 'observedAt', order: 'desc' }])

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
  wa: '',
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
  wa: '',
  fit: '',
  negotiable: '',
})
const emptyProductFilters = () => ({
  q: '',
  category: '',
  condition: '',
  sellerType: '',
  department: '',
  source: '',
  priceMin: '' as number | '',
  priceMax: '' as number | '',
  currency: '',
  days: '' as number | '',
  wa: '',
})
const propertyFilters = reactive(emptyPropertyFilters())
const carFilters = reactive(emptyCarFilters())
const productFilters = reactive(emptyProductFilters())
const filters = computed(
  () =>
    ({ viviendas: propertyFilters, autos: carFilters, productos: productFilters })[props.vertical]
)

// Los filtros viven en la URL: los directorios enlazan la mesa ya filtrada (`leadDeskLink`) y una
// búsqueda se comparte copiando la dirección. Sólo se leen las claves de la vertical.
const NUMERIC_KEYS = new Set([
  'bedrooms',
  'priceMin',
  'priceMax',
  'yearMin',
  'yearMax',
  'kmMax',
  'days',
])
function filtersFromRoute() {
  const target = filters.value as Record<string, unknown>
  for (const key of LEAD_FILTER_KEYS[props.vertical]) {
    const raw = route.query[key]
    const value = typeof raw === 'string' ? raw.trim().slice(0, leadFilterMax(key)) : ''
    if (!value || !(key in target)) continue
    const number = Number(value)
    target[key] = NUMERIC_KEYS.has(key) ? (Number.isFinite(number) ? number : '') : value
  }
}
filtersFromRoute()
function syncRoute() {
  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries(filters.value)) {
    if (value !== '' && value !== null) query[key] = String(value)
  }
  const same =
    Object.keys(query).length === Object.keys(route.query).length &&
    Object.entries(query).every(([key, value]) => route.query[key] === value)
  if (!same) void router.replace({ query }).catch(() => {})
}

const operationOptions = [
  { title: 'Alquiler', value: 'rent' },
  { title: 'Venta', value: 'sale' },
]
const departmentOptions = LEAD_DEPARTMENTS.map(value => ({ title: value, value }))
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
  { title: 'Facebook Marketplace', value: FACEBOOK_LEAD_ORIGIN },
]
const carOriginOptions = [
  { title: 'Texto del aviso', value: 'advert_text' },
  { title: 'Página de la automotora', value: 'dealer_site' },
  { title: 'Mercado Libre', value: 'ml_session' },
  { title: 'Facebook Marketplace', value: FACEBOOK_LEAD_ORIGIN },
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
const fitOptions = [
  { title: 'Pide menos de lo que pagaría', value: 'debajo' },
  { title: 'Hasta 10 % arriba', value: 'cerca' },
  { title: 'Hasta 25 % arriba', value: 'negociable' },
]
const negotiableOptions = [{ title: 'Dice que se negocia', value: '1' }]
const dealerGapText = (gap: number | null | undefined): string => {
  if (typeof gap !== 'number') return ''
  const value = Math.round(Math.abs(gap) * 100)
  return gap <= 0 ? `pide ${value} % menos` : `pide ${value} % más`
}
const waOptions = [
  { title: 'Con WhatsApp', value: 'yes' },
  { title: 'Sin WhatsApp', value: 'no' },
  { title: 'Sin verificar', value: 'unknown' },
]
const dayOptions = [
  { title: 'Últimas 24 h', value: 1 },
  { title: 'Últimos 7 días', value: 7 },
  { title: 'Últimos 30 días', value: 30 },
]

// Cinco columnas por vertical: la mesa vive al lado del riel de anuncios (~885 px) y por debajo
// de 960 px se apila sola en fichas, con el aviso como título. Las claves ordenables son las que
// entiende cada API (`LEAD_SORTS`, `CAR_LEAD_SORTS`); cada una ordena por lo que encabeza su celda.
const TITLE_CELL = { class: 'cu-cell-title' }
const propertyHeaders = [
  { title: 'Aviso', key: 'agency', sortable: true, cellProps: TITLE_CELL },
  { title: 'Lugar', key: 'department', sortable: true },
  { title: 'Precio', key: 'price', sortable: true, align: 'end' as const },
  { title: 'Teléfono', key: 'phone', sortable: false },
  { title: 'Leído', key: 'observedAt', sortable: true },
]
const carHeaders = [
  { title: 'Auto', key: 'brand', sortable: true, cellProps: TITLE_CELL },
  { title: 'Km', key: 'km', sortable: true, align: 'end' as const },
  { title: 'Precio', key: 'price', sortable: true, align: 'end' as const },
  { title: 'Teléfono', key: 'phone', sortable: false },
  { title: 'Leído', key: 'observedAt', sortable: true },
]
const productHeaders = [
  { title: 'Producto', key: 'category', sortable: true, cellProps: TITLE_CELL },
  { title: 'Vendedor', key: 'department', sortable: true },
  { title: 'Precio', key: 'price', sortable: true, align: 'end' as const },
  { title: 'Teléfono', key: 'phone', sortable: false },
  { title: 'Leído', key: 'observedAt', sortable: true },
]
const headers = computed(
  () =>
    ({ viviendas: propertyHeaders, autos: carHeaders, productos: productHeaders })[props.vertical]
)
const activeFilters = computed(
  () => Object.values(filters.value).filter(value => value !== '' && value !== null).length
)
const originNote = computed(() =>
  data.value
    ? `${props.eyebrow} · ${data.value.access.full ? 'números completos' : 'números censurados'}`
    : ''
)

const money = (value: number, currency: string | null) =>
  new Intl.NumberFormat('es-UY', {
    style: 'currency',
    currency: currency === 'USD' ? 'USD' : 'UYU',
    maximumFractionDigits: 0,
  }).format(value)
const propertyDetails = (row: Row) =>
  [row.propertyType, row.bedrooms ? `${row.bedrooms} dorm.` : null].filter(Boolean).join(' · ') ||
  '—'
const SELLER_LABEL: Record<string, string> = { business: 'Comercio', private: 'Particular' }
const placeHeading = (row: Row) =>
  props.vertical === 'productos'
    ? (SELLER_LABEL[row.sellerType] ?? 'Vendedor')
    : propertyDetails(row)
const carMeta = (row: Row) => [row.dealerName, row.fuel, row.department].filter(Boolean).join(' · ')
const day = (value: string) =>
  new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    timeZone: 'America/Montevideo',
  }).format(new Date(value))

const apiBase = computed(() => SOURCE[props.vertical].api)
const params = () => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters.value)) {
    if (value !== '' && value !== null) query.set(key, String(value))
  }
  const sort = sortBy.value[0]
  // Con el filtro de precio para automotora, el orden de partida es la cercanía: lo más barato contra
  // lo que pagaría una automotora primero. Un orden elegido en la tabla manda.
  if (props.vertical === 'autos' && carFilters.fit && (!sort || sort.key === 'observedAt')) {
    query.set('sort', 'dealerGap')
    query.set('order', 'asc')
  } else if (sort) {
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
  failed.value = false
  try {
    const result = await authFetch<DeskData>(`${apiBase.value}?${params()}`)
    if (current === request) data.value = result
  } catch {
    if (current === request) {
      data.value = null
      failed.value = true
    }
  } finally {
    if (current === request) pending.value = false
  }
}
function apply() {
  page.value = 1
  syncRoute()
  void load()
}
function clearFilters() {
  if (props.vertical === 'viviendas') Object.assign(propertyFilters, emptyPropertyFilters())
  else if (props.vertical === 'autos') Object.assign(carFilters, emptyCarFilters())
  else Object.assign(productFilters, emptyProductFilters())
}
// Los filtros se aplican solos, 400 ms después del último cambio (así lo tipeado no pide por letra).
let typing: ReturnType<typeof setTimeout> | undefined
watch(
  () => ({ ...filters.value }),
  () => {
    clearTimeout(typing)
    typing = setTimeout(apply, 400)
  }
)
// La tabla avisa página, filas y orden, también al crearse (y en el servidor): antes de montar no
// se pide nada, la primera carga la hace `onMounted`.
let mounted = false
function onOptions() {
  if (mounted) void load()
}
// El popup de WhatsApp de una fila: la fila se identifica por su aviso, nunca por el teléfono
// (que puede venir censurado).
const whatsappOpen = ref(false)
const whatsappRow = ref<Row | null>(null)
const rowId = (row: Row): string | null => row[SOURCE[props.vertical].id] ?? null
// La baja desde la mesa: los avisos de productos no tienen ficha donde pedirla, y uno de Marketplace
// puede haber salido ya del directorio.
const optoutEndpoint = computed(() => {
  const row = whatsappRow.value
  const id =
    row && props.vertical === 'productos'
      ? rowId(row)
      : row?.origin === FACEBOOK_LEAD_ORIGIN
        ? advertContactId(row.url)
        : null
  return id ? advertContactOptOut(id) : null
})
function onOptedOut() {
  whatsappOpen.value = false
  void load()
}
function openWhatsapp(row: Row) {
  whatsappRow.value = row
  whatsappOpen.value = true
}
function whatsappLabel(row: Row): string {
  if (row.whatsapp === true) return 'Tiene WhatsApp: ver el perfil'
  if (row.whatsapp === false) return 'No tiene WhatsApp: ver el detalle'
  return 'WhatsApp sin verificar: ver el detalle'
}
async function copyPhone(phone: string) {
  try {
    await navigator.clipboard.writeText(phone)
  } catch {
    // sin clipboard queda el enlace de WhatsApp
  }
}
// The offer, from the panel, a censored number or a locked download: same promotion, its own slot.
// The offer opens on the Completo plan: what a desk sells.
function unlock(slot: AdFreeSlot) {
  start(slot, { content_path: route.path }, 'completo')
}
function trackPlanLink() {
  track('select_promotion', { ...promotionParams('lead-desk'), content_path: route.path })
}
/**
 * The daily email of new contacts for these filters. It sends full numbers, so it comes with the
 * donation: without it, the button opens the offer (slot `lead-desk-alert`). The server checks too.
 */
const rentalAlerts = useRentalAlerts()
function followSearch() {
  track('lead_alert_click', {
    lead_vertical: props.vertical,
    lead_full: data.value?.access.full === true ? 'yes' : 'no',
  })
  if (data.value?.access.full !== true) {
    unlock('lead-desk-alert')
    return
  }
  const current: Record<string, string> = { vertical: props.vertical }
  for (const [key, value] of Object.entries(filters.value)) {
    if (value !== '' && value !== null && value !== undefined) current[key] = String(value)
  }
  void rentalAlerts.begin('lead-search', current)
}
const unlockPanel = ref<{ $el?: Element } | null>(null)
let stopImpression: (() => void) | null = null
watch(unlockPanel, panel => {
  stopImpression?.()
  const el = panel?.$el
  stopImpression = el
    ? observeFirstImpression(el, () => track('view_promotion', promotionParams('lead-desk')))
    : null
})

const exportLimits = computed(() => leadExportLimits(data.value?.access.tier))
const downloadOptions = computed(() => {
  const full = data.value?.access.full === true
  const rows = exportLimits.value.rows.toLocaleString('es-UY')
  return [
    {
      format: 'csv' as const,
      icon: 'mdi-file-delimited-outline',
      title: 'Un aviso por fila (CSV)',
      subtitle: full ? `Lo filtrado, hasta ${rows} avisos` : 'Con los teléfonos censurados',
      locked: false,
    },
    {
      format: 'advertisers' as const,
      icon: 'mdi-account-group-outline',
      title: 'Un anunciante por fila (CSV)',
      subtitle: 'Cuántos avisos publica, dónde y a qué precios',
      locked: false,
    },
    {
      format: 'vcf' as const,
      icon: 'mdi-card-account-phone-outline',
      title: 'Libreta para el celular (.vcf)',
      subtitle: full ? 'Se importa en el celular o en Google Contacts' : 'Con el aporte',
      locked: !full,
    },
  ]
})

const FILE = {
  csv: { type: 'text/csv;charset=utf-8', name: 'contactos', ext: 'csv' },
  advertisers: { type: 'text/csv;charset=utf-8', name: 'anunciantes', ext: 'csv' },
  vcf: { type: 'text/vcard;charset=utf-8', name: 'contactos', ext: 'vcf' },
} as const
async function download(format: LeadExportFormat) {
  if (format === 'vcf' && data.value?.access.full !== true) {
    unlock('lead-desk-download')
    return
  }
  exporting.value = true
  downloadError.value = ''
  try {
    const query = params()
    query.set('format', format)
    const body = await authFetch<string>(`${apiBase.value}/export?${query}`, {
      responseType: 'text',
    })
    const file = FILE[format]
    const url = URL.createObjectURL(new Blob([body], { type: file.type }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${file.name}-${props.vertical}-${new Date().toISOString().slice(0, 10)}.${file.ext}`
    link.click()
    URL.revokeObjectURL(url)
    track('lead_download', {
      lead_vertical: props.vertical,
      lead_format: format,
      lead_full: data.value?.access.full === true ? 'yes' : 'no',
    })
  } catch (error) {
    const status = (error as { statusCode?: number; status?: number })?.statusCode
    downloadError.value =
      status === 429
        ? `Llegaste al tope de ${exportLimits.value.perHour} descargas por hora. Probá de nuevo en un rato.`
        : 'No se pudo descargar. Probá de nuevo.'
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
// No se espera a `auth.ready`: `authFetch` ya espera la sesión (hasta 3 s) antes de pedir, y si
// Firebase no contesta nunca (un bloqueador, el CI) la mesa quedaba en «Cargando…» para siempre.
// Cuando la sesión aparece o cambia de cuenta, se vuelve a pedir con los números que le tocan.
onMounted(() => {
  mounted = true
  void load()
  watch(
    () => auth.user?.uid,
    () => void load()
  )
})
onBeforeUnmount(() => {
  ++request
  clearTimeout(typing)
  stopImpression?.()
})
</script>

<style scoped>
.lead-desk__head {
  margin-bottom: 16px;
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
  /* Un filtro con varias opciones elegidas crece solo; sus vecinos no. */
  align-items: start;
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
  font-size: var(--cu-font-meta);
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
.lead-desk__bottom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 16px;
}
.lead-ad {
  display: grid;
  gap: 2px;
  padding-block: 6px;
}
.lead-ad__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.lead-phone__sample {
  margin-inline-start: 6px;
}
.lead-ad__title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  font-size: 0.875rem;
  line-height: 1.4;
}
.lead-ad__meta,
.lead-place {
  font-size: 0.875rem;
  line-height: 1.4;
}
.lead-ad__meta {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.lead-place {
  display: grid;
}
.lead-price {
  display: grid;
  gap: 2px;
  justify-items: end;
}
.lead-price__dealer {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  text-align: end;
}
/* En tarjeta (celular) el valor va a la izquierda, bajo su etiqueta. */
/* Las tres mesas entran en un renglón desde 320 px. */
@media (max-width: 599.98px) {
  .lead-desk__tabs :deep(.v-tab) {
    min-width: 0;
    padding-inline: 8px;
  }
}
@media (max-width: 959.98px) {
  .lead-price {
    justify-items: start;
  }
  .lead-price__dealer {
    text-align: start;
  }
}
</style>
