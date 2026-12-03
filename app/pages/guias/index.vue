<template>
  <div class="guides-page">
    <VContainer>
      <!-- Head: the title, how many there are, and the search as the first action. -->
      <header class="cu-page-head gi-head text-center pt-0">
        <h1 class="gi-title">{{ t('guias.h1') }}</h1>
        <p class="gi-lead">
          {{ t('guias.lead', { n: rows.length }) }}
          <span class="gi-lead-more">{{ t('guias.leadMore') }}</span>
        </p>
        <VTextField
          :model-value="q"
          :label="t('guias.searchLabel')"
          :placeholder="t('guias.searchPlaceholder')"
          prepend-inner-icon="mdi-magnify"
          clearable
          hide-details
          class="gi-search"
          :maxlength="GUIDE_SEARCH_MAX"
          data-testid="guides-search"
          @update:model-value="onSearch"
        />
      </header>

      <!-- Themes: chips from 600px, one select on a phone (17 chips would take half a screen). -->
      <VChipGroup
        :model-value="tema"
        mandatory
        column
        class="gi-themes d-none d-sm-flex"
        :aria-label="t('guias.themeLabel')"
        data-testid="guides-themes"
        @update:model-value="onTheme"
      >
        <VChip value="" :variant="tema ? 'tonal' : 'flat'" :color="tema ? undefined : 'primary'">
          {{ t('guias.allThemes') }}<span class="gi-chip-n">{{ rows.length }}</span>
        </VChip>
        <VChip
          v-for="theme in themes"
          :key="theme.slug"
          :value="theme.slug"
          :variant="tema === theme.slug ? 'flat' : 'tonal'"
          :color="tema === theme.slug ? 'primary' : undefined"
        >
          {{ theme.label }}<span class="gi-chip-n">{{ theme.count }}</span>
        </VChip>
      </VChipGroup>
      <VSelect
        :model-value="tema"
        :items="themeItems"
        :label="t('guias.themeLabel')"
        hide-details
        class="gi-theme-select d-sm-none"
        data-testid="guides-theme-select"
        @update:model-value="onTheme"
      />

      <!-- A guide published this week has no visits yet: by reads alone it would sit last. -->
      <section v-if="showNewest" class="gi-new" aria-labelledby="guias-nuevas">
        <h2 id="guias-nuevas" class="text-h6 font-weight-bold gi-h2">
          {{ t('guias.newTitle') }}
        </h2>
        <ul class="gi-new-list" data-testid="guides-new">
          <li v-for="row in newest" :key="row.slug">
            <NuxtLink :to="localePath(`/guias/${row.slug}`)" :prefetch="false" class="gi-new-item">
              <span class="gi-new-date">{{ longDate(row.updatedAt) }}</span>
              <span class="gi-new-title">{{ row.title }}</span>
              <span v-if="row.themeLabel" class="gi-new-theme">{{ row.themeLabel }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <section aria-labelledby="guias-lista" data-testid="guides-list">
        <template v-if="visible.length">
          <div class="gi-list-head">
            <div class="gi-list-title">
              <h2 id="guias-lista" class="text-h6 font-weight-bold gi-h2">{{ heading }}</h2>
              <NuxtLink
                v-if="activeTheme && !query"
                :to="localePath(`/temas/${activeTheme.slug}`)"
                class="gi-topic-link"
              >
                {{ t('guias.themePage') }}
                <VIcon size="16" aria-hidden="true">mdi-arrow-right</VIcon>
              </NuxtLink>
            </div>
            <VBtnToggle
              v-if="hasReadOrder"
              :model-value="orden"
              mandatory
              variant="outlined"
              color="primary"
              density="comfortable"
              class="cu-btn-grid gi-sort"
              role="group"
              :aria-label="t('guias.sortLabel')"
              data-testid="guides-sort"
              @update:model-value="onSort"
            >
              <VBtn value="leidas" :aria-pressed="orden === 'leidas'">
                {{ t('guias.sortRead') }}
              </VBtn>
              <VBtn value="recientes" :aria-pressed="orden === 'recientes'">
                {{ t('guias.sortRecent') }}
              </VBtn>
            </VBtnToggle>
          </div>
          <!-- A ranking says where it comes from, right next to it. -->
          <p v-if="orden === 'leidas'" class="gi-note">
            {{ t('guias.readNote', { date: readDate }) }}
            <NuxtLink :to="localePath('/paginas-mas-visitadas')">{{
              t('guias.readNoteLink')
            }}</NuxtLink>
          </p>
          <p v-else-if="!hasReadOrder" class="gi-note">{{ t('guias.recentNote') }}</p>

          <template v-for="group in groups" :key="group.month || 'all'">
            <h3 v-if="group.month" class="gi-month">
              {{ monthLabel(group.month) }}
              <span>{{ countText(group.rows.length) }}</span>
            </h3>
            <ul class="gi-list">
              <li v-for="row in group.rows" :key="row.slug">
                <NuxtLink
                  :to="localePath(`/guias/${row.slug}`)"
                  :prefetch="false"
                  class="gi-row"
                  data-testid="guide-card"
                >
                  <span class="gi-row-main">
                    <span class="gi-row-title">{{ row.title }}</span>
                    <span class="gi-row-desc">{{ row.description }}</span>
                  </span>
                  <span class="gi-row-meta">
                    <template v-if="!tema && row.themeLabel">
                      <span class="gi-row-theme">{{ row.themeLabel }}</span>
                      <span class="gi-row-sep" aria-hidden="true">·</span>
                    </template>
                    <span class="gi-row-date">{{ shortDate(row.updatedAt) }}</span>
                  </span>
                  <VIcon size="18" class="gi-row-arrow" aria-hidden="true">mdi-arrow-right</VIcon>
                </NuxtLink>
              </li>
            </ul>
          </template>
        </template>

        <!-- Nothing matched: say what happened and where the answer may be. -->
        <div v-else class="gi-empty" role="status" data-testid="guides-empty">
          <h2 id="guias-lista" class="text-h6 font-weight-bold">
            {{ t('guias.emptyTitle', { q: query }) }}
          </h2>
          <p>{{ t('guias.emptyText') }}</p>
          <div class="gi-empty-actions">
            <VBtn
              :to="localePath(assistantLink(query))"
              color="primary"
              variant="flat"
              prepend-icon="mdi-creation"
            >
              {{ t('guias.askAi') }}
            </VBtn>
            <VBtn
              :to="localePath({ path: '/buscar', query: { q: query } })"
              variant="text"
              color="link"
              prepend-icon="mdi-magnify"
            >
              {{ t('guias.searchSite') }}
            </VBtn>
            <VBtn variant="text" color="link" @click="clearSearch">
              {{ t('guias.clearSearch') }}
            </VBtn>
          </div>
        </div>
      </section>

      <!-- CTA back to comparator -->
      <VCard class="cta-guides my-8 pa-6 text-center" variant="flat">
        <h2 class="text-h6 font-weight-bold mb-2 text-white">{{ t('guias.ctaTitle') }}</h2>
        <p class="text-body-2 text-grey-lighten-1 mb-4">{{ t('guias.ctaText') }}</p>
        <VBtn :to="localePath('/')" color="primary" variant="elevated">
          <VIcon start>mdi-chart-line</VIcon>
          {{ t('guias.ctaButton') }}
        </VBtn>
      </VCard>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { assistantLink } from '~/utils/assistantPrompt'
import {
  EMPTY_GUIDE_INDEX,
  GUIDE_NEWEST,
  GUIDE_SEARCH_MAX,
  filterGuideRows,
  groupGuideRowsByMonth,
  guideIndexQuery,
  parseGuideIndexQuery,
  sortGuideRows,
  type GuideIndexData,
  type GuideIndexRow,
  type GuideSort,
} from '~/utils/guideIndex'

// The index of the guides. Since 2026-12-03 it opens with what people read, not with what was
// written first: measured on the published page, 17 of the 20 most-read guides sat after
// position 100 of 166 and the most-read one was 61 phone screens down. Search, a theme filter
// built from the site's 16 topic hubs, and two orders (most read, most recent).
//
// The rows come from `/api/guides-index`, NOT from the catalogue: importing `utils/guides.ts`
// here shipped 1.6 MB of guide bodies to the browser to draw a list of titles.

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()

const { data } = await useFetch<GuideIndexData>('/api/guides-index', {
  default: () => EMPTY_GUIDE_INDEX,
})

const rows = computed(() => data.value.rows)
const themes = computed(() => data.value.themes)
const order = computed(() => data.value.order)
const hasReadOrder = computed(() => order.value.length > 0)

// --- State: search, theme, order. Read from the URL once, written back so a filter is a link. ---
const initial = parseGuideIndexQuery(
  route.query,
  themes.value.map(theme => theme.slug),
  hasReadOrder.value
)
const q = ref(initial.q)
const tema = ref(initial.tema)
const orden = ref<GuideSort>(initial.orden)
const query = computed(() => q.value.trim())

const onSearch = (value: string | null) => {
  q.value = (value ?? '').slice(0, GUIDE_SEARCH_MAX)
}
const onTheme = (value: unknown) => {
  tema.value = typeof value === 'string' ? value : ''
}
const onSort = (value: unknown) => {
  if (value === 'leidas' || value === 'recientes') orden.value = value
}
const clearSearch = () => {
  q.value = ''
}

let urlTimer: ReturnType<typeof setTimeout> | undefined
const writeUrl = () => {
  router.replace({
    query: guideIndexQuery(
      { q: q.value, tema: tema.value, orden: orden.value },
      hasReadOrder.value
    ),
  })
}
// Typing rewrites the URL once the reader pauses; a chip or the order, at once.
watch(q, () => {
  clearTimeout(urlTimer)
  urlTimer = setTimeout(writeUrl, 300)
})
watch([tema, orden], () => {
  clearTimeout(urlTimer)
  writeUrl()
})
onBeforeUnmount(() => clearTimeout(urlTimer))

// --- What the list shows. ---
const visible = computed(() =>
  sortGuideRows(
    filterGuideRows(rows.value, { q: q.value, tema: tema.value }),
    orden.value,
    order.value
  )
)
const groups = computed<{ month: string; rows: GuideIndexRow[] }[]>(() =>
  orden.value === 'recientes'
    ? groupGuideRowsByMonth(visible.value)
    : [{ month: '', rows: visible.value }]
)
const newest = computed(() => sortGuideRows(rows.value, 'recientes', []).slice(0, GUIDE_NEWEST))
// Only on the plain index: under "most recent" the list already opens with them, and a filter or
// a search is about what the reader asked for.
const showNewest = computed(
  () => hasReadOrder.value && orden.value === 'leidas' && !tema.value && !query.value
)
const activeTheme = computed(() => themes.value.find(theme => theme.slug === tema.value))
const themeItems = computed(() => [
  { title: t('guias.allThemesCount', { n: rows.value.length }), value: '' },
  ...themes.value.map(theme => ({ title: `${theme.label} (${theme.count})`, value: theme.slug })),
])

const countText = (n: number) => (n === 1 ? t('guias.countOne') : t('guias.countMany', { n }))
const heading = computed(() => {
  const count = countText(visible.value.length)
  if (query.value) return t('guias.countSearch', { count, q: query.value })
  if (activeTheme.value) return t('guias.countTheme', { count, theme: activeTheme.value.label })
  return count
})

// --- Dates. A guide's date is a calendar day; the read order's is an instant. ---
const formatDate = (value: string, options: Intl.DateTimeFormatOptions): string =>
  new Date(value).toLocaleDateString(dateLocale(locale.value), {
    timeZone: siteTimeZone(value),
    ...options,
  })
const shortDate = (iso: string) =>
  // The long month, not the short one: abbreviations differ between the server's ICU and each
  // browser's ("dic" / "dic."), and the row would change under the reader on hydration.
  formatDate(iso, { year: 'numeric', month: 'long', day: 'numeric' })
const longDate = (iso: string) => formatDate(iso, { month: 'long', day: 'numeric' })
const monthLabel = (month: string) => {
  const label = formatDate(`${month}-01`, { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
const readDate = computed(() =>
  data.value.asOf ? formatDate(data.value.asOf, { month: 'long', day: 'numeric' }) : ''
)

const canonicalUrl = 'https://cambio-uruguay.com/guias'
const filtered = computed(
  () => Boolean(query.value || tema.value) || (hasReadOrder.value && orden.value === 'recientes')
)

// Branded OG image for the guides hub.
defineOgImageComponent('Cambio', {
  title: () =>
    ({
      es: 'Guías sobre el dólar en Uruguay',
      en: 'Guides about the dollar in Uruguay',
      pt: 'Guias sobre o dólar no Uruguai',
    })[locale.value as 'es' | 'en' | 'pt'],
  subtitle: () =>
    ({
      es: 'Cómo comprar, comparar y cambiar divisas',
      en: 'How to buy, compare and exchange currencies',
      pt: 'Como comprar, comparar e trocar divisas',
    })[locale.value as 'es' | 'en' | 'pt'],
  tag: 'GUÍAS',
  locale: locale.value as 'es' | 'en' | 'pt',
})

// SEO meta.
useSeoMeta({
  title: () => t('guias.metaTitle'),
  description: () => t('guias.metaDescription'),
  ogTitle: () => t('guias.metaTitle'),
  ogDescription: () => t('guias.metaDescription'),
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: () => t('guias.metaTitle'),
  twitterDescription: () => t('guias.metaDescription'),
  // A filter, a search or the other order is a thin copy of this page: only the plain URL is indexed.
  robots: () => (filtered.value ? 'noindex, follow' : 'index, follow'),
})

// ItemList JSON-LD of the guides for rich results, in the order the plain index shows them.
const listed = sortGuideRows(rows.value, hasReadOrder.value ? 'leidas' : 'recientes', order.value)
useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Cambio Uruguay',
            item: 'https://cambio-uruguay.com',
          },
          { '@type': 'ListItem', position: 2, name: 'Guías', item: canonicalUrl },
        ],
      }),
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Guías de Cambio Uruguay',
        itemListElement: listed.map((row, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `https://cambio-uruguay.com/guias/${row.slug}`,
          name: row.title,
        })),
      }),
    },
  ],
})
</script>

