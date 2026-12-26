<!--
THESIS: A shortlist of real cars that two people can discuss using the same evidence.
OWN-WORLD: Existing light-first Vuetify controls, blue actions, neutral table rules and real photos.
STORY: Pick up to three adverts, inspect their differences, share the exact selection.
FIRST VIEWPORT: Task title, selected cars and factual table; search leads when the selection is empty.
FORM: A focused extension of the used-car directory, with a responsive comparison table and source links.
-->
<template>
  <VContainer class="car-comparison py-6 py-md-10">
    <header class="mb-6">
      <VBtn
        :to="localePath(CARS_PATH)"
        variant="text"
        class="cu-btn-flush mb-3"
        prepend-icon="mdi-arrow-left"
      >
        {{ t('directory') }}
      </VBtn>
      <h1 class="cu-page-title mb-3">{{ t('title') }}</h1>
      <p class="comparison-prose text-body-1 mb-0">{{ t('intro') }}</p>
      <p class="text-body-2 text-medium-emphasis mt-2 mb-0">
        {{ t('modelsLead') }}
        <NuxtLink :to="localePath('/comparar-autos-usados-uruguay')">{{
          t('modelsLink')
        }}</NuxtLink>
      </p>
    </header>

    <section
      v-if="keys.length"
      class="mb-8"
      :aria-labelledby="'comparison-selection'"
      :aria-busy="status === 'pending'"
    >
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
        <div class="d-flex flex-wrap align-center" style="gap: 4px 16px">
          <h2 id="comparison-selection" class="cu-section-title mb-0">{{ t('selection') }}</h2>
          <span class="text-body-2" aria-live="polite">{{
            t('count', { count: keys.length })
          }}</span>
          <VBtn variant="text" size="small" class="cu-btn-flush" @click="setKeys([])">{{
            t('clearSelection')
          }}</VBtn>
        </div>
        <div v-if="entries.length >= 2" class="d-flex flex-wrap ga-2">
          <VBtn
            v-if="keys.length < CAR_COMPARISON_LIMIT"
            href="#comparison-search"
            variant="outlined"
            size="small"
            prepend-icon="mdi-plus"
            >{{ t('addAnother') }}</VBtn
          >
          <ShareButtons :url="shareUrl" :text="shareTitle" :description="shareDescription" />
        </div>
      </div>
      <VProgressLinear
        v-if="status === 'pending'"
        indeterminate
        color="primary"
        :aria-label="t('selection')"
        class="mb-3"
      />
      <VAlert v-if="comparisonError" type="warning" variant="outlined" class="mb-4">
        {{ t('unavailable') }}
        <VBtn variant="text" @click="refreshComparison()">{{ t('retry') }}</VBtn>
      </VAlert>
      <VAlert v-if="missing.length" type="info" variant="outlined" class="mb-4">
        {{ t('missing', { count: missing.length }) }}
        <VBtn variant="text" @click="setKeys(keys.filter(key => !missing.includes(key)))">{{
          t('removeMissing')
        }}</VBtn>
      </VAlert>
      <div v-if="entries.length === 1" class="comparison-selection">
        <article v-for="entry in entries" :key="entry.car.key" class="comparison-selected">
          <img
            v-if="entry.car.picture"
            :src="entry.car.picture"
            :alt="entry.car.title"
            width="160"
            height="110"
            referrerpolicy="no-referrer"
          />
          <div class="comparison-selected__body">
            <h3 class="text-body-1 font-weight-bold mb-1">
              <NuxtLink :to="localePath(carPath(entry.car.key))">{{ entry.car.title }}</NuxtLink>
            </h3>
            <p class="text-body-2 mb-1">
              {{ carYearText(entry.car) ?? '0 km' }} · {{ formatCarPrice(entry.car) }}
            </p>
            <p v-if="entry.stale" class="text-body-2 mb-1">{{ t('stale') }}</p>
            <VBtn
              variant="text"
              size="small"
              class="cu-btn-flush"
              :aria-label="t('remove', { name: entry.car.title })"
              prepend-icon="mdi-close"
              @click="setKeys(keys.filter(key => key !== entry.car.key))"
              >{{ t('removeShort') }}</VBtn
            >
          </div>
        </article>
      </div>
      <p v-if="keys.length === 1" class="text-body-1 mt-4 mb-0">{{ t('oneMore') }}</p>

      <template v-if="entries.length >= 2">
        <div class="comparison-tools">
          <VSwitch
            v-model="onlyDifferences"
            :label="t('onlyDifferences')"
            color="primary"
            density="compact"
            hide-details
            data-testid="comparison-differences"
          />
          <VSelect
            v-model="sort"
            :items="sortItems"
            :label="t('sort')"
            variant="outlined"
            density="comfortable"
            hide-details
            class="comparison-tools__sort"
          />
        </div>
        <CompareTable
          class="comparison-table"
          photos
          :label="t('table')"
          :corner-label="t('attribute')"
          :columns="columns"
          :rows="shownRows"
          :unknown="t('unknown')"
          :remove-text="t('removeShort')"
          :remove-label="name => t('remove', { name })"
          @remove="key => setKeys(keys.filter(value => value !== key))"
        >
          <template #label-action="{ row }">
            <CarsEconomyUnitSwitch v-if="row.key === 'consumption'" />
          </template>
        </CompareTable>
        <p v-if="!shownRows.length" class="text-body-2 mt-3 mb-0">{{ t('noDifferences') }}</p>
        <p v-if="silent.length" class="text-body-2 text-medium-emphasis mt-3 mb-0">
          {{ t('nobodySays', { list: silent.join(', ') }) }}
        </p>
      </template>
      <section v-if="entries.length >= 2" class="comparison-share mt-5">
        <div>
          <h3 class="text-h6 mb-2">{{ t('shareTitle') }}</h3>
          <p class="text-body-2 mb-0">{{ t('shareHelp') }}</p>
        </div>
        <ShareButtons :url="shareUrl" :text="shareTitle" :description="shareDescription" />
      </section>
    </section>

    <section
      v-if="keys.length < CAR_COMPARISON_LIMIT"
      class="comparison-search cu-gap-below"
      aria-labelledby="comparison-search"
    >
      <h2 id="comparison-search" class="cu-section-title mb-2">
        {{ keys.length ? t('search') : t('empty') }}
      </h2>
      <p v-if="!keys.length" class="comparison-prose text-body-1 mb-4">{{ t('emptyHelp') }}</p>
      <form class="comparison-search__form mt-4" @submit.prevent="submitSearch">
        <VTextField
          v-model="searchDraft"
          :label="t('searchLabel')"
          :placeholder="t('searchPlaceholder')"
          variant="outlined"
          density="comfortable"
          hide-details
          maxlength="100"
          clearable
        />
        <VBtn
          type="submit"
          color="primary"
          height="48"
          :loading="searchStatus === 'pending'"
          prepend-icon="mdi-magnify"
          >{{ t('search') }}</VBtn
        >
      </form>
      <div class="comparison-search__tools">
        <VBtn
          variant="tonal"
          color="primary"
          prepend-icon="mdi-tune-variant"
          aria-haspopup="dialog"
          :aria-expanded="filtersOpen"
          data-testid="comparison-filters"
          @click="filtersOpen = true"
          >{{ t('filters')
          }}<template v-if="searchChips.length"> ({{ searchChips.length }})</template></VBtn
        >
        <VBtn
          v-for="entry in entries"
          :key="entry.car.key"
          variant="outlined"
          prepend-icon="mdi-car-search-outline"
          class="text-none"
          @click="searchWith(normalizeCarsQuery(similarCarFilters(entry.car)))"
          >{{ t('similar', { name: `${entry.car.brand} ${entry.car.model}` }) }}</VBtn
        >
        <VSelect
          :model-value="searchQuery.sort"
          :items="searchSortItems"
          :label="t('searchSort')"
          variant="outlined"
          density="comfortable"
          hide-details
          class="comparison-tools__sort"
          @update:model-value="value => searchWith({ ...searchQuery, sort: value })"
        />
      </div>
      <CarsFilters
        v-model:open="filtersOpen"
        :query="searchQuery"
        :facets="searchData?.facets ?? emptyFacets"
        mobile
        :total="searchData?.total ?? null"
        @apply="searchWith"
      />
      <DirectoryFilterChips
        :chips="searchChips"
        @remove="chip => searchWith(carsQueryWithout(searchQuery, chip.keys))"
        @clear="searchWith(normalizeCarsQuery({ sort: searchQuery.sort }))"
      />
      <VAlert v-if="searchError" type="warning" variant="outlined" class="mt-4">
        {{ t('unavailable') }}
        <VBtn variant="text" @click="refreshSearch()">{{ t('retry') }}</VBtn>
      </VAlert>
      <p v-else-if="searchData && !searchData.items.length" class="text-body-1 mt-4">
        {{ t('noResults') }}
      </p>
      <template v-else-if="searchData?.items.length">
        <h3
          v-if="searchQuery.q || !searchChips.length"
          class="text-subtitle-1 font-weight-bold mt-5 mb-2"
        >
          {{ searchQuery.q ? t('results', { query: searchQuery.q }) : t('recent') }}
        </h3>
        <ul class="comparison-results cu-list-reset">
          <li v-for="car in searchData.items" :key="car.key">
            <img
              v-if="car.picture"
              :src="car.picture"
              alt=""
              width="100"
              height="70"
              loading="lazy"
              referrerpolicy="no-referrer"
            />
            <div class="comparison-result__body">
              <NuxtLink :to="localePath(carPath(car.key))" class="font-weight-bold">{{
                car.title
              }}</NuxtLink>
              <p class="text-body-2 mb-0">
                {{ formatCarPrice(car) }} · {{ car.year }} ·
                {{ car.km === null ? `km: ${t('unknown').toLowerCase()}` : formatCarKm(car.km) }}
              </p>
            </div>
            <VBtn
              :disabled="keys.includes(car.key)"
              :aria-label="t('addNamed', { name: car.title })"
              variant="outlined"
              size="small"
              :prepend-icon="keys.includes(car.key) ? 'mdi-check' : 'mdi-plus'"
              @click="setKeys([...keys, car.key])"
              >{{ keys.includes(car.key) ? t('selected') : t('add') }}</VBtn
            >
          </li>
        </ul>
      </template>
    </section>
    <p v-else class="text-body-2 mb-8">{{ t('full') }}</p>

    <section class="comparison-guide" aria-labelledby="comparison-guide">
      <h2 id="comparison-guide" class="cu-section-title mb-3">{{ t('guideTitle') }}</h2>
      <p class="text-body-1 mb-5">{{ t('guideIntro') }}</p>
      <section v-for="part in ['Same', 'Price', 'Ownership', 'Review']" :key="part" class="mb-5">
        <h3 class="text-h6 mb-2">{{ t(`guide${part}Title`) }}</h3>
        <p class="text-body-1 mb-0">{{ t(`guide${part}`) }}</p>
      </section>
      <h3 class="text-h6 mt-8 mb-3">{{ t('relatedTitle') }}</h3>
      <ul class="pl-5">
        <li v-for="link in related" :key="link.path" class="mb-2">
          <NuxtLink :to="localePath(link.path)">{{ t(link.label) }}</NuxtLink>
        </li>
      </ul>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import {
  CARS_PATH,
  carPath,
  carYearText,
  carsFilterChips,
  carsQueryParams,
  carsQueryWithout,
  formatCarKm,
  formatCarPrice,
  normalizeCarsQuery,
  type CarSort,
  type CarsQuery,
  type CarsResponse,
} from '~/utils/cars'
import {
  CAR_COMPARISON_LIMIT,
  CAR_COMPARISON_PATH,
  carComparisonKeys,
  carComparisonLocation,
  type CarComparisonResponse,
} from '~/utils/carComparison'
import { CAR_COMPARISON_MESSAGES } from '~/utils/carComparisonMessages'
import {
  CAR_COMPARISON_SORTS,
  carComparisonRows,
  similarCarFilters,
  sortCarComparison,
  type CarComparisonSort,
} from '~/utils/carComparisonRows'
import { isEmptyCompareRow, isSameCompareRow } from '~/utils/compareTable'

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()
const { t } = useI18n({ useScope: 'local', messages: CAR_COMPARISON_MESSAGES })
const keys = computed(() => carComparisonKeys(route.query.autos))
const {
  data: comparison,
  error: comparisonError,
  status,
  refresh: refreshComparison,
} = await useAsyncData(
  () => `car-comparison-${keys.value.join(',')}`,
  () =>
    keys.value.length
      ? $fetch<CarComparisonResponse>('/api/cars/compare-listings', {
          query: { autos: keys.value.join(',') },
        })
      : Promise.resolve({ items: [], missing: [] })
)
/** El orden es de esta vista: el enlace que se comparte lleva los autos como se ven. */
const sort = ref<CarComparisonSort>('added')
const sortItems = computed(() =>
  CAR_COMPARISON_SORTS.map(value => ({ title: t(`sortLabels.${value}`), value }))
)
const entries = computed(() =>
  sortCarComparison(
    (comparison.value?.items ?? []).filter(entry => keys.value.includes(entry.car.key)),
    sort.value
  )
)
const missing = computed(() =>
  (comparison.value?.missing ?? []).filter(key => keys.value.includes(key))
)
async function setKeys(value: string[]) {
  await router.push(localePath(carComparisonLocation(value)))
  await nextTick()
  if (import.meta.client)
    document.getElementById('comparison-selection')?.scrollIntoView({ block: 'start' })
}

