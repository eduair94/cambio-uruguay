<template>
  <section class="spd" :aria-labelledby="headingId" data-testid="site-pages">
    <!-- Controls: what to look for, which pages, in what order. Every choice lives in the URL. -->
    <div class="spd-controls">
      <VTextField
        :model-value="state.q"
        label="Buscar entre estas páginas"
        placeholder="Ej.: alquiler, IRPF, patente"
        prepend-inner-icon="mdi-magnify"
        clearable
        hide-details
        density="comfortable"
        class="spd-search"
        :maxlength="SITE_PAGES_SEARCH_MAX"
        data-testid="site-pages-search"
        @update:model-value="onSearch"
      />
      <VSelect
        v-if="!sectionId"
        :model-value="state.tema"
        :items="topicItems"
        label="Tema"
        hide-details
        density="comfortable"
        class="spd-topic-select"
        data-testid="site-pages-topic"
        @update:model-value="onTopic"
      />
      <template v-if="hasOrder">
        <VBtnToggle
          :model-value="state.nivel"
          mandatory
          variant="outlined"
          color="primary"
          density="comfortable"
          class="cu-btn-grid spd-toggle"
          role="group"
          aria-label="Qué páginas mostrar"
          data-testid="site-pages-level"
          @update:model-value="onLevel"
        >
          <VBtn value="todas" :aria-pressed="state.nivel === 'todas'">Todas</VBtn>
          <VBtn value="top" :aria-pressed="state.nivel === 'top'">Las más visitadas</VBtn>
          <VBtn v-if="hasRising" value="alza" :aria-pressed="state.nivel === 'alza'">
            En alza
          </VBtn>
        </VBtnToggle>
        <VBtnToggle
          :model-value="state.orden"
          mandatory
          variant="outlined"
          color="primary"
          density="comfortable"
          class="cu-btn-grid spd-toggle"
          role="group"
          aria-label="Orden"
          data-testid="site-pages-sort"
          @update:model-value="onSort"
        >
          <VBtn value="visitas" :aria-pressed="state.orden === 'visitas'">Más visitadas</VBtn>
          <VBtn value="az" :aria-pressed="state.orden === 'az'">A–Z</VBtn>
        </VBtnToggle>
      </template>
    </div>

    <!-- A ranking says where it comes from, right next to it. -->
    <p class="spd-note">
      <template v-if="hasOrder">
        Ordenadas por visitas desde Uruguay en los últimos 28 días (medido el {{ readDate }}). Las
        barras dicen en qué tramo del sitio está cada una.
        <NuxtLink :to="localePath('/paginas-mas-visitadas')" class="cu-link">
          Ver el ranking completo
        </NuxtLink>
      </template>
      <template v-else>
        Todavía no hay datos de visitas para ordenarlas: las mostramos de la A a la Z.
      </template>
    </p>

    <template v-if="visible.length">
      <component :is="countTag" :id="headingId" class="spd-count" data-clarity-mask>{{
        heading
      }}</component>

      <!-- The podium: the three most visited of what the filters leave. -->
      <ul v-if="podium.length" class="spd-podium cu-list-reset" @click="onLinkClick">
        <li v-for="(view, i) in podium" :key="view.to">
          <a
            :href="localePath(view.to)"
            class="cu-surface sp-card spd-card--podium"
            data-testid="site-pages-podium-card"
          >
            <span class="spd-card-top">
              <span class="spd-place" aria-hidden="true">{{ i + 1 }}</span>
              <span class="sp-icon sp-icon--lg" aria-hidden="true">
                <i class="mdi" :class="view.icon" />
              </span>
            </span>
            <span class="spd-title">{{ view.title }}</span>
            <span v-if="view.blurb" class="spd-blurb">{{ view.blurb }}</span>
            <span class="spd-meta">
              <span
                class="spd-meter"
                role="img"
                :aria-label="ATTENTION_TEXT[view.level].long"
                :data-level="view.level"
              >
                <span
                  v-for="n in 5"
                  :key="n"
                  class="spd-bar"
                  :class="{ 'is-on': n <= view.level }"
                />
              </span>
              <span class="spd-level">{{ ATTENTION_TEXT[view.level].short }}</span>
              <span v-if="view.siteRank" class="spd-rank">puesto {{ view.siteRank }}</span>
              <span v-if="view.rising" class="spd-rising">
                <i class="mdi mdi-trending-up" aria-hidden="true" />En alza
              </span>
              <span v-if="!sectionId" class="spd-topic">{{ topicTitle(view.section) }}</span>
            </span>
          </a>
        </li>
      </ul>

      <ul v-if="rest.length" class="spd-grid cu-list-reset" @click="onLinkClick">
        <li v-for="view in rest" :key="view.to">
          <a :href="localePath(view.to)" class="cu-surface sp-card" data-testid="site-pages-card">
            <span class="sp-icon" aria-hidden="true"><i class="mdi" :class="view.icon" /></span>
            <span class="spd-body">
              <span class="spd-title">{{ view.title }}</span>
              <span v-if="view.blurb" class="spd-blurb">{{ view.blurb }}</span>
              <span class="spd-meta">
                <span
                  v-if="hasOrder"
                  class="spd-meter"
                  role="img"
                  :aria-label="ATTENTION_TEXT[view.level].long"
                  :data-level="view.level"
                >
                  <span
                    v-for="n in 5"
                    :key="n"
                    class="spd-bar"
                    :class="{ 'is-on': n <= view.level }"
                  />
                </span>
                <span v-if="hasOrder" class="spd-level">{{
                  ATTENTION_TEXT[view.level].short
                }}</span>
                <span v-if="view.rising" class="spd-rising">
                  <i class="mdi mdi-trending-up" aria-hidden="true" />En alza
                </span>
                <span v-if="!sectionId" class="spd-topic">{{ topicTitle(view.section) }}</span>
              </span>
            </span>
          </a>
        </li>
      </ul>
    </template>

    <EmptyResults
      v-else
      :title="emptyTitle"
      class="spd-empty"
      data-clarity-mask
      :suggestions="suggestions"
      clearable
      noun="página"
      noun-plural="páginas"
      @remove="removeFilter"
      @clear="clearFilters"
    >
      Probá con otra palabra o mirá todas las páginas del tema.
      <template #actions>
        <!-- «Asado» acá no es una página: es un producto, y el directorio de precios lo tiene. -->
        <SearchDirectoryLinks v-if="state.q" :q="state.q" variant="page" />
        <VBtn
          v-if="state.q"
          :to="localePath({ path: '/buscar', query: { q: state.q } })"
          variant="text"
          color="link"
          size="small"
          prepend-icon="mdi-magnify"
        >
          Buscar «{{ state.q }}» en todo el sitio
        </VBtn>
      </template>
    </EmptyResults>
  </section>