<style scoped>
.guides-page {
  --gi-muted: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  --gi-line: rgba(var(--v-border-color), var(--v-border-opacity));
  --gi-tint: rgba(var(--v-theme-on-surface), 0.04);
}

/* Head. The title is the Display role of DESIGN.md: two lines on a phone, not four. */
.gi-head {
  padding-bottom: 24px;
}

.gi-title {
  margin: 0 0 12px;
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.gi-lead {
  margin: 0 auto 24px;
  max-width: 60ch;
  font-size: 1.075rem;
  line-height: 1.65;
  color: var(--gi-muted);
  text-wrap: pretty;
}

.gi-search {
  max-width: 640px;
  margin: 0 auto;
  text-align: left;
}

/* Themes. */
.gi-themes {
  margin: 0 0 40px;
}

.gi-themes :deep(.v-slide-group__content) {
  justify-content: center;
}

/* The chosen theme is a filled chip with white text. Vuetify lays a state overlay in the text's
   colour over a chip that is selected, hovered and focused at once (the moment after a click),
   which washed the fill to a pale blue the white label could not be read on. */
.gi-themes :deep(.v-chip--variant-flat .v-chip__overlay) {
  opacity: 0;
}

.gi-chip-n {
  margin-inline-start: 8px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  opacity: 0.72;
}

.gi-theme-select {
  margin: 0 0 24px;
}

/* New and updated. */
.gi-new {
  margin: 0 0 40px;
}

.gi-h2 {
  margin: 0 0 12px;
}

.gi-new-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.gi-new-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--gi-line);
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.02);
  color: inherit;
  text-decoration: none;
  transition:
    background-color 0.15s ease-out,
    border-color 0.15s ease-out;
}

