<template>
  <VContainer class="agencies-page">
    <VBreadcrumbs
      :items="[
        { title: t('home'), to: localePath('/') },
        { title: globalT('nav.directorios'), to: localePath(DIRECTORIOS_HUB.path) },
        { title: globalT('nav.realEstateAgencies'), disabled: true },
      ]"
      class="px-0 pb-2"
    />
    <header>
      <h1>{{ t('title') }}</h1>
      <p>{{ t('intro') }}</p>
      <NuxtLink
        :to="localePath('/barrios-alquileres-uruguay')"
        class="agencies-planner-link mr-4"
        >{{ globalT('nav.rentalZones') }}</NuxtLink
      >
      <NuxtLink :to="localePath('/alquiler-ideal-uruguay')" class="agencies-planner-link">{{
        globalT('nav.rentalFit')
      }}</NuxtLink>
    </header>
    <form class="agencies-search" role="search" @submit.prevent="apply">
      <VTextField
        v-model="draft.q"
        :label="t('search')"
        type="search"
        maxlength="100"
        class="agencies-search__query"
        hide-details
      />
      <VSelect
        v-model="draft.department"
        :items="departmentItems"
        :label="t('department')"
        hide-details
      />
      <VSelect
        v-model="draft.operation"
        :items="operationItems"
        :label="t('operation')"
        hide-details
      />
      <VBtn type="submit" color="primary" :loading="pending" min-height="44">{{ t('apply') }}</VBtn>
    </form>
    <div v-if="filtered" class="agencies-active">
      <span
        >{{ t('selected') }}:
        {{
          [query.q, query.department, query.operation !== 'all' ? t(query.operation) : '']
            .filter(Boolean)
            .join(' · ')
        }}</span
      ><VBtn variant="text" min-height="44" @click="clear">{{ t('clear') }}</VBtn>
    </div>
    <section id="agencies-results" aria-live="polite" :aria-busy="pending">
      <!-- Sin resultados todavía, el esqueleto; con resultados, se atenúan (ResultsLoading). -->
      <LoadingState
        v-if="pending && !data?.items.length"
        variant="skeleton"
        type="list-item-avatar-two-line@6"
        :label="t('loading')"
      />
      <div v-else-if="error">
        <h2>{{ t('unavailable') }}</h2>
        <VBtn variant="outlined" min-height="44" @click="refresh()">{{ t('retry') }}</VBtn>
      </div>
      <template v-else-if="data?.items.length">
        <p class="agencies-count">{{ data.total.toLocaleString(locale) }} {{ t('agencies') }}</p>
        <DirectoryResultsLoading :busy="pending" :label="t('loading')">
          <div ref="resultsList">
            <FeedEdge :feed="feed" edge="top" />
            <template v-for="(item, index) in feed.items" :key="item.agency.key">
              <FeedAd :index="index" :feed="feed" />
              <AgenciesAgencyCard :item="item" />
            </template>
            <FeedEdge :feed="feed" edge="bottom" />
          </div>
        </DirectoryResultsLoading>
      </template>
      <div v-else class="agencies-empty">
        <h2>{{ t('empty') }}</h2>
        <p>{{ t('emptyHint') }}</p>
        <NuxtLink :to="localePath('/alquileres-uruguay')">{{ t('exploreRent') }}</NuxtLink>
      </div>
    </section>
    <FeedControls v-if="data" :feed="feed">
      <template #pagination>
        <nav v-if="data.pages > 1" class="agencies-pagination" :aria-label="t('page')">
          <VBtn :disabled="data.page <= 1" :to="pageLink(data.page - 1)" variant="outlined">{{
            t('previous')
          }}</VBtn
          ><span>{{ data.page }} / {{ data.pages }}</span
          ><VBtn
            :disabled="data.page >= data.pages"
            :to="pageLink(data.page + 1)"
            variant="outlined"
            >{{ t('next') }}</VBtn
          >
        </nav>
      </template>
    </FeedControls>
    <!-- El directorio de inmobiliarias dice quién publica; la mesa de contactos, cómo llamarlas. -->
    <LeadsCta
      v-if="locale === 'es'"
      vertical="viviendas"
      :filters="{
        department: query.department,
        operation: query.operation === 'rent' || query.operation === 'sale' ? query.operation : '',
      }"
      :context="query.department ? `en ${query.department}` : ''"
      placement="inmobiliarias"
      class="my-6"
    />
    <section class="agencies-about">
      <h2>{{ t('coverage') }}</h2>
      <p>{{ t('coverageHint') }}</p>
      <p>{{ t('freshness') }}</p>
    </section>
  </VContainer>
</template>
<script setup lang="ts">
import { normalizeAgencyQuery, agencyPath, type AgenciesResponse } from '../../utils/agencies'
import { agencyMessage } from '../../utils/agencyMessages'
import { DIRECTORIOS_HUB, directoriosHubListItem } from '../../utils/directorios'
const { locale, t: globalT } = useI18n(),
  localePath = useLocalePath(),
  route = useRoute()