const searchDraft = ref('')
const searchQuery = ref<CarsQuery>(normalizeCarsQuery({}))
const filtersOpen = ref(false)
const emptyFacets = { brands: [], models: [], departments: [], sources: [], bodies: [] }
const canSearch = computed(() => keys.value.length < CAR_COMPARISON_LIMIT)
const {
  data: searchData,
  error: searchError,
  status: searchStatus,
  refresh: refreshSearch,
} = await useAsyncData<CarsResponse | null>(
  'car-comparison-search',
  () =>
    canSearch.value
      ? $fetch<CarsResponse>('/api/cars', { query: carsQueryParams(searchQuery.value) })
      : Promise.resolve(null),
  { watch: [searchQuery, canSearch] }
)
const searchChips = computed(() =>
  carsFilterChips(searchQuery.value, searchData.value?.facets, unit.value)
)
const searchSortItems = computed<Array<{ title: string; value: CarSort }>>(() => [
  { title: t('sortRecent'), value: 'recent' },
  { title: t('sortLabels.price'), value: 'price_asc' },
  { title: t('sortLabels.year'), value: 'year_desc' },
  { title: t('sortLabels.km'), value: 'km_asc' },
  { title: t('sortLabels.monthly'), value: 'cost_asc' },
])
/** Toda búsqueda pasa por acá: el texto del campo y el de los filtros son el mismo. */
function searchWith(next: CarsQuery) {
  filtersOpen.value = false
  searchDraft.value = next.q
  searchQuery.value = { ...next, page: 1 }
}
function submitSearch() {
  const q = (searchDraft.value || '').trim()
  if (q === searchQuery.value.q) void refreshSearch()
  else searchWith(normalizeCarsQuery({ ...carsQueryParams(searchQuery.value), q }))
}

