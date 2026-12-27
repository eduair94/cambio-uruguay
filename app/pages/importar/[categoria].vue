<template>
  <!-- Gated on `category`: un slug desconocido tira 404 en setup, así que el render
       del camino de error queda vacío y no explota en SSR. -->
  <div v-if="category" class="import-category-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="10" lg="9">
          <!-- Volver al índice -->
          <div class="mb-4">
            <VBtn :to="localePath('/importar')" variant="text" size="small" class="cu-btn-flush">
              <VIcon start size="small">mdi-arrow-left</VIcon>
              Importar por categoría
            </VBtn>
          </div>

          <!-- Encabezado -->
          <VCard variant="elevated" class="overflow-hidden mb-6" elevation="8">
            <div class="cu-band pa-6 on-dark">
              <div class="d-flex align-center ga-4">
                <VAvatar size="56" class="d-none d-md-flex flex-shrink-0 bg-white">
                  <VIcon size="32" color="primary">{{ category.icon }}</VIcon>
                </VAvatar>
                <div class="flex-grow-1">
                  <ShareButtons corner :text="category.title" />
                  <h1 class="cu-page-title text-white mb-2">
                    {{ category.title }}
                  </h1>
                  <p class="text-body-1 text-grey-lighten-2 mb-0 category-lead">
                    {{ category.description }}
                  </p>
                </div>
              </div>
            </div>
          </VCard>

          <ListingSectionNav :items="sections" top-label="Resumen" class="mb-8" />

          <!-- Veredicto por régimen: la respuesta a "¿cuánto pago?" antes de cualquier prosa -->
          <section class="mb-8">
            <h2 id="cuanto-paga" class="cu-block-title mb-1">Cuánto paga, según cómo entre</h2>
            <p class="text-body-2 text-grey-lighten-1 section-intro mb-4">
              Un envío entra por un solo camino. Los dos primeros son los regímenes postales (hasta
              US$&nbsp;{{ FRANCHISE_ANNUAL_USD }} y {{ MAX_WEIGHT_KG }} kg por envío); el tercero es
              la importación formal, con despachante.
            </p>
            <div class="regime-grid">
              <VCard
                v-for="row in regimeRows"
                :key="row.key"
                variant="flat"
                class="regime-card pa-4"
                :class="`regime-${row.outcome.tone}`"
              >
                <div class="d-flex align-center ga-2 mb-2">
                  <VIcon size="small" :color="TONE_COLOR[row.outcome.tone]">
                    {{ TONE_ICON[row.outcome.tone] }}
                  </VIcon>
                  <span class="text-overline text-grey">{{ row.label }}</span>
                </div>
                <p class="text-subtitle-1 font-weight-bold mb-2 regime-verdict">
                  {{ glueAmounts(row.outcome.verdict) }}
                </p>
                <ProseText
                  class="text-body-2 text-grey-lighten-1 mb-0 regime-detail"
                  :text="glueAmounts(row.outcome.detail)"
                />
              </VCard>
            </div>
          </section>

          <!-- Qué entra en esta categoría -->
          <section class="mb-8">
            <h2 id="que-entra" class="cu-block-title mb-3">
              Qué cuenta como {{ category.navLabel }}
            </h2>
            <!-- Lista y no chips: los tocaban como si filtraran (Clarity, 24/12/2026). -->
            <p class="text-body-2 font-weight-medium mb-1">Entra:</p>
            <BulletList class="text-body-2 mb-3">
              <li v-for="example in category.examples" :key="example">{{ example }}</li>
            </BulletList>
            <template v-if="category.notIncluded?.length">
              <p class="text-body-2 font-weight-medium mb-1">No entra:</p>
              <BulletList class="text-body-2">
                <li v-for="item in category.notIncluded" :key="item">{{ item }}</li>
              </BulletList>
            </template>
          </section>

          <!-- Tributo por tributo -->
          <section class="mb-8">
            <h2 id="impuestos" class="cu-block-title mb-3">Impuestos, uno por uno</h2>
            <VTable class="category-table cu-mobile-cards">
              <thead>
                <tr>
                  <th>Tributo</th>
                  <th>Esta categoría</th>
                  <th>Por qué</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="line in category.taxes" :key="line.concept">
                  <td>{{ line.concept }}</td>
                  <td data-label="Esta categoría" class="font-weight-bold">
                    {{ glueAmounts(line.value) }}
                  </td>
                  <td data-label="Por qué">
                    <ProseText class="mb-1" :text="glueAmounts(line.detail)" />
                    <a
                      v-if="line.source"
                      :href="line.source.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="category-link cu-link"
                    >
                      {{ line.source.label }}
                    </a>
                  </td>
                </tr>
              </tbody>
            </VTable>
          </section>

          <!-- Beneficios -->
          <section v-if="category.benefits.length" class="mb-8">
            <h2 id="beneficios" class="cu-block-title mb-3">Beneficios a los que podés acceder</h2>
            <VCard
              v-for="benefit in category.benefits"
              :key="benefit.title"
              variant="flat"
              class="benefit-card pa-4 mb-3"
            >
              <div class="d-flex align-center ga-2 mb-2">
                <VIcon size="small" color="success">mdi-check-decagram-outline</VIcon>
                <span class="text-subtitle-2 font-weight-bold">{{ benefit.title }}</span>
              </div>
              <ProseText
                class="text-body-2 text-grey-lighten-1 benefit-detail mb-2"
                :text="glueAmounts(benefit.detail)"
              />
              <a
                :href="benefit.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-caption category-link cu-link"
              >
                {{ benefit.norm }}
              </a>
            </VCard>
          </section>

          <!-- Cómo declararlo: el corazón de la página -->
          <section class="mb-8">
            <h2 id="declararlo" class="cu-block-title mb-2">
              Cómo declararlo para que te apliquen el beneficio
            </h2>
            <ProseText
              class="text-body-2 text-grey-lighten-1 section-intro mb-4"
              :text="glueAmounts(category.declare.intro)"
            />
            <StepList
              :steps="category.declare.steps.map(step => ({ title: step.name, text: step.text }))"
            />
            <VAlert
              v-if="category.declare.pitfalls.length"
              type="warning"
              variant="tonal"
              density="comfortable"
              class="mt-4"
              icon="mdi-alert-outline"
            >
              <p class="text-subtitle-2 font-weight-bold mb-2">
                Lo que te hace perder el beneficio
              </p>
              <BulletList class="mb-0">
                <!-- Varias advertencias citan una dirección larga: se parte en sus barras, no se corta. -->
                <li v-for="(pitfall, i) in category.declare.pitfalls" :key="i">
                  <BreakableText :text="glueAmounts(pitfall)" />
                </li>
              </BulletList>
            </VAlert>
          </section>

          <!-- Trámites ante otros organismos -->
          <section v-if="category.procedures?.length" class="mb-8">
            <h2 id="tramites" class="cu-block-title mb-3">Trámites antes de que te lo liberen</h2>
            <VCard
              v-for="proc in category.procedures"
              :key="proc.organism"
              variant="flat"
              class="procedure-card pa-4 mb-3"
            >
              <div class="d-flex align-center ga-2 mb-2">
                <VIcon size="small" color="info">mdi-file-document-check-outline</VIcon>
                <span class="text-subtitle-2 font-weight-bold">
                  {{ ORGANISM_LABEL[proc.organism] }}
                </span>
              </div>
              <div class="text-body-2 text-grey-lighten-1 procedure-line mb-2">
                <strong>Cuándo:</strong>
                <ProseText class="mb-0" :text="glueAmounts(proc.when)" />
              </div>
              <div class="text-body-2 text-grey-lighten-1 procedure-line mb-2">
                <strong>Cómo:</strong>
                <ProseText class="mb-0" :text="glueAmounts(proc.how)" />
              </div>
              <a
                :href="proc.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-caption category-link cu-link"
              >
                Sitio del organismo
              </a>
            </VCard>
          </section>

          <!-- Cosas a considerar -->
          <section v-if="category.considerations.length" class="mb-8">
            <h2 id="considerar" class="cu-block-title mb-3">Cosas a considerar</h2>
            <ul class="consideration-list">
              <li v-for="(item, i) in category.considerations" :key="i" class="mb-2">
                <ProseText class="mb-0" :text="glueAmounts(item)" />
              </li>
            </ul>
          </section>

          <!-- Calculadora, precargada con esta categoría -->
          <VCard class="cu-callout my-8 pa-6" variant="flat">
            <h2 id="calcular" class="cu-block-title mb-2">Calculá tu envío</h2>
            <p class="text-body-2 text-grey-lighten-1 mb-4 cta-text">
              La calculadora aplica el tratamiento de esta categoría y compara los dos regímenes
              postales para tu valor y tu peso.
            </p>
            <VBtn :to="calculatorLink" color="primary" variant="elevated" class="cu-cta-btn">
              <VIcon start>mdi-calculator-variant-outline</VIcon>
              Abrir la calculadora con {{ category.navLabel }}
            </VBtn>
          </VCard>

          <!-- FAQ -->
          <section v-if="category.faqs.length" class="mb-8">
            <h2 id="preguntas" class="cu-block-title mb-3">Preguntas frecuentes</h2>
            <VExpansionPanels variant="accordion" class="category-faq-panels">
              <VExpansionPanel v-for="(faq, i) in category.faqs" :key="i">
                <VExpansionPanelTitle class="font-weight-medium">{{ faq.q }}</VExpansionPanelTitle>
                <VExpansionPanelText>
                  <ProseText
                    class="text-body-2 text-grey-lighten-1 faq-answer mb-0"
                    :text="glueAmounts(faq.a)"
                  />
                </VExpansionPanelText>
              </VExpansionPanel>
            </VExpansionPanels>
          </section>

          <!-- Fuentes -->
          <VCard variant="flat" class="category-sources pa-5 mb-6">
            <h2 id="fuentes" class="cu-block-title mb-3">
              <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
              Fuentes
            </h2>
            <ul class="sources-list cu-sources-stack cu-links">
              <li v-for="(source, i) in category.sources" :key="i">
                <a :href="source.url" target="_blank" rel="noopener noreferrer">{{
                  source.label
                }}</a>
                <span v-if="source.note" class="source-note">
                  — <BreakableText :text="source.note"
                /></span>
              </li>
            </ul>
            <p class="text-caption text-grey mt-3 mb-0">
              Contrastado con las fuentes el {{ verifiedDisplay }}. Es información de referencia, no
              asesoramiento profesional: confirmá con la Dirección Nacional de Aduanas antes de
              comprar.
            </p>
          </VCard>

          <!-- Otras categorías -->
          <VCard variant="flat" class="related-links pa-5">
            <h2 id="otras-categorias" class="cu-block-title mb-3">Otras categorías</h2>
            <div class="d-flex flex-wrap ga-2">
              <VChip
                v-for="other in otherCategories"
                :key="other.slug"
                :to="localePath(`/importar/${other.slug}`)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                <VIcon start size="small">{{ other.icon }}</VIcon>
                {{ other.navLabel }}
              </VChip>
            </div>
          </VCard>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { FRANCHISE_ANNUAL_USD, MAX_WEIGHT_KG } from '~/utils/importRules'
