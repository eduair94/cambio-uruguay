<template>
  <!-- Gated on `guide`: an unknown slug throws a 404 in setup, so this keeps the
       error-path SSR render empty and crash-free. -->
  <div v-if="guide" class="guide-detail-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="9" lg="8">
          <!-- Breadcrumb / back link -->
          <div class="mb-4">
            <VBtn :to="localePath('/guias')" variant="text" size="small" class="cu-btn-flush">
              <VIcon start size="small">mdi-arrow-left</VIcon>
              {{ t('guias.backToList') }}
            </VBtn>
          </div>

          <!-- Header -->
          <header class="mb-6">
            <ShareButtons corner :url="canonicalUrl" :text="guide.title" />
            <VChip class="mb-3" color="primary" size="small" variant="tonal">
              {{ guide.tag }}
            </VChip>
            <h1 class="cu-page-title mb-3">{{ glueFigures(guide.title) }}</h1>
            <p class="text-body-1 text-grey-lighten-1 guide-lead">
              {{ glueFigures(guide.description) }}
            </p>
            <!-- El video corto del canal propio que resume esta guía, si lo hay
                 (utils/ownVideos.ts): va antes de la lectura, como gancho. -->
            <OwnVideoHook :page="`/guias/${slug}`" class="mt-4" />
            <p class="text-caption text-grey-darken-1 mt-3">
              {{ t('guias.updated', { date: updatedDisplay }) }}
              · {{ t('guias.byAuthor') }}
              <a
                class="guide-link cu-link"
                href="https://www.linkedin.com/in/eduardo-airaudo/"
                target="_blank"
                rel="noopener noreferrer"
                >Eduardo Airaudo</a
              >
            </p>
          </header>

          <!-- La herramienta de la guía (hoy sólo la calculadora de jubilaciones). Va en el HTML de
               todos y critical.css la muestra sólo en el brazo `b` del experimento A/B
               `jubilaciones` (utils/abTests.ts): mostrarla al hidratar movería la página. -->
          <GuidesJubilacionesEstimator
            v-if="guide.widget === 'aumento-jubilaciones'"
            class="ab-jubilaciones mb-6"
            :minimum-anchor="minimumAnchor"
          />

          <VDivider class="mb-6" />

          <!-- Sections -->
          <article class="guide-article">
            <template v-for="(section, i) in guide.sections" :key="i">
              <section class="mb-6">
                <h2 :id="sectionIds[i]" class="cu-section-title guide-anchor mb-3" tabindex="-1">
                  {{ glueFigures(section.heading) }}
                </h2>
                <!-- The answer: full ink, never softer than the detail below it. -->
                <p class="cu-lead guide-answer">
                  {{ glueFigures(section.body) }}
                </p>
                <VTable v-if="section.table" class="guide-table cu-mobile-cards mt-3">
                  <thead>
                    <tr>
                      <th v-for="(header, hi) in section.table.headers" :key="hi">
                        {{ header }}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, ri) in section.table.rows" :key="ri">
                      <td
                        v-for="(cell, ci) in row"
                        :key="ci"
                        :data-label="ci === 0 ? '' : section.table.headers[ci]"
                      >
                        <a
                          v-if="section.table.links?.[cell]"
                          class="cu-link"
                          :href="section.table.links[cell]"
                          target="_blank"
                          rel="noopener noreferrer"
                          >{{ glueFigures(cell) }}</a
                        >
                        <template v-else>{{ glueFigures(cell) }}</template>
                      </td>
                    </tr>
                  </tbody>
                </VTable>
                <div v-if="section.blocks?.length" class="guide-blocks mt-4">
                  <ContentBlock
                    v-for="(block, bi) in section.blocks"
                    :key="`block-${bi}`"
                    :block="block"
                  />
                </div>
                <!-- Contextual links: the tool/page this very section talks about, clickable where
                   the reader is reading about it (the body itself is plain text). -->
                <div
                  v-if="section.links?.length"
                  class="d-flex flex-wrap ga-2 mt-3"
                  data-link-area="guide_section"
                >
                  <VChip
                    v-for="link in section.links"
                    :key="link.to"
                    :to="localePath(link.to)"
                    color="primary"
                    variant="tonal"
                    size="small"
                    link
                  >
                    <VIcon start size="small">mdi-arrow-right-circle-outline</VIcon>
                    {{ link.label }}
                  </VChip>
                </div>
              </section>
              <!-- Collapsed contents keep the first answer visible; the list still ships in the
                   server HTML (CollapsibleSection is eager) so the anchors are crawlable. -->
              <CollapsibleSection
                v-if="i === 0 && contents.length > 1"
                class="guide-contents mb-6"
                :title="readingT('guideReading.contents')"
              >
                <nav
                  :aria-label="readingT('guideReading.contents')"
                  data-link-area="guide_contents"
                >
                  <ul class="cu-list-reset">
                    <li v-for="(item, index) in contents" :key="item.id">
                      <a :href="`#${item.id}`" @click="trackSectionJump(item.kind, index)">
                        {{ item.label }}
                      </a>
                    </li>
                  </ul>
                </nav>
              </CollapsibleSection>
              <!-- La unidad editorial, DESPUÉS de la primera sección: la respuesta de la guía va
                   primero y el anuncio se ve antes de que el lector que ya tiene lo suyo se vaya.
                   Es una por guía (más el cierre del layout = el tope de `maxAdSlots('normal')`),
                   entre secciones y nunca adentro de una, en ClientOnly como newsletter/[fecha].vue.
                   `adsOn` es el mismo idioma de adelanto-de-efectivo y sala-vip; la guarda real
                   (id de unidad, densidad) vive en AdSlot. -->
              <ClientOnly v-if="i === 0 && adsOn">
                <AdSlot placement="in-article" class="mb-6" />
              </ClientOnly>
              <!-- Las primeras recomendaciones de la guía, ADENTRO del artículo (utils/guideReading
                   → guideInlineNext): la lista del final cae en la pantalla 17 del teléfono. En el
                   HTML del servidor, como la del final. -->
              <nav
                v-if="inlineNext && i === inlineNext.afterSection"
                class="guide-next guide-next--inline mb-6"
                :aria-label="readingT('guideReading.inlineNext')"
                data-link-area="guide_inline_next"
              >
                <p class="guide-next-label text-overline mb-0">
                  {{ readingT('guideReading.inlineNext') }}
                </p>
                <ul class="guide-next-list cu-list-reset">
                  <li v-for="link in inlineNext.links" :key="link.to">
                    <NuxtLink :to="localePath(link.to)">
                      <span>{{ link.label }}</span>
                      <VIcon size="18" aria-hidden="true">mdi-arrow-right</VIcon>
                    </NuxtLink>
                  </li>
                </ul>
              </nav>
            </template>
          </article>

          <!-- Enlaces de afiliado: sólo en las guías que los declaran (`affiliateIds`) y sólo cuando
               hay un acuerdo configurado. El texto de arriba dice lo mismo con o sin ellos, y el
               aviso va a la vista, nunca detrás de un desplegable. -->
          <section v-if="affiliateIds.length" class="guide-affiliates mb-6">
            <h2 class="cu-block-title mb-4">{{ t('affiliates.title') }}</h2>
            <div class="d-flex flex-wrap ga-3">
              <AffiliateLink v-for="id in affiliateIds" :id="id" :key="id" />
            </div>
            <AffiliateDisclosure />
          </section>

          <!-- Procedural steps (also emitted as HowTo schema) -->
          <section v-if="guide.steps?.length" class="guide-steps mb-8">
            <h2 id="paso-a-paso" class="cu-section-title guide-anchor mb-3" tabindex="-1">
              {{ readingT('guideReading.steps') }}
            </h2>
            <StepList
              :steps="
                guide.steps.map(step => ({
                  title: glueFigures(step.name),
                  text: glueFigures(step.text),
                }))
              "
            />
          </section>

          <!-- FAQ (also emitted as FAQPage schema) -->
          <section v-if="guide.faqs?.length" class="guide-faqs mb-2">
            <h2 id="preguntas-frecuentes" class="cu-section-title guide-anchor mb-3" tabindex="-1">
              {{ readingT('guideReading.faqs') }}
            </h2>
            <VExpansionPanels variant="accordion" class="guide-faq-panels">
              <VExpansionPanel v-for="(faq, i) in guide.faqs" :key="i">
                <VExpansionPanelTitle class="font-weight-medium">
                  {{ glueFigures(faq.q) }}
                </VExpansionPanelTitle>
                <VExpansionPanelText>
                  <ProseText
                    class="text-body-1 text-grey-lighten-1 guide-prose mb-0"
                    :text="glueFigures(faq.a)"
                  />
                </VExpansionPanelText>
              </VExpansionPanel>
            </VExpansionPanels>
          </section>

          <!-- Sources: primary references for any legal figure stated above -->
          <VCard
            v-if="guide.sources?.length"
            variant="flat"
            class="guide-sources cu-panel mt-8 pa-5"
          >
            <h2 id="fuentes" class="cu-block-title guide-anchor mb-3" tabindex="-1">
              <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
              {{ readingT('guideReading.sources') }}
            </h2>
            <ul class="guide-sources-list cu-sources-stack cu-links">
              <li v-for="(source, i) in guide.sources" :key="i">
                <a :href="source.url" target="_blank" rel="noopener noreferrer">{{
                  glueFigures(source.label)
                }}</a>
                <span v-if="source.publisher" class="source-publisher">
                  — {{ source.publisher }}
                </span>
              </li>
            </ul>
          </VCard>

          <!-- The guide's own recommendations precede its topic directory. -->
          <nav
            class="guide-next mt-8"
            aria-labelledby="seguir-leyendo"
            data-link-area="guide_next_steps"
          >
            <h2 id="seguir-leyendo" class="cu-block-title guide-anchor" tabindex="-1">
              {{ readingT('guideReading.next') }}
            </h2>
            <ul v-if="nextSteps.length" class="guide-next-list cu-list-reset">
              <li v-for="link in nextSteps" :key="link.to">
                <NuxtLink :to="localePath(link.to)">
                  <span>{{ link.label }}</span>
                  <VIcon size="18" aria-hidden="true">mdi-arrow-right</VIcon>
                </NuxtLink>
              </li>
            </ul>
            <NuxtLink v-if="hub" :to="localePath(`/temas/${hub.slug}`)" class="guide-topic-link">
              {{ readingT('guideReading.topic', { topic: hub.title }) }}
            </NuxtLink>
            <NuxtLink v-else :to="localePath('/guias')" class="guide-topic-link">
              {{ readingT('guideReading.all') }}
            </NuxtLink>
          </nav>

          <!-- The way out of the theme: what the site's readers open most, and the whole index.
               Until 2026-12-03 a guide linked only inside its own theme. -->
          <nav
            v-if="mostRead.rows.length"
            class="guide-next guide-most-read"
            aria-labelledby="mas-leidas"
            data-link-area="guide_most_read"
          >
            <h2 id="mas-leidas" class="cu-block-title">
              {{ readingT('guideReading.mostRead') }}
            </h2>
            <GuideRowList :rows="mostRead.rows" show-theme />
            <NuxtLink :to="localePath('/guias')" class="guide-topic-link">
              {{ readingT('guideReading.allGuides', { n: mostRead.total }) }}
            </NuxtLink>
          </nav>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { adDensityForPath } from '~/utils/ads'