.gi-new-item:hover {
  background: var(--gi-tint);
  border-color: rgba(var(--v-theme-on-surface), 0.28);
}

.gi-new-date,
.gi-new-theme {
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--gi-muted);
}

.gi-new-date {
  font-variant-numeric: tabular-nums;
}

.gi-new-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  text-wrap: balance;
}

.gi-new-theme {
  margin-top: auto;
}

/* List head: how many there are and in what order. */
.gi-list-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin: 0 0 8px;
}

.gi-list-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  min-width: 0;
}

.gi-list-title .gi-h2 {
  margin: 0;
}

/* The order uses the site's button grid (`cu-btn-grid`): two cells, 44px tall. */
.gi-sort {
  flex: 0 0 336px;
}

.gi-topic-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  color: rgb(var(--v-theme-link));
  text-decoration: none;
  white-space: nowrap;
}

.gi-note {
  margin: 0 0 12px;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--gi-muted);
}

.gi-note a {
  color: rgb(var(--v-theme-link));
  text-decoration: var(--cu-link-line);
}

/* The list. A row is one whole link: it tints and its arrow steps forward; no underline. */
.gi-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--gi-line);
}

.gi-list > li {
  border-bottom: 1px solid var(--gi-line);
}

.gi-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 176px 20px;
  align-items: center;
  column-gap: 24px;
  margin-inline: -12px;
  padding: 12px;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  transition: background-color 0.15s ease-out;
}

