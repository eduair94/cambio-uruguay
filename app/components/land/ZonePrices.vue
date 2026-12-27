<!--
  What bare lots ask in each place with enough of them, from `/api/land/zonas`. The browser asks for it:
  96 places in the HTML would weigh more than the list above. While it loads, a block of the table's own
  height keeps what comes below in its place. On a wide screen it opens with the places with most lots.
-->
<template>
  <div class="land-zones">
    <VAlert v-if="failed" type="error" variant="tonal">
      No pudimos leer los precios por zona.
      <VBtn variant="text" class="text-none" @click="refresh()">Reintentar</VBtn>
    </VAlert>
    <div v-else-if="!data" class="land-zones__wait" role="status">
      <span class="d-sr-only">Buscando los precios por zona</span>
      <VSkeletonLoader type="table-tbody" aria-hidden="true" />
    </div>
    <p v-else-if="!zones.length" class="cu-note">
      Todavía no hay ningún lugar con avisos suficientes para dar una cifra.
    </p>
    <template v-else>
      <DataTableTools
        :headers="headers"
        :items="shown"
        :tools="!short"
        noun="lugares"
        noun-gender="m"
        label="los precios por zona"
        data-testid="land-zone-prices"
      >
        <template #item.place="{ item }">
          <NuxtLink :to="search(item)" class="cu-link land-zones__place" translate="no">{{
            item.place
          }}</NuxtLink>
          <span class="land-zones__around" translate="no">{{ around(item) }}</span>
        </template>
      </DataTableTools>
      <VBtn v-if="short" variant="tonal" color="link" class="text-none" @click="all = true">
        Ver los {{ zones.length }} lugares
      </VBtn>
      <p class="cu-measure text-body-2 text-medium-emphasis">
        <template v-if="missingCount">
          Otros {{ missingCount }} lugares con avisos no tienen cifra: para darla pedimos al menos 8
          lotes vacíos de 3 vendedores distintos.
        </template>
        <template v-else>
          Un lugar sin cifra no está en la tabla: para darla pedimos al menos 8 lotes vacíos de 3
          vendedores distintos.
        </template>
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { LAND_PATH, landNormalizeQuery, landQueryParams, type LandZone } from '~/utils/land'
import { landNumber, landSurface, landUsd } from '~/utils/landText'
import type { DataTableToolsHeader } from '~/utils/tableTools'

/** Rows of the table before «Ver los N»: as many as the phone shows on its own. */
const FIRST_ROWS = 10

type Priced = LandZone & { lots: NonNullable<LandZone['lots']> }
interface ZonePrices {
  zones: LandZone[]
  /** Null when the catalogue could not be read. */
  generatedAt: string | null
  /** Places with adverts and too few lots for a figure. */
  without?: number
}

const localePath = useLocalePath()
const { mdAndUp } = useDisplay()
const { data, error, refresh } = useLazyFetch<ZonePrices>('/api/land/zonas', {
  server: false,
  key: 'land-zone-prices',
})
const failed = computed(() => Boolean(error.value) || data.value?.generatedAt === null)
const all = ref(false)
const zones = computed(() =>
  (data.value?.zones ?? [])
    .filter((zone): zone is Priced => zone.lots !== null)
    .sort((a, b) => b.lots.n - a.lots.n || a.place.localeCompare(b.place, 'es'))
)
const missingCount = computed(() => data.value?.without ?? 0)
// Under 960 px the table already folds its rows by itself.
const short = computed(() => mdAndUp.value && !all.value && zones.value.length > FIRST_ROWS)
const shown = computed(() => (short.value ? zones.value.slice(0, FIRST_ROWS) : zones.value))

const around = (zone: LandZone) => [zone.within, zone.department].filter(Boolean).join(', ')
const search = (zone: LandZone) =>
  localePath({
    path: LAND_PATH,
    query: landQueryParams(
      landNormalizeQuery({ tipo: 'terreno', departamento: zone.department, zona: zone.key })
    ),
  })

const digits = (usd: number) => (usd < 10 ? 1 : 0)
const unit = (usd: number) => landUsd(usd, digits(usd))
const column = (header: DataTableToolsHeader<Priced>): DataTableToolsHeader<Priced> => ({
  align: 'end',
  nowrap: true,
  filterable: false,
  // Ordering ten of the hundred would call the cheapest one a place that is not.
  sortable: !short.value,
  ...header,
})
const headers = computed<DataTableToolsHeader<Priced>[]>(() => [
  column({
    title: 'Lugar',
    key: 'place',
    align: 'start',
    nowrap: false,
    text: zone => [zone.place, around(zone)].join(', '),
  }),
  column({
    title: 'Precio por m²',
    key: 'median',
    stack: 'lead',
    text: ({ lots }) => unit(lots.medianUsdM2),
    sortValue: ({ lots }) => lots.medianUsdM2,
  }),
  column({
    title: 'La mitad pide entre',
    key: 'range',
    text: ({ lots }) =>
      `${unit(lots.p25UsdM2)} – ${landNumber(lots.p75UsdM2, digits(lots.p75UsdM2))}`,
    sortValue: ({ lots }) => lots.p25UsdM2,
  }),
  column({
    title: 'Precio típico',
    key: 'price',
    text: ({ lots }) => landUsd(lots.medianUsd),
    sortValue: ({ lots }) => lots.medianUsd,
  }),
  column({
    title: 'Tamaño típico',
    key: 'size',
    text: ({ lots }) => landSurface(lots.medianM2),
    sortValue: ({ lots }) => lots.medianM2,
  }),
  column({
    title: 'Lotes',
    key: 'n',
    text: ({ lots }) => landNumber(lots.n),
    sortValue: ({ lots }) => lots.n,
  }),
])
</script>

<style scoped>
.land-zones {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.land-zones > * {
  margin-block: 0;
}
.land-zones > .v-btn {
  justify-self: start;
}
.land-zones__place,
.land-zones__around {
  display: block;
}
.land-zones__around {
  color: var(--cu-table-muted);
  font-size: var(--cu-font-list);
}
/* Ten rows of the table, its heading and the button. */
.land-zones__wait {
  overflow: hidden;
  height: 720px;
}
/* Ten cards, the search box above and the button below. */
@media (max-width: 959.98px) {
  .land-zones__wait {
    height: 1900px;
  }
}
</style>