import { authorReference } from '~/utils/authorEntity'
import { measurementContext, measurementPath } from '~/utils/engagementMeasurement'
import { getHub, hubOfGuide } from '~/utils/guideHubs'
import { NO_MOST_READ, type GuideMostRead } from '~/utils/guideIndex'
import { getGuide, guideCanonicalPath, isGuideConsolidated } from '~/utils/guides'
import { guideInlineNext, guideNextSteps, guideSectionIds } from '~/utils/guideReading'
import { guideReadingMessages } from '~/utils/guideReadingMessages'
import { glueFigures } from '~/utils/ogCardText'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Reject unknown slugs at the route guard so they 404 (on SSR and client nav)
// without partially rendering this component. Nuxt extracts this guard into
// shared route metadata; load the catalogue only when this route is validated.
// A guide newer than this build is in the server's catalogue (composables/useLiveContent.ts).
definePageMeta({
  validate: async route => {
    const slug = String(route.params.slug ?? '')
    const catalogue = await import('~/utils/guides')
    if (catalogue.guideSlugs().includes(slug)) return true
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) return false
    // Only the server's own "not found" is one: this also runs while hydrating, and a dropped
    // request must not put the 404 over a guide the visitor is already reading.
    return $fetch(`/api/content/guide/${slug}`, { timeout: 3000 }).then(
      () => true,
      error => error?.statusCode !== 404
    )
  },
})

