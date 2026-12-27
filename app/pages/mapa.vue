<template>
  <v-container fluid class="px-4 py-2 pa-sm-4">
    <ShareButtons corner />
    <h1 class="cu-section-title mb-2">{{ t('map.title') }}</h1>
    <p class="text-body-2 mb-4">{{ t('map.subtitle') }}</p>

    <v-row dense class="mb-2">
      <v-col cols="12" md="9">
        <ReferenceAddress @select="setLocation" />
      </v-col>
      <v-col cols="12" md="3" class="d-flex align-start pt-md-8">
        <v-btn color="primary" :loading="locating" block class="mb-2 mb-md-0" @click="locate">
          <v-icon start>mdi-crosshairs-gps</v-icon>{{ t('map.useMyLocation') }}
        </v-btn>
      </v-col>
      <v-col cols="12" sm="6" md="3">
        <v-select
          v-model="currency"
          :items="currencyItems"
          :label="t('map.currency')"
          density="compact"
          variant="outlined"
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6" md="3">
        <v-select
          v-model="direction"
          :items="directionItems"
          :label="t('map.direction')"
          density="compact"
          variant="outlined"
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6" md="3" class="d-flex align-center">
        <div class="px-1 flex-grow-1">
          <span class="text-caption">{{ t('map.radius') }}: {{ radiusKm }} km</span>
          <VSlider
            v-model="radiusKm"
            :min="1"
            :max="50"
            :step="1"
            hide-details
            density="compact"
            :aria-label="`${t('map.radius')} (km)`"
          />
        </div>
      </v-col>
      <v-col cols="12" sm="6" md="3">
        <v-switch
          v-model="showCash"
          :label="t('map.cashPoints')"
          color="teal"
          density="compact"
          hide-details
          @update:model-value="onToggleCash"
        />
        <v-switch
          v-model="showRegistry"
          :label="t('map.registryPoints')"
          color="deep-purple"
          density="compact"
          hide-details
          @update:model-value="onToggleRegistry"
        />
      </v-col>
    </v-row>

    <v-alert
      v-if="geoError"
      variant="flat"
      type="warning"
      density="compact"
      class="mb-2"
      closable
      @click:close="geoError = ''"
    >
      {{ geoError }}
    </v-alert>

    <v-row>
      <v-col cols="12" md="8">
        <LocationsMap
          ref="mapRef"
          :branches="branches"
          :user-location="userLocation"
          :radius-km="userLocation ? radiusKm : 0"
          :highlight-id="highlightId"
          :popup-for="popupFor"
          :cash-points="extraPoints"
          :cash-label="t('map.withdrawCash')"
          height="72vh"
          @marker-click="onMarkerClick"
          @map-point="setLocation"
        />
        <p class="text-caption mt-2 mb-0">{{ t('map.tapMapHint') }}</p>
        <p class="text-caption mt-1 mb-0">
          <NuxtLink to="/casas-de-cambio-habilitadas-bcu" class="cu-link">
            {{ t('map.registryHint') }}
          </NuxtLink>
        </p>
      </v-col>
      <v-col cols="12" md="4">
        <v-card variant="outlined" class="ranked-panel">
          <v-card-title class="text-subtitle-1">
            {{ userLocation ? t('map.bestNearby') : t('map.setLocationPrompt') }}
          </v-card-title>
          <!-- Sorted by distance from the visitor: the order alone says where they are. Masked
               for Microsoft Clarity, like the map. -->
          <v-card-text
            v-if="userLocation && ranked.length"
            class="pa-0 mapa-cercanos"
            data-clarity-mask="true"
          >
            <v-list density="compact">
              <v-list-item
                v-for="(r, i) in ranked"
                :key="r.branch.id"
                :active="r.branch.id === highlightId"
                @click="focus(r.branch.id)"
              >
                <template #prepend>
                  <span class="rank-num">{{ i + 1 }}</span>
                </template>
                <v-list-item-title>
                  {{ nameFor(r.branch) }} — {{ formatRate(r.rate) }}
                </v-list-item-title>
                <v-list-item-subtitle>
                  {{ r.branch.locality || r.branch.dept }} · {{ r.distanceKm.toFixed(1) }} km
                </v-list-item-subtitle>
              </v-list-item>
            </v-list>
          </v-card-text>
          <v-card-text v-else-if="userLocation">
            {{ t('map.noneInRadius') }}
          </v-card-text>
          <v-card-text v-else>
            {{ t('map.setLocationHint') }}
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { VSlider } from 'vuetify/components'
import { computed, onMounted, ref } from 'vue'
import LocationsMap from '~/components/map/LocationsMap.vue'
import ReferenceAddress from '~/components/rentals/ReferenceAddress.vue'
import { localityAndDept } from '~/utils/branchLocality'
import { buildRatesByOrigin, rankNearby, type RatesByOrigin } from '~/utils/nearbyRates'
import {
  registryMapPoints,
  type RegistryMapPoint,
  type RegistryResponse,
} from '~/utils/bcuRegistry'

