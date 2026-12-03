<template>
  <div v-if="term" class="term-page">
    <VContainer>
      <VRow justify="center">
        <VCol cols="12" md="9" lg="8">
          <!-- Breadcrumb -->
          <div class="mb-4">
            <VBtn :to="localePath('/glosario')" variant="text" size="small" class="cu-btn-flush">
              <VIcon start size="small">mdi-arrow-left</VIcon>
              Glosario
            </VBtn>
          </div>

          <!-- Header -->
          <header class="mb-5">
            <VChip class="mb-3" color="primary" size="small" variant="tonal">
              {{ categoryLabel }}
            </VChip>
            <h1 class="text-h4 text-md-h3 font-weight-bold mb-3">{{ term.term }}</h1>
            <p class="text-body-1 text-grey-lighten-1 term-lead">{{ term.short }}</p>
          </header>

          <!-- Cuando el término es un indicador con página propia, el VALOR de hoy vive allá y
               esta página sólo lo explica. El enlace va arriba y grande: es lo que la mitad de
               los que llegan a "qué es la UR" quieren en realidad. -->
          <VCard v-if="indicator" variant="tonal" color="primary" class="value-box pa-4 mb-5">
            <div class="d-flex flex-wrap align-center justify-space-between ga-3">
              <p class="text-body-2 mb-0 value-box__text">
                Esta página explica qué es la {{ indicator.abbr }}. Su valor de hoy, actualizado con
                la fuente oficial, está en la página del indicador.
              </p>
              <VBtn
                :to="localePath(`/indicadores/${indicator.slug}`)"
                color="primary"
                variant="elevated"
                data-cta="glosario-ver-valor"
              >
                <VIcon start>mdi-chart-line</VIcon>
                Ver el valor de hoy
              </VBtn>
            </div>
          </VCard>

          <VDivider class="mb-5" />

          <!-- Definition -->
          <article class="term-article">
            <h2 class="text-h6 font-weight-bold mb-3">Definición</h2>
            <p class="text-body-1 text-grey-lighten-1 term-prose">{{ term.body }}</p>
            <p v-if="term.page" class="text-body-1 text-grey-lighten-1 term-prose term-page-link">
              {{ term.page.text }}
              <NuxtLink :to="localePath(term.page.to)" data-cta="glosario-pagina-propia">{{
                term.page.label
              }}</NuxtLink
              >.
            </p>

            <VCard v-if="term.example" variant="flat" class="example-box pa-4 my-5">
              <div class="text-overline text-primary mb-1">Ejemplo</div>
              <p class="text-body-2 mb-0">{{ term.example }}</p>
            </VCard>
          </article>

          <!-- Related terms -->
          <VCard v-if="related.length" variant="flat" class="related-box pa-5 mt-6">
            <h2 class="text-subtitle-1 font-weight-bold mb-3">Términos relacionados</h2>
            <div class="d-flex flex-wrap ga-2">
              <VChip
                v-for="rel in related"
                :key="rel.slug"
                :to="localePath(`/glosario/${rel.slug}`)"
                color="primary"
                variant="tonal"
                size="small"
                link
              >
                {{ rel.term }}
              </VChip>
            </div>
          </VCard>

          <!-- CTA -->
          <VCard class="cta-term my-8 pa-6 text-center" variant="flat">
            <h2 class="text-h6 font-weight-bold mb-2 text-white">Aplicá lo que aprendiste</h2>
            <p class="text-body-2 text-grey-lighten-1 mb-4">
              Compará la cotización del dólar en más de 40 casas de cambio o usá nuestras
              calculadoras.
            </p>
            <div class="d-flex justify-center flex-wrap ga-2 cu-actions">
              <VBtn :to="localePath('/')" color="primary" variant="elevated">
                <VIcon start>mdi-chart-line</VIcon>
                Ver cotizaciones
              </VBtn>
              <VBtn :to="localePath('/herramientas')" color="secondary" variant="tonal">
                <VIcon start>mdi-tools</VIcon>
                Herramientas
              </VBtn>
            </div>
          </VCard>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getTerm, relatedTerms, GLOSSARY_CATEGORIES } from '~/utils/glossary'
import { indicatorFromSlug } from '~/utils/indicators'

