<!-- The buying questions that repeat, each on its own page (docs/app/PREGUNTAS_AUTOS.md). -->
<template>
  <VContainer class="py-6 py-md-10">
    <VBreadcrumbs :items="breadcrumbs" class="px-0 mb-2" />
    <PageHead :title="CAR_QUESTIONS_HUB.h1" align="start" class="mb-6 mb-md-8">
      <template #share><ShareButtons corner :url="canonicalUrl" /></template>
      Lo que más se pregunta antes de comprar un usado en Uruguay, contestado con los avisos de hoy:
      cuántos cumplen, qué modelos son, cuánto piden y qué cambia si aflojás un requisito.
      <template v-if="data?.analyzedAt" #after>
        <p class="text-body-2 text-medium-emphasis mb-0">
          Avisos del {{ formatCarDate(data.analyzedAt) }}.
        </p>
      </template>
    </PageHead>

    <VAlert v-if="empty" type="info" variant="outlined" class="cu-gap-below">
      Las respuestas se están actualizando. Mientras tanto podés buscar en el
      <NuxtLink :to="localePath(CARS_PATH)">directorio de autos usados</NuxtLink>.
    </VAlert>
    <PageSection
      v-if="data?.searches.length"
      title="Busco un auto que…"
      intro="Por caja, combustible, presupuesto y año."
    >
      <CarsQuestionsLinks :links="data.searches" />
    </PageSection>
    <PageSection
      v-if="data?.compares.length"
      title="¿Este o aquel?"
      intro="Modelos que se dudan juntos, con las mismas cuentas de los dos lados."
    >
      <CarsQuestionsLinks :links="data.compares" />
    </PageSection>

    <PageNextSteps :links="CAR_QUESTIONS_HUB_NEXT" class="cu-gap-below" />
    <AssistantCta topic="autos" />
  </VContainer>
</template>

<script setup lang="ts">
import {
  CAR_QUESTIONS_HUB,
  CAR_QUESTIONS_HUB_NEXT,
  CAR_QUESTIONS_PATH,
  type CarQuestionsIndexResponse,
} from '~/utils/carQuestions'
import { CARS_PATH, formatCarDate } from '~/utils/cars'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

const localePath = useLocalePath()
const { data } = await useAsyncData('car-questions', () =>
  $fetch<CarQuestionsIndexResponse>('/api/cars/questions')
)
const empty = computed(() => !data.value?.searches.length && !data.value?.compares.length)
if (import.meta.server && empty.value)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'

const breadcrumbs = computed(() => [
  { title: 'Autos usados', to: localePath(CARS_PATH) },
  { title: 'Preguntas' },
])
const { canonicalUrl } = usePageSeo(() => ({
  path: CAR_QUESTIONS_PATH,
  title: CAR_QUESTIONS_HUB.title,
  description: CAR_QUESTIONS_HUB.description,
  crumb: 'Preguntas',
  parents: [{ label: 'Autos usados', path: CARS_PATH }],
  type: 'website' as const,
  // Sin preguntas todavía no hay nada que ofrecerle a Google.
  robots: empty.value ? 'noindex, follow' : ROBOTS_INDEXABLE,
}))
</script>