const { unit } = useCarEconomyUnit()
const onlyDifferences = ref(false)
const rows = computed(() => carComparisonRows(entries.value, t, unit.value))
const shownRows = computed(() =>
  rows.value.filter(
    row => !isEmptyCompareRow(row) && !(onlyDifferences.value && isSameCompareRow(row))
  )
)
/** Lo que ningún aviso informa se nombra una vez, en lugar de ocupar una fila de «Sin dato». */
const silent = computed(() =>
  rows.value.filter(isEmptyCompareRow).map(row => row.label.toLowerCase())
)
const columns = computed(() =>
  entries.value.map(({ car, stale }) => ({
    key: car.key,
    name: car.title,
    // «US$» y su número no se separan al cortar el renglón.
    detail: `${carYearText(car) ?? '0 km'} · ${formatCarPrice(car).replaceAll(' ', '\u00A0')}${stale ? ` · ${t('stale')}` : ''}`,
    image: car.picture,
    to: localePath(carPath(car.key)),
  }))
)
const related = [
  { path: '/que-auto-comprar-uruguay', label: 'advisor' },
  { path: '/mercado-de-autos-usados-uruguay', label: 'market' },
  { path: '/comprar-auto-con-deuda-uruguay', label: 'debts' },
]
const shareTitle = computed(() =>
  entries.value.length >= 2
    ? entries.value
        .map(entry => `${entry.car.brand} ${entry.car.model} ${entry.car.year}`)
        .join(' vs ')
    : t('title')
)
const shareDescription = computed(() => {
  const summaries = entries.value.map(({ car }) => {
    const uncertain =
      car.currencyInferred ||
      car.flags.some(flag => flag === 'financing' || flag === 'price_mismatch')
    const price = uncertain ? t('priceUncertain') : formatCarPrice(car)
    return `${car.brand} ${car.model} ${car.year}: ${price}${car.km === null ? '' : `, ${formatCarKm(car.km)}`}`
  })
  return `${t('shareSnapshot')} ${summaries.join(' · ')}`
})
const canonical = computed(() => `https://cambio-uruguay.com${localePath(CAR_COMPARISON_PATH)}`)
const sharedKeys = computed(() => [
  ...entries.value.map(entry => entry.car.key),
  ...keys.value.filter(key => !entries.value.some(entry => entry.car.key === key)),
])
const shareUrl = computed(
  () =>
    `https://cambio-uruguay.com${router.resolve(localePath(carComparisonLocation(sharedKeys.value))).href}`
)
useSeoMeta({
  title: () => `${shareTitle.value} | Cambio Uruguay`,
  description: () => t('description'),
  ogTitle: () => shareTitle.value,
  ogDescription: () => t('description'),
  ogUrl: () => shareUrl.value,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  // Siempre noindex: el hub indexable de "comparar autos usados" es /comparar-autos-usados-uruguay
  // (modelos). Este compara avisos que elige el lector, como los comparadores de movilidad.
  robots: 'noindex, follow',
})
useHead(() => ({ link: [{ rel: 'canonical', href: canonical.value }] }))
defineOgImageComponent('Cambio', {
  title: () => shareTitle.value,
  subtitle: () => t('description'),
  tag: 'AUTOS',
})
</script>

