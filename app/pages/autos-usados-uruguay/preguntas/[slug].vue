<!--
  One buying question with today's answer (docs/app/PREGUNTAS_AUTOS.md). The questions repeat on
  r/AutosUy and in Google searches; the page never quotes the thread or the person.
-->
<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs :items="breadcrumbs" class="px-0 mb-2" />
    <PageHead :title="heading" align="start" class="mb-6 mb-md-8">
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      {{ answer }}
      <template #after>
        <p class="text-body-2 text-medium-emphasis mb-0">
          Con los avisos de Mercado Libre, Facebook Marketplace y webs de automotoras del
          {{ formatCarDate(page.analyzedAt) }}. Son precios pedidos.
        </p>
      </template>
    </PageHead>

    <CarsQuestionsSearchAnswer v-if="page.kind === 'search'" :page="page" />
    <CarsQuestionsCompareAnswer v-else :page="page" />

    <PageSection v-if="page.related.length" title="Otras preguntas" class="cu-gap-above">
      <CarsQuestionsLinks :links="page.related" />
    </PageSection>
    <PageNextSteps :links="CAR_QUESTION_NEXT" title="Antes de señar" class="cu-gap-below" />
    <AssistantCta topic="autos" :filters="filters" />
  </VContainer>
</template>

<script setup lang="ts">
import {
  CAR_QUESTION_NEXT,
  CAR_QUESTIONS_PATH,
  carCompareQuestionAnswer,
  carCompareQuestionDescription,
  carCompareQuestionHeading,
  carCompareQuestionTitle,
  carQuestionAnswer,
  carQuestionCompareNames,
  carQuestionDescription,
  carQuestionFilters,
  carQuestionHeading,
  carQuestionPath,
  carQuestionTitle,
  type CarQuestionResponse,
} from '~/utils/carQuestions'
import { CARS_PATH, formatCarDate } from '~/utils/cars'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Sólo en español: el texto se arma en español, como en las páginas por presupuesto.
defineI18nRoute({ locales: ['es'] })
definePageMeta({
  validate: async route => {
    const questions = await import('~/utils/carQuestions')
    return questions.carQuestionSlugValid(route.params.slug)
  },
})

const route = useRoute()
const localePath = useLocalePath()
const slug = computed(() => String(route.params.slug))

const { data, error } = await useAsyncData(
  () => `car-question-${slug.value}`,
  () => $fetch<CarQuestionResponse>(`/api/cars/questions/${slug.value}`)
)
if (error.value || !data.value)
  throw createError({
    statusCode: error.value?.statusCode === 404 ? 404 : 503,
    statusMessage: 'Question not available',
    fatal: true,
  })
const page = computed(() => data.value!)

const names = computed(() =>
  page.value.kind === 'compare' ? carQuestionCompareNames(page.value.comparison.columns) : []
)
const heading = computed(() =>
  page.value.kind === 'compare'
    ? carCompareQuestionHeading(names.value)
    : carQuestionHeading(page.value.criteria, page.value.modelName)
)
const answer = computed(() =>
  page.value.kind === 'compare'
    ? carCompareQuestionAnswer(page.value.comparison)
    : carQuestionAnswer(page.value)
)
const filters = computed(() =>
  page.value.kind === 'compare'
    ? names.value
    : carQuestionFilters(page.value.criteria, page.value.modelName)
)

const breadcrumbs = computed(() => [
  { title: 'Autos usados', to: localePath(CARS_PATH) },
  { title: 'Preguntas', to: localePath(CAR_QUESTIONS_PATH) },
  { title: heading.value },
])

const { canonicalUrl } = usePageSeo(() => ({
  path: carQuestionPath(slug.value),
  title:
    page.value.kind === 'compare'
      ? carCompareQuestionTitle(page.value.comparison.columns)
      : carQuestionTitle(page.value.criteria, page.value.modelName),
  description:
    page.value.kind === 'compare'
      ? carCompareQuestionDescription(names.value)
      : carQuestionDescription(page.value),
  crumb: heading.value,
  parents: [
    { label: 'Autos usados', path: CARS_PATH },
    { label: 'Preguntas', path: CAR_QUESTIONS_PATH },
  ],
  type: 'website',
  // Con pocos avisos la página existe pero no contesta: no se ofrece a Google.
  robots: page.value.indexable ? ROBOTS_INDEXABLE : 'noindex, follow',
}))
</script>
