<template>
  <div class="sp-page">
    <VContainer>
      <VBtn
        :to="localePath(SITE_PAGES_PATH)"
        variant="text"
        size="small"
        class="cu-btn-flush mb-2"
        prepend-icon="mdi-arrow-left"
      >
        Todas las páginas
      </VBtn>

      <ShareButtons corner />
      <header class="cu-page-head sp-head">
        <span class="sp-head-icon" aria-hidden="true">
          <VIcon>{{ section.icon }}</VIcon>
        </span>
        <p class="cu-eyebrow">Páginas por tema</p>
        <h1 class="cu-page-title sp-title">{{ title }}</h1>
        <p class="cu-lead sp-lead">
          {{ blurb }} Acá están las {{ count }} páginas de este tema, de la que más gente visita a
          la que menos.
        </p>
      </header>

      <SitePagesTopicNav :topics="data.topics" :current="section.id" />
      <SitePagesDirectory :data="data" :section-id="section.id" />
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import {
  EMPTY_SITE_PAGES,
  SITE_PAGES_PATH,
  sectionBySlug,
  sitePageViews,
  sortSitePages,
  type SitePagesData,
} from '~/utils/sitePages'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// The pages of one topic of the menu, by attention: what «Ver las N páginas» of the «Más» menu,
// the phone drawer and the footer open (`utils/sitePages.ts` says where the order comes from).

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

const slug = computed(() => String(route.params.tema ?? ''))
const found = sectionBySlug(slug.value)
if (!found)
  throw createError({
    statusCode: 404,
    statusMessage: 'Tema no encontrado',
    fatal: true,
  })
const section = found

const { data } = await useFetch<SitePagesData>('/api/site-pages', {
  key: `site-pages-${section.id}`,
  query: { tema: section.id },
  default: () => EMPTY_SITE_PAGES,
})

const title = computed(() => t(section.titleKey))
const blurb = computed(() => t(section.blurbKey))
const count = computed(() => data.value.rows.length)

const canonicalUrl = `https://cambio-uruguay.com${SITE_PAGES_PATH}/${slug.value}`
const metaTitle = computed(() => `Páginas de ${title.value} | Cambio Uruguay`)
const metaDescription = computed(
  () =>
    `Las ${count.value} páginas de ${title.value} en Cambio Uruguay, de la más visitada a la menos, con buscador y filtros. ${blurb.value}`
)

defineOgImageComponent('Cambio', {
  title: () => title.value,
  subtitle: 'Las páginas del tema, de la más visitada a la menos',
  tag: 'PÁGINAS POR TEMA',
})

useSeoMeta({
  title: () => metaTitle.value,
  description: () => metaDescription.value,
  ogTitle: () => metaTitle.value,
  ogDescription: () => metaDescription.value,
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  // A search, a filter or the other order is a thin copy of this page: only the plain URL is indexed.
  robots: () => (Object.keys(route.query).length ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

// The list in the order the plain page shows it.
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
      innerHTML: () =>
        JSON.stringify({
          '@context': 'https://schema.org',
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
              name: 'Páginas',
              item: `https://cambio-uruguay.com${SITE_PAGES_PATH}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: title.value,
              item: canonicalUrl,
            },
          ],
        }),
    },
    {
      type: 'application/ld+json',
      innerHTML: () =>
        JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: metaTitle.value,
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