</template>

<script setup lang="ts">
import type { EmptyResultsSuggestion } from '~/components/EmptyResults.vue'
import {
  ATTENTION_TEXT,
  SITE_PAGES_PODIUM,
  SITE_PAGES_SEARCH_MAX,
  filterSitePages,
  parseSitePagesQuery,
  sitePageViews,
  sitePagesQuery,
  sortSitePages,
  type SitePagesData,
  type SitePagesState,
} from '~/utils/sitePages'
import { createSpaLinkHandler } from '~/utils/spaLinks'

/**
 * The pages of one topic (`sectionId`) or of every topic (index), ordered by the attention each
 * gets: a search, a level filter (all / most visited / rising), an order (most visited / A–Z), and
 * on the index a topic filter. The three most visited open as a podium.
 *
 * NO COMPONENT PER CARD. The index draws ~290 pages; a card made of a NuxtLink, a VIcon and a
 * VChip is several component instances each, which a phone pays for before it answers a tap (the
 * measurement is in `GuideRowList.vue`). So a card is a plain anchor (same href for crawlers,
 * middle click and "open in a new tab"), each list has ONE click handler that navigates
 * client-side (`utils/spaLinks.ts`), and icons are the icon font's own class.
 */
const props = withDefaults(
  defineProps<{
    data: SitePagesData
    /** The topic shown, or `null` on the index (every topic, with a topic filter). */
    sectionId: string | null
    /** Heading level of the count line: `h3` when the page already titles the list. */
    countTag?: 'h2' | 'h3'
  }>(),
  { countTag: 'h2' }
)

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const headingId = useId()
const onLinkClick = createSpaLinkHandler(path => navigateTo(path))