const { t, locale } = useI18n()
const { t: readingT } = useI18n({ useScope: 'local', messages: guideReadingMessages })
const localePath = useLocalePath()
const route = useRoute()

const slug = computed(() => String(route.params.slug ?? ''))
// The site's most-read guides, without this one (empty without a read order: the block hides), and
// the published version of this guide when it is newer than the build.
const [{ data: mostRead }, { live, withdrawn, unreachable }] = await Promise.all([
  useFetch<GuideMostRead>('/api/guides-most-read', {
    query: { exclude: slug },
    default: () => NO_MOST_READ,
  }),
  useLiveGuide(slug.value),
])
const current = computed(() => (live.value?.guide.slug === slug.value ? live.value : null))
const guide = computed(() =>
  withdrawn ? undefined : (current.value?.guide ?? getGuide(slug.value))
)
// The topic hub this guide belongs to, if any — the spoke → hub backlink.
const hub = computed(() => (current.value ? getHub(current.value.theme) : hubOfGuide(slug.value)))
const adsOn = computed(() => adDensityForPath(route.path) !== 'none')
const sectionIds = computed(() => guideSectionIds(guide.value?.sections ?? []))
/** Dónde explica la guía la jubilación mínima: la calculadora enlaza ahí a quien cobra cerca. */
const minimumAnchor = computed(() => {
  const index = (guide.value?.sections ?? []).findIndex(s => /m[ií]nima/i.test(s.heading))
  return index >= 0 ? sectionIds.value[index] : undefined
})
const nextSteps = computed(() =>
  guide.value ? guideNextSteps(guide.value, hub.value?.resources) : []
)
const inlineNext = computed(() =>
  guide.value ? guideInlineNext(guide.value, nextSteps.value) : null
)
const contents = computed(() => {
  const shown = guide.value
  if (!shown) return []
  const items = shown.sections.map((section, index) => ({
    id: sectionIds.value[index]!,
    label: section.heading,
    kind: 'section',
  }))
  if (shown.steps?.length)
    items.push({ id: 'paso-a-paso', label: readingT('guideReading.steps'), kind: 'steps' })
  if (shown.faqs?.length)
    items.push({ id: 'preguntas-frecuentes', label: readingT('guideReading.faqs'), kind: 'faqs' })
  if (shown.sources?.length)
    items.push({ id: 'fuentes', label: readingT('guideReading.sources'), kind: 'sources' })
  items.push({ id: 'seguir-leyendo', label: readingT('guideReading.next'), kind: 'next_steps' })
  return items
})
const track = useTrack()
function trackSectionJump(sectionKind: string, sectionIndex: number) {
  const path = measurementPath(route)
  if (!path || !import.meta.client) return
  track('guide_section_jump', {
    ...measurementContext(path, location.origin),
    section_kind: sectionKind,
    section_index: sectionIndex,
  })
}