import { IMPORT_CATEGORIES, getImportCategory, type RegimeOutcome } from '~/utils/importCategories'
import { listingSections } from '~/utils/listingSections'
import { glueAmounts } from '~/utils/ogCardText'

// Slug desconocido → 404 sin render parcial. El guard extraído por Nuxt carga
// el catálogo sólo al validar esta ruta, no al abrir cualquier página del sitio.
definePageMeta({
  validate: async route => {
    const catalogue = await import('~/utils/importCategories')
    return catalogue.importCategorySlugs().includes(String(route.params.categoria ?? ''))
  },
})

const localePath = useLocalePath()
const route = useRoute()
const { locale } = useI18n()

const slug = computed(() => String(route.params.categoria ?? ''))
const category = computed(() => getImportCategory(slug.value))

// Cinturón y tiradores: `validate` ya 404ea, pero el setup también, para que el template nunca
// renderice una categoría indefinida.
if (!category.value) {
  throw createError({ statusCode: 404, statusMessage: 'Categoría no encontrada' })
}

const ORGANISM_LABEL: Record<string, string> = {
  MSP: 'MSP — Ministerio de Salud Pública',
  URSEC: 'URSEC (vía VUCE)',
  MGAP: 'MGAP — Ganadería, Agricultura y Pesca',
  SMA: 'Servicio de Material y Armamento (Ejército)',
}