const hasOrder = computed(() => Object.keys(props.data.ranks).length > 0)
const hasRising = computed(() => props.data.rising.length > 0)
const topicIds = computed(() => props.data.topics.map(topic => topic.id))

// --- State, read from the URL once and written back so a filter is a link. ---
const state = reactive<SitePagesState>(
  parseSitePagesQuery(route.query, props.sectionId ? [] : topicIds.value, hasOrder.value)
)
if (state.nivel === 'alza' && !hasRising.value) state.nivel = 'todas'

const onSearch = (value: string | null) => {
  state.q = (value ?? '').slice(0, SITE_PAGES_SEARCH_MAX)
}
const onTopic = (value: unknown) => {
  state.tema = typeof value === 'string' && topicIds.value.includes(value) ? value : ''
}
const onLevel = (value: unknown) => {
  if (value === 'todas' || value === 'top' || value === 'alza') state.nivel = value
}
const onSort = (value: unknown) => {
  if (value === 'visitas' || value === 'az') state.orden = value
}

let urlTimer: ReturnType<typeof setTimeout> | undefined
const writeUrl = () => {
  router.replace({ query: sitePagesQuery(state, hasOrder.value) })
}
// Typing rewrites the URL once the reader pauses; a choice, at once.
watch(
  () => state.q,
  () => {
    clearTimeout(urlTimer)
    urlTimer = setTimeout(writeUrl, 300)
  }
)
watch(
  () => [state.tema, state.nivel, state.orden],
  () => {
    clearTimeout(urlTimer)
    writeUrl()
  }
)
onBeforeUnmount(() => clearTimeout(urlTimer))

// --- What the lists show. ---
const views = computed(() => sitePageViews(props.data.rows, props.data, row => t(row.labelKey)))
const visible = computed(() =>
  sortSitePages(filterSitePages(views.value, state), state.orden, locale.value)
)
// The podium only when the list IS a ranking and there is something after it.
const podium = computed(() =>
  hasOrder.value && state.orden === 'visitas' && visible.value.length > SITE_PAGES_PODIUM
    ? visible.value.slice(0, SITE_PAGES_PODIUM)
    : []
)
const rest = computed(() => visible.value.slice(podium.value.length))

const topicTitles = computed(
  () => new Map(props.data.topics.map(topic => [topic.id, t(topic.titleKey)]))
)
const topicTitle = (id: string) => topicTitles.value.get(id) ?? ''
const topicItems = computed(() => [
  { title: `Todos los temas (${props.data.rows.length})`, value: '' },
  ...props.data.topics.map(topic => ({
    title: `${t(topic.titleKey)} (${topic.count})`,
    value: topic.id,
  })),
])

const countText = (n: number) => (n === 1 ? '1 página' : `${n} páginas`)
const heading = computed(() => {
  const parts = [countText(visible.value.length)]
  if (state.q.trim()) parts.push(`con «${state.q.trim()}»`)
  if (state.tema) parts.push(`en ${topicTitle(state.tema)}`)
  if (state.nivel === 'top') parts.push('entre las 30 más visitadas del sitio')
  if (state.nivel === 'alza') parts.push('en alza')
  return parts.join(' ')
})

// --- Nothing matched: one button per filter in place, with what removing it leaves. ---
const countWithout = (patch: Partial<SitePagesState>) =>
  filterSitePages(views.value, { ...state, ...patch }).length