.gi-row:hover {
  background: var(--gi-tint);
}

.gi-row-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.gi-row-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

.gi-row-desc {
  overflow: hidden;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--gi-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.gi-row-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 0.8rem;
  line-height: 1.4;
}

.gi-row-theme {
  font-weight: 600;
}

.gi-row-date {
  color: var(--gi-muted);
  font-variant-numeric: tabular-nums;
}

.gi-row-sep {
  display: none;
}

.gi-row-arrow {
  color: var(--gi-muted);
  transition:
    transform 0.15s ease-out,
    color 0.15s ease-out;
}

.gi-row:hover .gi-row-arrow {
  color: rgb(var(--v-theme-link));
  transform: translateX(4px);
}

/* By date: one heading per month. */
.gi-month {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 24px 0 8px;
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.4;
}

.gi-month span {
  font-size: 0.8rem;
  font-weight: 400;
  color: var(--gi-muted);
  font-variant-numeric: tabular-nums;
}

.gi-month:first-of-type {
  margin-top: 16px;
}

/* No results. */
.gi-empty {
  padding: 40px 24px;
  border: 1px solid var(--gi-line);
  border-radius: 12px;
  text-align: center;
}

.gi-empty h2 {
  margin: 0 0 8px;
  text-wrap: balance;
}

