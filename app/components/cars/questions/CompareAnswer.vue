<!--
  The answer to «¿este o aquel?»: the comparator's own verdict and table for those models, at the year
  they have in common. Changing the year, the money or the version is the comparator's job.
-->
<template>
  <div class="cu-compare-keys">
    <PageSection title="En qué gana cada uno" :intro="lead">
      <CarsCompareVerdicts
        :columns="page.comparison.columns"
        :names="result.names"
        :points="result.points"
        :verdicts="result.verdicts"
        :mode="result.mode"
        :year="result.year"
        :budget="result.budget"
        @variant="openVariant"
      />
      <VBtn color="primary" class="cu-cta-btn" :to="comparator">
        Comparar con otro año o presupuesto
      </VBtn>
    </PageSection>

    <PageSection title="Todo lado a lado">
      <CarsCompareEvidenceTable
        :columns="page.comparison.columns"
        :names="result.names"
        :groups="result.groups"
        :only-diff="false"
      />
      <template #note>
        Precios pedidos en avisos vigentes, sin los que declaran deuda, choque o papeles. Cuánto
        falla cada modelo no lo publica nadie en Uruguay.
      </template>
    </PageSection>

    <PageSection title="Los precios de cada uno">
      <RowList>
        <RowItem
          v-for="column in page.comparison.columns"
          :key="column.slug"
          :to="localePath(carMarketPath(column.slug))"
        >
          {{ column.brand }} {{ column.model }} usado: precio por año y versión
        </RowItem>
      </RowList>
    </PageSection>
  </div>
</template>

<script setup lang="ts">
import { CAR_ADVISOR_DEFAULT_KM } from '~/utils/carAdvisor'
import { CAR_COMPARE_PATH, compareCars } from '~/utils/carCompare'
import { carCompareQuestionLink, type CarQuestionCompareResponse } from '~/utils/carQuestions'
import { carMarketPath, formatCarKm } from '~/utils/cars'

const props = defineProps<{ page: CarQuestionCompareResponse }>()
const localePath = useLocalePath()

const result = computed(() =>
  compareCars(props.page.comparison, {
    picks: [],
    year: null,
    budget: null,
    kmYear: CAR_ADVISOR_DEFAULT_KM,
  })
)
const lead = computed(
  () =>
    `Por un ${result.value.year} y ${formatCarKm(result.value.kmYear)} por año, frente a los otros. Lo que queda parejo no cuenta.`
)
const slugs = computed(() => props.page.comparison.columns.map(column => column.slug))
const comparator = computed(() => localePath(carCompareQuestionLink(slugs.value)))

/** Another version of one model is another comparison: it opens in the comparator. */
function openVariant(index: number, token: string) {
  const models = slugs.value.map((slug, position) =>
    position === index ? `${slug}~${token}` : slug
  )
  return navigateTo(localePath({ path: CAR_COMPARE_PATH, query: { modelos: models.join(',') } }))
}
</script>