// Belt-and-suspenders: `validate` already 404s unknown slugs, but guard the
// setup too so the template's `v-if` never renders an undefined guide.
// A server that could not be asked is not a missing guide: a 503 is never kept nor deindexed.
if (!guide.value) {
  throw unreachable
    ? createError({ statusCode: 503, statusMessage: 'Guía no disponible por ahora' })
    : createError({ statusCode: 404, statusMessage: 'Guía no encontrada' })
}

// Enlaces de afiliado: sólo los que la guía declara Y tienen una URL configurada en runtimeConfig.
// Con la config vacía (el default) la lista queda vacía y el bloque entero no se dibuja.
const { canRender } = useAffiliates()
const affiliateIds = computed(() => (guide.value?.affiliateIds ?? []).filter(id => canRender(id)))

// La canónica de una guía consolidada es la página raíz que se quedó con su intención, no ella
// misma: `Guide.consolidatedInto` explica por qué el par no se arregla borrando una de las dos.
// Todo lo que declara "dónde vive esto" —canonical, `og:url`, el `@id` del JSON-LD y el botón de
// compartir— sale de acá, así que las señales no pueden decir dos cosas distintas.
const canonicalUrl = computed(
  () => `https://cambio-uruguay.com${guideCanonicalPath(slug.value, guide.value)}`
)
const consolidated = computed(() => isGuideConsolidated(slug.value, guide.value))