.gi-empty p {
  margin: 0 auto 16px;
  max-width: 52ch;
  line-height: 1.5;
  color: var(--gi-muted);
}

.gi-empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px 12px;
}

/* Readable CTA on dark theme (avoid Vuetify outlined color tinting the text) */
.cta-guides {
  background: rgba(33, 150, 243, 0.1);
  border: 1px solid rgba(33, 150, 243, 0.28);
}

/* Phone: one column, the date under the description, the newest as one bordered list. */
@media (max-width: 599.98px) {
  .gi-head {
    padding-bottom: 16px;
  }

  .gi-lead {
    margin-bottom: 16px;
    font-size: 1rem;
    line-height: 1.5;
  }

  .gi-lead-more {
    display: none;
  }

  .gi-new {
    margin-bottom: 24px;
  }

  .gi-new-list {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    overflow: hidden;
    border: 1px solid var(--gi-line);
    border-radius: 12px;
  }

  .gi-new-list > li + li {
    border-top: 1px solid var(--gi-line);
  }

  .gi-new-item {
    gap: 4px;
    padding: 12px 16px;
    border: 0;
    border-radius: 0;
    background: none;
  }

  .gi-new-theme {
    display: none;
  }

  .gi-list-head {
    flex-direction: column;
    align-items: stretch;
  }

  .gi-sort {
    flex: 0 0 auto;
    --cu-btn-grid-min: 8rem;
  }

  .gi-row {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 4px;
    margin-inline: -8px;
    padding: 12px 8px;
  }

  .gi-row-desc {
    display: -webkit-box;
    white-space: normal;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .gi-row-meta {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 0 8px;
  }

  .gi-row-theme {
    font-weight: 400;
    color: var(--gi-muted);
  }

  .gi-row-sep {
    display: inline;
    color: var(--gi-muted);
  }

  .gi-row-arrow {
    display: none;
  }
}
</style>