const { t, locale } = useI18n()
const route = useRoute()
const { getAllLocations, getProcessedExchangeData, getCashPoints } = useApiService()

const branches = ref<any[]>([])
const ratesByOrigin = ref<RatesByOrigin>({})
const localData = ref<Record<string, any>>({})

const currency = ref('USD')
const direction = ref<'buy' | 'sell'>('buy')
const radiusKm = ref(5)
const userLocation = ref<{ lat: number; lng: number } | null>(null)
const highlightId = ref<string | null>(null)
const locating = ref(false)
const geoError = ref('')
const mapRef = ref<any>(null)
const showCash = ref(false)
const cashPoints = ref<any[]>([])
// The casas the BCU licenses that publish no rate the site can read: on the map too, in their own
// colour and off by default, so the visitor who only cares about the price is not handed points
// that cannot answer it.
const showRegistry = ref(false)
const registryPoints = ref<RegistryMapPoint[]>([])
const localePath = useLocalePath()

const extraPoints = computed(() => [
  ...(showCash.value ? cashPoints.value : []),
  ...(showRegistry.value
    ? registryPoints.value.map(p => ({
        ...p,
        tag: t('map.registryPointTag'),
        color: '#5e35b1',
        glyph: 'B',
        link: {
          url: localePath('/casas-de-cambio-habilitadas-bcu'),
          label: t('map.registryPointLink'),
        },
      }))
    : []),
])

// Currencies actually present in today's rate data, USD first.
const currencyItems = computed(() => {
  const set = new Set<string>()
  for (const o of Object.keys(ratesByOrigin.value)) {
    for (const c of Object.keys(ratesByOrigin.value[o])) set.add(c)
  }
  const arr = Array.from(set)
  arr.sort((a, b) => (a === 'USD' ? -1 : b === 'USD' ? 1 : a.localeCompare(b)))
  return arr
})

const directionItems = computed(() => [
  { title: t('map.haveForeign', { c: currency.value }), value: 'buy' },
  { title: t('map.needForeign', { c: currency.value }), value: 'sell' },
])

const ranked = computed(() => {
  if (!userLocation.value) return []
  return rankNearby(
    branches.value,
    ratesByOrigin.value,
    userLocation.value,
    radiusKm.value,
    currency.value,
    direction.value
  )
})

// Real casa name: canonical localData name first, then the branch's own name
// (OSM/web extras carry it, and casas absent from localData still have one),
// only falling back to the origin slug as a last resort.
function nameFor(branch: { origin: string; name?: string }): string {
  return localData.value[branch.origin]?.name || branch.name || branch.origin
}
function formatRate(n: number): string {
  return new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(n)
}
function popupFor(b: any): string {
  const rate = ratesByOrigin.value[b.origin]?.[currency.value]
  const esc = (s: string) =>
    String(s).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
    )
  const rawDir =
    b.mapUrl && /^https?:\/\//i.test(b.mapUrl)
      ? b.mapUrl
      : `https://www.google.com/maps/search/${encodeURIComponent(`${b.name} ${b.address} ${b.locality || b.dept}`)}`
  const dir = esc(rawDir)
  const rateLine = rate
    ? `<br>${esc(currency.value)}: ${t('compra')} ${rate.buy ?? '—'} / ${t('venta')} ${rate.sell ?? '—'}`
    : ''
  const hoursSource = b.fieldSources?.hours
  const sourceLine =
    hoursSource && /^https:\/\//i.test(hoursSource.url)
      ? `<br><a href="${esc(hoursSource.url)}" target="_blank" rel="noopener noreferrer">${esc(hoursSource.publisher)}</a> · ${esc(hoursSource.verifiedAt)}`
      : ''
  return (
    `<strong>${esc(nameFor(b))}</strong><br>${esc(b.address)}<br>${esc(localityAndDept(b))}` +
    (b.hours ? `<br><em>${esc(b.hours)}</em>` : '') +
    sourceLine +
    rateLine +
    `<br><a href="${dir}" target="_blank" rel="noopener">${t('map.directions')} →</a>`
  )
}

