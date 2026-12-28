<template>
  <div class="search-page">
    <VContainer>
      <PageHead
        align="start"
        :title="query ? $t('search.resultsFor', { q: query }) : $t('search.pageTitle')"
      >
        <template #share><ShareButtons corner /></template>
        <template v-if="!query" #default>{{ $t('search.pageIntro') }}</template>
        <template #after>
          <!-- A real GET form: without JavaScript (and before hydration) it still lands here with
               ?q=, and it is the target of the WebSite SearchAction. Once the app runs, Enter is
               a client-side navigation: the query changes, the page does not reload. -->
          <form
            class="search-page__form"
            method="get"
            :action="localePath('/buscar')"
            role="search"
            @submit.prevent="submit"
          >
            <VTextField
              v-model="input"
              class="search-page__input"
              type="text"
              name="q"
              autocomplete="off"
              prepend-inner-icon="mdi-magnify"
              :aria-label="$t('search.ariaInput')"
              :placeholder="$t('search.placeholder')"
              hide-details
            />
            <VBtn type="submit" color="primary" variant="flat" height="48">{{
              $t('search.triggerLabel')
            }}</VBtn>
          </form>
        </template>
      </PageHead>

      <p v-if="query" class="text-body-2 text-medium-emphasis mb-4">
        {{ answers === 1 ? $t('search.oneResult') : $t('search.resultsCount', { n: answers }) }}
      </p>

      <!-- "100 usd": the exact typed amount, linked to a page that really exists. -->
      <VCard v-if="amountHit" class="cu-panel search-page__amount mb-6" variant="flat">
        <NuxtLink :to="localePath(amountHit.navTo)" class="search-page__amount-link">
          <VIcon size="28">mdi-swap-horizontal</VIcon>
          <span>
            <strong>{{ amountHit.title }}</strong>
            <span class="d-block text-body-2">{{ $t('search.type.convert') }}</span>
          </span>
          <VIcon>mdi-arrow-right</VIcon>
        </NuxtLink>
      </VCard>

      <p v-if="query && isSuggestion" class="text-body-1 mb-4">{{ $t('search.didYouMean') }}</p>
      <!-- The adverts themselves, with the filters the words name. -->
      <SearchDirectoryLinks v-if="search.directories.length" :q="query" variant="page" />

      <!-- Result pages are noindex, so the question in the link is never a crawlable URL family. -->
      <p v-if="query && answers" class="search-page__ask-ai mb-4">
        <NuxtLink :to="askAiTo" data-cta="search-ask-ai" @click="trackAskAi">
          <VIcon size="small">mdi-chat-processing-outline</VIcon>
          {{ $t('search.askAi', { q: query }) }}
        </NuxtLink>
      </p>

      <SearchResults v-if="results.length" mode="links" :groups="groups" />

      <EmptyResults
        v-else-if="search.deadEnd && !amountHit"
        class="search-page__empty"
        art="busqueda"
        :title="$t('search.empty', { q: query })"
      >
        <template #actions>
          <div class="cu-actions">
            <VBtn
              :to="askAiTo"
              color="primary"
              variant="flat"
              data-cta="search-ask-ai"
              @click="trackAskAi"
            >
              <VIcon start>mdi-chat-processing-outline</VIcon>
              {{ $t('search.askAiEmpty') }}
            </VBtn>
            <VBtn :to="localePath('/mapa-del-sitio')" color="primary" variant="tonal">
              <VIcon start>mdi-sitemap-outline</VIcon>
              {{ $t('search.browseSitemap') }}
            </VBtn>
          </div>
        </template>
      </EmptyResults>

      <!-- No query: an indexable landing that links the whole site. -->
      <section v-else-if="!query" class="search-page__popular">
        <h2 class="cu-block-title mb-4">{{ $t('search.suggestions') }}</h2>
        <VRow>
          <VCol v-for="doc in popular" :key="doc.id" cols="12" sm="6" md="4">
            <VCard
              variant="elevated"
              :to="localePath(doc.to ?? '/')"
              class="pa-4 h-100"
              hover
              elevation="2"
            >
              <VIcon class="mb-2" color="primary">{{ doc.icon }}</VIcon>
              <h3 class="text-subtitle-1 font-weight-bold">{{ doc.title }}</h3>
            </VCard>
          </VCol>
        </VRow>
        <VBtn class="mt-6" :to="localePath('/mapa-del-sitio')" variant="tonal">
          <VIcon start>mdi-sitemap-outline</VIcon>
          {{ $t('search.browseSitemap') }}
        </VBtn>
      </section>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { buildSearchIndex, parseAmountQuery } from '~/utils/searchIndex'