const updatedDisplay = computed(() =>
  guide.value
    ? new Date(guide.value.updatedAt).toLocaleDateString(dateLocale(locale.value), {
        timeZone: siteTimeZone(guide.value.updatedAt),
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : ''
)

// Branded OG image: per-guide title + description.
defineOgImageComponent('Cambio', {
  title: () => guide.value?.title ?? 'Guía',
  subtitle: () => guide.value?.description ?? '',
  tag: 'GUÍA',
})

// SEO meta driven by the guide content.
useSeoMeta({
  title: () => `${guide.value?.title ?? 'Guía'} | Cambio Uruguay`,
  description: () => guide.value?.description ?? '',
  ogTitle: () => guide.value?.title ?? 'Guía',
  ogDescription: () => guide.value?.description ?? '',
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => guide.value?.title ?? 'Guía',
  twitterDescription: () => guide.value?.description ?? '',
  // `follow` y no `noindex, nofollow`: la guía consolidada sigue enlazando a media docena de
  // páginas del sitio y su valor está justamente en seguir pasando esa autoridad.
  robots: () => (consolidated.value ? 'noindex, follow' : ROBOTS_INDEXABLE),
})

// Article + BreadcrumbList JSON-LD for rich results, with author Eduardo Airaudo
// and publisher Cambio Uruguay.
useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() =>
        JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Article',
              headline: guide.value?.title,
              description: guide.value?.description,
              image: `https://cambio-uruguay.com/__og-image__/image/guias/${slug.value}/og.png`,
              datePublished: guide.value?.updatedAt,
              dateModified: guide.value?.updatedAt,
              inLanguage: 'es-UY',
              mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl.value },
              speakable: {
                '@type': 'SpeakableSpecification',
                cssSelector: ['.guide-lead', '.guide-answer', '.guide-prose'],
              },
              // Por @id: el nodo Person completo vive en /acerca (utils/authorEntity.ts).
              author: authorReference(),
              publisher: {
                '@type': 'Organization',
                name: 'Cambio Uruguay',
                logo: {
                  '@type': 'ImageObject',
                  url: 'https://cambio-uruguay.com/img/logo.png',
                },
              },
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
                  name: 'Guías',
                  item: 'https://cambio-uruguay.com/guias',
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: guide.value?.title,
                  item: canonicalUrl.value,
                },
              ],
            },
            // HowTo for procedural guides — feeds AI Overview step extraction.
            ...(guide.value?.steps?.length
              ? [
                  {
                    '@type': 'HowTo',
                    name: guide.value.title,
                    description: guide.value.description,
                    step: guide.value.steps.map((s, i) => ({
                      '@type': 'HowToStep',
                      position: i + 1,
                      name: s.name,
                      text: s.text,
                    })),
                  },
                ]
              : []),
            // FAQPage for guides with Q&A — feeds AI Overview / rich-result answers.
            ...(guide.value?.faqs?.length
              ? [
                  {
                    '@type': 'FAQPage',
                    mainEntity: guide.value.faqs.map(f => ({
                      '@type': 'Question',
                      name: f.q,
                      acceptedAnswer: { '@type': 'Answer', text: f.a },
                    })),
                  },
                ]
              : []),
          ],
        })
      ),
    },
  ],
})
</script>

<style scoped>
.guide-lead {
  line-height: 1.7;
}

.guide-prose {
  line-height: 1.8;
}

/* Lists, rules and notes after the answer of a section: the grid sets the air between them. */
.guide-blocks {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.guide-blocks > :deep(*) {
  margin-block: 0;
}
.guide-blocks > :deep(:is(p, ul)) {
  max-width: var(--cu-measure);
  line-height: 1.7;
}

/* FAQ question: multi-line titles were cramped (Vuetify's default title
   line-height is tight). Give them breathing room top/bottom and per-line. */
.guide-faq-panels :deep(.v-expansion-panel-title) {
  line-height: 1.5;
  padding-top: 0.85rem;
  padding-bottom: 0.85rem;
  min-height: 3.25rem;
}

.guide-table th,
.guide-table td {
  vertical-align: top;
}
.guide-table tbody th:first-child,
.guide-table tbody td:first-child {
  font-weight: 600;
  white-space: nowrap;
}

.guide-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.guide-sources-list {
  line-height: 1.5;
}
.guide-sources-list a:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.source-publisher {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.guide-anchor {
  scroll-margin-top: 88px;
}

.guide-contents a,
.guide-next a {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding-block: 10px;
  color: rgb(var(--v-theme-link));
  line-height: 1.5;
  text-decoration: var(--cu-link-line);
  overflow-wrap: anywhere;
}

.guide-contents a:focus-visible,
.guide-next a:focus-visible {
  outline: 2px solid rgb(var(--v-theme-link));
  outline-offset: 4px;
}

.guide-next {
  padding-block: 24px;
  border-block: 1px solid rgba(var(--v-theme-on-surface), 0.16);
}

.guide-next h2 {
  margin-top: 0;
  margin-bottom: 12px;
}

/* Right under the theme's own list: one rule between the two, not two. */
.guide-most-read {
  border-top: 0;
}

/* La versión de adentro del artículo: la misma lista, sin título de sección. */
.guide-next--inline {
  padding-block: 12px;
}

.guide-next-label {
  color: rgba(var(--v-theme-on-surface), 0.72);
}

.guide-next-list a {
  justify-content: space-between;
  gap: 16px;
  font-weight: 600;
}

.guide-next-list .v-icon {
  flex-shrink: 0;
}

.guide-topic-link {
  margin-top: 16px;
}
</style>