const TONE_COLOR: Record<RegimeOutcome['tone'], string> = {
  good: 'success',
  warn: 'warning',
  bad: 'error',
}

const TONE_ICON: Record<RegimeOutcome['tone'], string> = {
  good: 'mdi-check-circle-outline',
  warn: 'mdi-alert-circle-outline',
  bad: 'mdi-close-circle-outline',
}

const regimeRows = computed(() => {
  const c = category.value
  if (!c) return []
  return [
    { key: 'franquicia', label: 'Con franquicia anual', outcome: c.regimes.franquicia },
    { key: 'prestacion', label: 'Prestación única', outcome: c.regimes.prestacionUnica },
    { key: 'general', label: 'Régimen general', outcome: c.regimes.general },
  ]
})

const sections = computed(() => {
  const c = category.value
  if (!c) return []
  const benefits = c.benefits.length
  return listingSections([
    {
      href: '#cuanto-paga',
      label: 'Cuánto paga',
      icon: 'mdi-cash-multiple',
      note: `Con franquicia: ${glueAmounts(c.regimes.franquicia.verdict)}`,
    },
    {
      href: '#que-entra',
      label: 'Qué entra',
      icon: c.icon,
      note: `Qué cuenta como ${c.navLabel}`,
    },
    {
      href: '#impuestos',
      label: 'Impuestos',
      icon: 'mdi-percent-outline',
      note: 'Uno por uno, y por qué',
    },
    c.benefits.length && {
      href: '#beneficios',
      label: 'Beneficios',
      icon: 'mdi-gift-outline',
      note: `${benefits} ${benefits === 1 ? 'al que podés' : 'a los que podés'} acceder`,
    },
    {
      href: '#declararlo',
      label: 'Cómo declararlo',
      icon: 'mdi-file-sign',
      note: 'Paso a paso, y lo que hace perder el beneficio',
    },
    c.procedures?.length && {
      href: '#tramites',
      label: 'Trámites',
      icon: 'mdi-file-document-check-outline',
      note: c.procedures.map(item => item.organism).join(', '),
    },
    c.considerations.length && {
      href: '#considerar',
      label: 'A considerar',
      icon: 'mdi-clipboard-check-outline',
      note: 'Antes de comprar',
    },
    {
      href: '#calcular',
      label: 'Calculadora',
      icon: 'mdi-calculator-variant-outline',
      note: 'Con tu valor y tu peso',
    },
    c.faqs.length && { href: '#preguntas', label: 'Preguntas', icon: 'mdi-help-circle-outline' },
    { href: '#fuentes', label: 'Fuentes', icon: 'mdi-link-variant' },
    {
      href: '#otras-categorias',
      label: 'Otras categorías',
      icon: 'mdi-swap-horizontal',
    },
  ])
})

