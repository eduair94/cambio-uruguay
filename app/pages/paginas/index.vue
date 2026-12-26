<template>
  <div class="sp-page">
    <VContainer>
      <ShareButtons corner />
      <header class="cu-page-head sp-head">
        <span class="sp-head-icon" aria-hidden="true"><VIcon>mdi-view-grid-outline</VIcon></span>
        <p class="cu-eyebrow">Páginas por tema</p>
        <h1 class="cu-page-title sp-title">Todas las páginas de Cambio Uruguay</h1>
        <p class="cu-lead sp-lead">
          Las {{ data.rows.length }} páginas del sitio en {{ data.topics.length }} temas, ordenadas
          por cuánta gente las visita. Entrá a un tema o buscá entre todas.
        </p>
      </header>

      <SitePagesTopicGrid :data="data" />

      <h2 class="cu-section-title sp-all-title">Todas, de la más visitada a la menos</h2>
      <SitePagesDirectory :data="data" :section-id="null" count-tag="h3" />
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import {
  EMPTY_SITE_PAGES,
  SITE_PAGES_PATH,
  sitePageViews,
  sortSitePages,
  type SitePagesData,
} from '~/utils/sitePages'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// The index of /paginas: one tile per topic of the menu, then every page of the site's menu
// ordered by attention, with a topic filter (`utils/sitePages.ts`).

const { t } = useI18n()
const route = useRoute()

const { data } = await useFetch<SitePagesData>('/api/site-pages', {
  key: 'site-pages-all',
  default: () => EMPTY_SITE_PAGES,
})

const canonicalUrl = `https://cambio-uruguay.com${SITE_PAGES_PATH}`
const metaTitle = 'Todas las páginas del sitio, por tema | Cambio Uruguay'
const metaDescription =
  'Las páginas de Cambio Uruguay en 17 temas, de la más visitada a la menos: dólar, bancos, vivienda, autos, sueldo, trámites y más, con buscador y filtros.'

defineOgImageComponent('Cambio', {
  title: 'Todas las páginas, por tema',
  subtitle: 'De la más visitada a la menos',
  tag: 'PÁGINAS POR TEMA',
})

useSeoMeta({
  title: metaTitle,
  description: metaDescription,
  ogTitle: metaTitle,
  ogDescription: metaDescription,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  // A search, a filter or the other order is a thin copy of this page: only the plain URL is indexed.
  robots: () => (Object.keys(route.query).length ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

const listed = computed(() =>
  sortSitePages(
    sitePageViews(data.value.rows, data.value, row => t(row.labelKey)),
    Object.keys(data.value.ranks).length ? 'visitas' : 'az'
  )
)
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
          { '@type': 'ListItem', position: 2, name: 'Páginas', item: canonicalUrl },
        ],
      }),
    },
    {
      type: 'application/ld+json',
      innerHTML: () =>
        JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Las páginas de Cambio Uruguay',
          itemListElement: listed.value.map((view, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `https://cambio-uruguay.com${view.to === '/' ? '' : view.to}`,
            name: view.title,
          })),
        }),
    },
  ],
})
</script>

<style scoped src="../../components/site-pages/page.css"></style>

<style scoped>
.sp-all-title {
  margin: 16px 0 16px;
}
</style>