import { POPULAR, buildResultGroups, type SearchDoc } from '~/utils/siteNav'
import {
  SUGGEST_LIMIT_MAX,
  SUGGEST_Q_MAX,
  SUGGEST_Q_MIN,
  placeResult,
  siteSearch,
  type PlaceRow,
} from '~/utils/siteSearch'
import { assistantLink } from '~/utils/assistantPrompt'

const route = useRoute()
const localePath = useLocalePath()
const { t, locale } = useI18n()
const track = useTrack()

const query = computed(() => String(route.query.q ?? '').trim())
const input = ref(query.value)
watch(query, q => {
  input.value = q
})

// The same pure functions the palette runs, executed during SSR: results land
// in the HTML as crawlable anchors, and the two surfaces can never disagree.
const liveGuides = await useLiveGuideList()
const docs = computed(() =>
  buildSearchIndex({ locale: locale.value, t, guides: liveGuides.value?.guides })
)
// The pages of the database that answer it. Never holds the page: without them, the rest is shown.
const { data: places } = await useAsyncData(
  'search-places',
  async (): Promise<{ q: string; rows: PlaceRow[] }> => {
    const q = query.value
    if (Array.from(q).length < SUGGEST_Q_MIN) return { q, rows: [] }
    const { rows } = await $fetch<{ rows: PlaceRow[] }>('/api/site/suggest', {
      query: { q: Array.from(q).slice(0, SUGGEST_Q_MAX).join(''), limit: SUGGEST_LIMIT_MAX },
      timeout: 3000,
      retry: 0,
    }).catch(() => ({ rows: [] }))
    return { q, rows }
  },
  { watch: [query], default: () => ({ q: '', rows: [] as PlaceRow[] }) }
)
const search = computed(() =>
  siteSearch(
    query.value,
    docs.value,
    places.value.q === query.value ? places.value.rows.map(placeResult) : []
  )
)
const results = computed(() => search.value.results)
const isSuggestion = computed(() => search.value.suggestion)
/** Pages, or the directories that answer when no page does. */
const answers = computed(() => results.value.length || search.value.directories.length)
const amountHit = computed(() => (query.value ? parseAmountQuery(query.value) : null))

const groups = computed(() => buildResultGroups(results.value, 50).groups)

// The search box matches titles; the assistant reads the pages and answers the question.
const askAiTo = computed(() => localePath(assistantLink(query.value)))
const trackAskAi = () =>
  track('assistant_cta_click', { content_path: route.path, assistant_topic: 'search' })

const popular = computed(() =>
  POPULAR.map(r => docs.value.find(d => d.to === r)).filter(
    Boolean as unknown as (d: SearchDoc | undefined) => d is SearchDoc
  )
)

// Enter navigates on the client: same page, new `?q=`. `push` (not `replace`) so Back returns to
// the previous search; the same query twice is a no-op instead of a duplicate history entry.
function submit() {
  const q = input.value.trim()
  if (q === query.value) return
  navigateTo({ path: localePath('/buscar'), query: q ? { q } : {} })
}

// Once per search shown: on the landing, and again after each client-side search.
function trackResultsView() {
  if (query.value)
    track('search_results_view', {
      q: query.value,
      search_term: query.value,
      count: results.value.length,
    })
}
onMounted(trackResultsView)
watch(places, trackResultsView)

// Result pages are infinite and thin, so they are noindex. The bare landing is
// worth indexing — but go through @nuxtjs/robots rather than emitting the tag
// ourselves: the module already marks every page noindex outside production,
// and a hardcoded `index, follow` here would make the landing indexable on
// staging. Restoring the module's own rule when `q` clears keeps that intact.
const robotsRule = useRobotsRule()
const defaultRobotsRule = robotsRule.value
watchEffect(() => {
  robotsRule.value = query.value ? 'noindex, follow' : defaultRobotsRule
})

const canonicalUrl = 'https://cambio-uruguay.com/buscar'

defineOgImageComponent('Cambio', {
  title: () => t('search.pageTitle'),
  subtitle: () => t('search.pageDescription'),
  tag: 'BÚSQUEDA',
  locale: locale.value as 'es' | 'en' | 'pt',
})

useSeoMeta({
  title: () =>
    query.value
      ? `${t('search.resultsFor', { q: query.value })} | Cambio Uruguay`
      : `${t('search.pageTitle')} | Cambio Uruguay`,
  description: () => t('search.pageDescription'),
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
})
</script>

<style scoped lang="scss">
.search-page__form {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 640px;
}

.search-page__input {
  flex: 1 1 auto;
  min-width: 0;
}

.search-page__amount-link {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  color: inherit;
  text-decoration: none;

  span {
    flex: 1 1 auto;
  }
}

.search-page__ask-ai a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgb(var(--v-theme-info));
  text-decoration: none;
  overflow-wrap: anywhere;

  &:hover {
    text-decoration: var(--cu-link-hover, underline);
  }
}
</style>