const suggestions = computed<EmptyResultsSuggestion[]>(() => {
  const out: EmptyResultsSuggestion[] = []
  if (state.q.trim()) out.push({ key: 'q', label: state.q.trim(), count: countWithout({ q: '' }) })
  if (state.tema) {
    out.push({ key: 'tema', label: topicTitle(state.tema), count: countWithout({ tema: '' }) })
  }
  if (state.nivel !== 'todas') {
    out.push({
      key: 'nivel',
      label: state.nivel === 'top' ? 'Las más visitadas' : 'En alza',
      count: countWithout({ nivel: 'todas' }),
    })
  }
  return out
})
const emptyTitle = computed(() =>
  state.q.trim() ? `Ninguna página con «${state.q.trim()}»` : 'Ninguna página con estos filtros'
)
function removeFilter(key: string) {
  if (key === 'q') state.q = ''
  if (key === 'tema') state.tema = ''
  if (key === 'nivel') state.nivel = 'todas'
}
function clearFilters() {
  state.q = ''
  state.tema = ''
  state.nivel = 'todas'
}

// The measurement is an instant; read in the site's time zone so server and browser agree.
const readDate = computed(() =>
  props.data.asOf
    ? new Date(props.data.asOf).toLocaleDateString(dateLocale(locale.value), {
        timeZone: siteTimeZone(props.data.asOf),
        day: 'numeric',
        month: 'long',
      })
    : ''
)
</script>

<style scoped src="./cards.css"></style>

<style scoped>
.spd {
  --spd-muted: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  --spd-line: rgba(var(--v-border-color), var(--v-border-opacity));
  --spd-bar-off: rgba(var(--v-theme-on-surface), 0.14);
}

/* Controls. */
.spd-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin: 0 0 12px;
}

.spd-search {
  flex: 1 1 280px;
  min-width: 0;
}

.spd-topic-select {
  flex: 0 1 260px;
  min-width: 200px;
}

.spd-note {
  margin: 0 0 28px;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--spd-muted);
}

.spd-count {
  margin: 0 0 16px;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.4;
}

/* Card bodies (the card and its icon: cards.css). */
.spd-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.spd-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.35;
  text-wrap: balance;
}

.spd-blurb {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--spd-muted);
}

.spd-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-top: auto;
  padding-top: 4px;
  font-size: var(--cu-font-meta);
  line-height: 1.4;
  color: var(--spd-muted);
}

/* The attention meter: five rising bars, filled up to the page's level. */
.spd-meter {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 14px;
}

.spd-bar {
  width: 4px;
  border-radius: 1px;
  background: var(--spd-bar-off);
}

.spd-bar:nth-child(1) {
  height: 30%;
}
.spd-bar:nth-child(2) {
  height: 47%;
}
.spd-bar:nth-child(3) {
  height: 64%;
}
.spd-bar:nth-child(4) {
  height: 82%;
}
.spd-bar:nth-child(5) {
  height: 100%;
}

.spd-bar.is-on {
  background: rgb(var(--v-theme-primary));
}

.spd-level {
  font-weight: 600;
}

.spd-rank {
  font-variant-numeric: tabular-nums;
}

.spd-rising {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 600;
  color: var(--cu-success-ink);
}

/* The podium: three larger cards, each with its place. */
.spd-podium {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0 0 16px;
}

.spd-card--podium {
  flex-direction: column;
  gap: 10px;
  padding: 20px;
  border-color: rgba(var(--v-theme-primary), 0.28);
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-primary), 0.08),
    rgba(var(--v-theme-primary), 0.02) 70%
  );
}

.spd-card--podium:hover {
  background: rgba(var(--v-theme-primary), 0.1);
}

.spd-card--podium .spd-title {
  font-size: var(--cu-font-lead);
}

.spd-card--podium .spd-blurb {
  -webkit-line-clamp: 3;
}

.spd-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.spd-place {
  font-size: 2.25rem; /* glyph */
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--cu-primary-ink);
}

/* The rest: a grid of cards, one column on a phone. */
.spd-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1279.98px) {
  .spd-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 959.98px) {
  .spd-podium {
    grid-template-columns: minmax(0, 1fr);
  }

  .spd-card--podium {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 14px;
  }

  .spd-card--podium .spd-card-top {
    grid-row: span 4;
    flex-direction: column;
    gap: 8px;
  }
}

@media (max-width: 599.98px) {
  .spd-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .spd-toggle {
    flex: 1 1 100%;
  }

  .spd-topic-select {
    flex: 1 1 100%;
  }
}
</style>