<style scoped>
.comparison-prose,
.comparison-guide {
  max-width: 74ch;
}
#comparison-selection,
#comparison-search {
  scroll-margin-top: 120px;
}
.comparison-selection {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 24px;
}
.comparison-selected {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  min-width: 0;
}
.comparison-selected img {
  width: 96px;
  height: 72px;
  object-fit: cover;
  border-radius: 8px;
}
.comparison-selected__body {
  min-width: 0;
  overflow-wrap: anywhere;
}
.comparison-selected__body p {
  margin-top: 0;
}
.comparison-tools,
.comparison-search__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-top: 16px;
}
.comparison-search__tools {
  margin-bottom: 16px;
}
.comparison-tools {
  justify-content: space-between;
}
.comparison-tools__sort {
  flex: 0 1 260px;
  min-width: 200px;
}
.comparison-table {
  margin-top: 16px;
  background: rgb(var(--v-theme-surface));
}
.comparison-share {
  display: flex;
  gap: 24px;
  align-items: center;
  justify-content: space-between;
  padding: 20px;
  background: rgba(var(--v-theme-primary), 0.06);
  border-radius: 12px;
}
.comparison-share p {
  max-width: 64ch;
  margin-top: 0;
}
.comparison-search__form {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 760px;
}
.comparison-results {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 24px;
}
.comparison-results li {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 16px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.comparison-results img {
  width: 80px;
  height: 64px;
  object-fit: cover;
  border-radius: 8px;
}
.comparison-result__body {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.comparison-result__body p {
  margin-top: 4px;
}
.comparison-guide p {
  margin-top: 0;
}
@media (max-width: 959px) {
  .comparison-results {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 599px) {
  .comparison-share,
  .comparison-search__form {
    flex-direction: column;
    align-items: stretch;
  }
  .comparison-tools__sort {
    flex: 1 1 100%;
  }
  .comparison-search__tools > .v-btn {
    max-width: 100%;
    min-height: 44px;
  }
  .comparison-results img {
    width: 60px;
    height: 56px;
  }
  .comparison-results li {
    gap: 8px;
  }
}
</style>