onMounted(() => {
  if (route.query.cash) {
    showCash.value = true
    onToggleCash(true)
  }
  if (route.query.habilitadas) {
    showRegistry.value = true
    onToggleRegistry(true)
  }
})

async function onToggleCash(v: boolean) {
  if (v && cashPoints.value.length === 0) {
    cashPoints.value = await getCashPoints()
  }
}

async function onToggleRegistry(v: boolean) {
  if (!v || registryPoints.value.length) return
  try {
    registryPoints.value = registryMapPoints(await $fetch<RegistryResponse>('/api/bcu-registry'))
  } catch {
    registryPoints.value = []
  }
}

function onMarkerClick(b: any) {
  highlightId.value = b.id
}
function focus(id: string) {
  highlightId.value = id
  mapRef.value?.focusBranch(id)
}
// Three ways to set the point: GPS, a typed address, or a tap on the map. GPS alone left
// anyone who denied the permission (or browses on desktop) ranked around a fixed Montevideo.
function setLocation(point: { lat: number; lng: number }) {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return
  userLocation.value = { lat: point.lat, lng: point.lng }
  geoError.value = ''
  highlightId.value = null
}
function locate() {
  if (!import.meta.client || !navigator.geolocation) {
    geoError.value = t('map.geoUnavailable')
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    pos => {
      setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      locating.value = false
    },
    () => {
      // No invented fallback: ranking around a point the visitor never chose is worse than
      // asking them to type an address or tap the map.
      geoError.value = t('map.geoDenied')
      locating.value = false
    },
    { enableHighAccuracy: true, timeout: 8000 }
  )
}

// Load data (client-side; the list is large and not needed for SSR/SEO body).
const { data } = await useLazyAsyncData('mapa-data', async () => {
  const [locs, processed] = await Promise.all([getAllLocations(), getProcessedExchangeData('')])
  return { locs, processed }
})
watch(
  data,
  d => {
    if (!d) return
    branches.value = d.locs || []
    ratesByOrigin.value = buildRatesByOrigin((d.processed?.exchangeData || []) as any[])
    localData.value = d.processed?.localData || {}
    if (currencyItems.value.length && !currencyItems.value.includes(currency.value)) {
      currency.value = currencyItems.value[0]
    }
  },
  { immediate: true }
)

// The map reads its state (currency, casa, coordinates) from the query string,
// so a shared link like /mapa?casa=brou is a distinct URL Google will index
// alongside this one unless the page points every variant back here.
const canonicalUrl = computed(() => `https://cambio-uruguay.com${localePath('/mapa')}`)

useSeoMeta({
  title: () => t('seo.mapaTitle'),
  description: () => t('seo.mapaDescription'),
  ogTitle: () => t('seo.mapaTitle'),
  ogDescription: () => t('seo.mapaDescription'),
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
})
defineOgImageComponent('Cambio', {
  title: () => t('seo.mapaTitle'),
  tag: 'Mapa',
  locale: locale.value as 'es' | 'en' | 'pt',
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
            '@type': 'ItemList',
            name: t('seo.mapaTitle'),
            numberOfItems: branches.value.length,
          },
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
                name: t('map.title'),
                item: canonicalUrl.value,
              },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.ranked-panel {
  max-height: 72vh;
  overflow-y: auto;
}
.rank-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: #fff;
  font-size: var(--cu-font-label);
}
</style>