const t = (key: Parameters<typeof agencyMessage>[1]) => agencyMessage(locale.value, key)
const query = computed(() => normalizeAgencyQuery(route.query))
const draft = reactive({
  q: query.value.q,
  department: query.value.department,
  operation: query.value.operation,
})
watch(query, value =>
  Object.assign(draft, { q: value.q, department: value.department, operation: value.operation })
)
const { data, error, pending, refresh } = await useAsyncData(
  'agency-directory',
  () => $fetch<AgenciesResponse>('/api/agencies', { query: query.value }),
  { watch: [query] }
)
// The same options and values the native selects had ('' = every department, 'all' operations).
const departmentItems = computed(() => [
  { title: t('allDepartments'), value: '' },
  ...(data.value?.departments || []).map(department => ({ title: department, value: department })),
])
const operationItems = computed(() =>
  (['all', 'rent', 'sale'] as const).map(value => ({ title: t(value), value }))
)
if (import.meta.server && error.value) {
  const event = useRequestEvent()
  if (event) {
    setResponseStatus(event, 503)
    useResponseHeader('cache-control').value = 'no-store'
  }
}
const filtered = computed(
  () =>
    !!(
      query.value.q ||
      query.value.department ||
      query.value.operation !== 'all' ||
      query.value.page > 1
    )
)
const params = (page = 1) => ({
  ...(query.value.q ? { q: query.value.q } : {}),
  ...(query.value.department ? { department: query.value.department } : {}),
  ...(query.value.operation !== 'all' ? { operation: query.value.operation } : {}),
  ...(page > 1 ? { page: String(page) } : {}),
})
const pageLink = (page: number) =>
  localePath({ path: '/inmobiliarias-uruguay', query: params(page) })
// "Cargar más al bajar" (composables/useInfiniteFeed.ts): la lista recorre `feed.items`.
const resultsList = ref<HTMLElement | null>(null)
const feed = useInfiniteFeed<AgenciesResponse['items'][number]>({
  id: 'inmobiliarias',
  itemKey: item => item.agency.key,
  list: resultsList,
  items: () => data.value?.items ?? [],
  page: () => query.value.page,
  pageCount: () => data.value?.pages ?? 1,
  perPage: () => data.value?.perPage ?? 24,
  resetKey: () => JSON.stringify(params()),
  fetchPage: (page, signal) =>
    $fetch<AgenciesResponse>('/api/agencies', {
      query: { ...query.value, page },
      signal,
    }).then(response => response.items),
  enabled: () => !error.value,
  goToPage: page => void navigateTo(pageLink(page)),
  anchorId: 'agencies-results',
})
async function apply() {
  await navigateTo(
    localePath({
      path: '/inmobiliarias-uruguay',
      query: {
        ...(draft.q ? { q: draft.q } : {}),
        ...(draft.department ? { department: draft.department } : {}),
        ...(draft.operation !== 'all' ? { operation: draft.operation } : {}),
      },
    })
  )
}
async function clear() {
  Object.assign(draft, { q: '', department: '', operation: 'all' })
  await navigateTo(localePath('/inmobiliarias-uruguay'))
}
useSeoMeta({
  title: () => t('title'),
  description: () => t('description'),
  ogTitle: () => t('title'),
  ogDescription: () => t('description'),
  robots: () =>
    !error.value && data.value?.items.length && !filtered.value ? 'index,follow' : 'noindex,follow',
})
const canonical = computed(
  () => `https://cambio-uruguay.com${localePath('/inmobiliarias-uruguay')}`
)
useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: t('title'),
            url: canonical.value,
            description: t('description'),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: t('home'),
                item: `https://cambio-uruguay.com${localePath('/')}`,
              },
              directoriosHubListItem(
                2,
                globalT('nav.directorios'),
                `https://cambio-uruguay.com${localePath(DIRECTORIOS_HUB.path)}`
              ),
              { '@type': 'ListItem', position: 3, name: t('title'), item: canonical.value },
            ],
          },
          {
            '@type': 'ItemList',
            itemListElement: (data.value?.items || []).map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.agency.name,
              url: `https://cambio-uruguay.com${localePath(agencyPath(item.agency.key))}`,
            })),
          },
        ],
      }).replace(/</g, '\\u003c'),
    },
  ],
}))
defineOgImageComponent('Cambio', { title: t('title'), description: t('description') })
</script>
<style scoped>
.agencies-page {
  max-width: 1080px;
  padding: 16px;
  overflow-wrap: anywhere;
}
.agencies-page h1 {
  font-size: clamp(1.55rem, 3vw, 2.15rem);
  line-height: 1.2;
  margin: 0 0 12px;
}
.agencies-page h2 {
  font-size: 1.2rem;
  margin: 0 0 10px;
}
.agencies-page p {
  max-width: 72ch;
  margin: 8px 0;
}
.agencies-search {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr auto;
  align-items: end;
  gap: 12px;
  margin: 24px 0 12px;
}
.agencies-active {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 0.9rem;
}
.agencies-empty {
  padding: 24px 0;
}
.agencies-empty a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
}
.agencies-planner-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}
.agencies-count {
  font-weight: 600;
  padding-top: 12px;
}
.agencies-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 24px;
}
.agencies-about {
  margin-top: 36px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.2);
  padding-top: 20px;
}
@media (max-width: 700px) {
  .agencies-search {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
    gap: 12px;
  }
  .agencies-search__query {
    grid-column: 1/-1;
  }
  .agencies-search > .v-btn {
    grid-column: 1/-1;
  }
  .agencies-page {
    padding: 4px;
  }
}
</style>