const otherCategories = computed(() => IMPORT_CATEGORIES.filter(c => c.slug !== slug.value))

// La calculadora acepta `?tipo=` y precarga la categoría. Se pasa como objeto: `localePath` con la
// query pegada en el string la deja tal cual en rutas con prefijo de idioma.
const calculatorLink = computed(() => ({
  path: localePath('/herramientas/calculadora-impuestos-importacion'),
  query: { tipo: category.value?.productTypeId },
}))

const canonicalUrl = computed(() => `https://cambio-uruguay.com/importar/${slug.value}`)

/** Una fecha YYYY-MM-DD en el idioma de la página, sin correrse de día. */
function displayDate(iso: string): string {
  return new Date(iso).toLocaleDateString(dateLocale(locale.value), {
    timeZone: siteTimeZone(iso),
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** «a», «a y b», «a, b y c». */
function joinTopics(topics: string[]): string {
  return topics.length < 2
    ? (topics[0] ?? '')
    : `${topics.slice(0, -1).join(', ')} y ${topics.at(-1)}`
}

// Una ficha con una corrección parcial (`revised`) publica las dos fechas: la del contraste entero
// y la de lo que se volvió a leer. La plantilla le pone el punto final. Una ficha sin `revised`
// imprime exactamente lo mismo que antes.
const verifiedDisplay = computed(() => {
  const c = category.value
  if (!c) return ''
  const verified = displayDate(c.verifiedAt)
  if (!c.revised) return verified
  return `${verified}. El ${displayDate(c.revised.at)} se actualizó, contra la norma vigente, lo que dice sobre ${joinTopics(c.revised.topics)}`
})

defineOgImageComponent('Cambio', {
  title: () => category.value?.title ?? 'Importar a Uruguay',
  subtitle: () => category.value?.description ?? '',
  tag: 'IMPORTAR',
})

useSeoMeta({
  title: () => `${category.value?.title ?? 'Importar'} | Cambio Uruguay`,
  description: () => category.value?.description ?? '',
  ogTitle: () => category.value?.title ?? 'Importar a Uruguay',
  ogDescription: () => category.value?.description ?? '',
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => category.value?.title ?? 'Importar a Uruguay',
  twitterDescription: () => category.value?.description ?? '',
})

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
              headline: category.value?.title,
              description: category.value?.description,
              image: `https://cambio-uruguay.com/__og-image__/image/importar/${slug.value}/og.png`,
              datePublished: category.value?.verifiedAt,
              dateModified: category.value?.revised?.at ?? category.value?.verifiedAt,
              inLanguage: 'es-UY',
              mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl.value },
              speakable: {
                '@type': 'SpeakableSpecification',
                cssSelector: ['.category-lead', '.regime-verdict'],
              },
              author: {
                '@type': 'Person',
                name: 'Eduardo Airaudo',
                url: 'https://www.linkedin.com/in/eduardo-airaudo/',
              },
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
                  name: 'Importar por categoría',
                  item: 'https://cambio-uruguay.com/importar',
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: category.value?.title,
                  item: canonicalUrl.value,
                },
              ],
            },
            ...(category.value?.declare.steps.length
              ? [
                  {
                    '@type': 'HowTo',
                    name: `Cómo declarar ${category.value.navLabel} al importar a Uruguay`,
                    description: category.value.declare.intro,
                    step: category.value.declare.steps.map((s, i) => ({
                      '@type': 'HowToStep',
                      position: i + 1,
                      name: s.name,
                      text: s.text,
                    })),
                  },
                ]
              : []),
            ...(category.value?.faqs.length
              ? [
                  {
                    '@type': 'FAQPage',
                    mainEntity: category.value.faqs.map(f => ({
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
.category-lead,
.section-intro,
.regime-detail,
.benefit-detail,
.procedure-line,
.faq-answer,
.cta-text {
  line-height: 1.7;
}

/* Los tres caminos, uno al lado del otro en desktop y apilados en el teléfono. */
.regime-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: 1fr;
}

@media (min-width: 700px) {
  .regime-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

.regime-card {
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.regime-good {
  border-color: rgba(var(--v-theme-success), 0.45);
}

.regime-warn {
  border-color: rgba(var(--v-theme-warning), 0.45);
}

.regime-bad {
  border-color: rgba(var(--v-theme-error), 0.4);
}

.benefit-card,
.procedure-card,
.category-sources,
.related-links {
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.category-table th,
.category-table td {
  vertical-align: top;
}

.category-table tbody td:first-child {
  font-weight: 600;
  white-space: nowrap;
}

.consideration-list {
  padding-left: 1.1rem;
  line-height: 1.7;
  margin: 0;
}

.sources-list {
  line-height: 1.7;
}

.sources-list a:hover,
.category-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}

.source-note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-weight: 400;
}

/* El título de la pregunta se apretaba en varias líneas (line-height de Vuetify). */
.category-faq-panels :deep(.v-expansion-panel-title) {
  line-height: 1.5;
  padding-top: 0.85rem;
  padding-bottom: 0.85rem;
  min-height: 3.25rem;
}
</style>