definePageMeta({
  validate: async route => {
    const catalogue = await import('~/utils/glossary')
    return catalogue.glossarySlugs().includes(String(route.params.termino ?? ''))
  },
})

const localePath = useLocalePath()
const route = useRoute()

const slug = computed(() => String(route.params.termino ?? ''))
const term = computed(() => getTerm(slug.value))

if (!term.value) {
  throw createError({ statusCode: 404, statusMessage: 'Término no encontrado' })
}

const related = computed(() => (term.value ? relatedTerms(term.value) : []))
const categoryLabel = computed(() => (term.value ? GLOSSARY_CATEGORIES[term.value.category] : ''))
const canonicalUrl = computed(() => `https://cambio-uruguay.com/glosario/${slug.value}`)

// El indicador que comparte slug con este término (UI, UR, BPC), si existe. Tres URLs propias se
// disputaban "unidad reajustable": /indicadores/unidad-reajustable ("Valor de la UR hoy"),
// /guias/ui-ur-bpc-diferencias ("qué son y en qué se diferencian") y esta. El reparto: el
// indicador es dueño del VALOR y del DefinedTerm; la guía, de la comparación; el glosario, de la
// definición a secas — con un título que no dice "valor" ni "hoy" y un enlace grande al valor.
// `tests/unit/seoContract.test.ts` lo fija de los dos lados.
const indicator = computed(() => indicatorFromSlug(slug.value))

const pageTitle = computed(() =>
  indicator.value
    ? `Qué es la ${term.value?.term ?? ''}`
    : `${term.value?.term ?? 'Glosario'}: qué es y definición`
)

defineOgImageComponent('Cambio', {
  title: () => term.value?.term ?? 'Glosario',
  subtitle: () => term.value?.short ?? '',
  tag: 'GLOSARIO',
})

useSeoMeta({
  title: () => `${pageTitle.value} | Cambio Uruguay`,
  description: () => term.value?.short ?? '',
  ogTitle: () => pageTitle.value,
  ogDescription: () => term.value?.short ?? '',
  ogType: 'article',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => term.value?.term ?? 'Glosario',
  twitterDescription: () => term.value?.short ?? '',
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
            // El DefinedTerm lo emite UNA sola página por concepto. Cuando hay un indicador con el
            // mismo slug, el dueño es /indicadores/<slug> y acá va un WebPage que lo señala.
            indicator.value
              ? {
                  '@type': 'WebPage',
                  url: canonicalUrl.value,
                  name: pageTitle.value,
                  description: term.value?.short,
                  inLanguage: 'es-UY',
                  isPartOf: { '@id': 'https://cambio-uruguay.com/#website' },
                  significantLink: `https://cambio-uruguay.com/indicadores/${indicator.value.slug}`,
                }
              : {
                  '@type': 'DefinedTerm',
                  name: term.value?.term,
                  description: term.value?.body,
                  inDefinedTermSet: {
                    '@type': 'DefinedTermSet',
                    name: 'Glosario financiero de Cambio Uruguay',
                    url: 'https://cambio-uruguay.com/glosario',
                  },
                  url: canonicalUrl.value,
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
                  name: 'Glosario',
                  item: 'https://cambio-uruguay.com/glosario',
                },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: term.value?.term,
                  item: canonicalUrl.value,
                },
              ],
            },
          ],
        })
      ),
    },
  ],
})
</script>

<style scoped>
.term-lead {
  line-height: 1.7;
  font-size: 1.05rem;
}
.term-prose {
  line-height: 1.8;
}
.term-page-link {
  margin-top: 1rem;
}
.example-box {
  background: rgba(33, 150, 243, 0.08);
  border: 1px solid rgba(33, 150, 243, 0.24);
  border-radius: 12px;
}
/* The primary "Ejemplo" overline sits on the pale-blue example card; in light
   mode #1976d2 on that tint is only 3.95:1. Darken it to clear AA. */
.v-theme--light .example-box .text-overline {
  color: #0d47a1 !important;
}
.value-box {
  border-radius: 12px;
}
.value-box__text {
  flex: 1 1 260px;
  margin-top: 0;
  line-height: 1.6;
}
.related-box {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
}
.cta-term {
  background: rgba(33, 150, 243, 0.1);
  border: 1px solid rgba(33, 150, 243, 0.28);
  border-radius: 12px;
}
</style>
