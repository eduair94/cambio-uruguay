<template>
  <ContentPage :page="DRUNK_DRIVING_PAGE">
    <template #lead>
      El límite es <strong>0,0 gramos por litro</strong> para todos los conductores. Si la
      espirometría da positivo te retienen la libreta en el control, pagás una multa de
      <strong>UR&nbsp;{{ fineUr }}</strong> igual en todo el país y quedás sin manejar entre 6 y 12
      meses la primera vez, según cuánto marcó. Y la libreta no vuelve hasta que la multa esté
      pagada entera.
    </template>
    <template #after>
      <KeyNote icon="mdi-cash" label="El número que buscabas">
        <template v-if="finePesosDisplay">
          UR&nbsp;{{ fineUr }} son unos <strong>$&nbsp;{{ finePesosDisplay }}</strong> con la Unidad
          Reajustable de hoy. Esa multa no tiene descuento por pagar rápido ni rebaja departamental,
          y aunque la financies la libreta sigue suspendida hasta la última cuota.
        </template>
        <template v-else>
          UR&nbsp;{{ fineUr }}, sin descuento por pagar rápido ni rebaja departamental, y aunque la
          financies la libreta sigue suspendida hasta la última cuota.
        </template>
      </KeyNote>
    </template>

    <PageSection
      id="suspension"
      title="Cuántos meses sin libreta, según lo que marcó"
      intro="La ley dice «entre seis meses y un año» la primera vez; el Decreto 303/023 lo gradúa por concentración. Negarse al examen cae en el tramo más alto."
    >
      <FactTable :headers="BAND_HEADERS" :items="SUSPENSION_BANDS">
        <template #item.firstMonths="{ value }">{{ value }} meses</template>
        <template #item.repeatMonths="{ value }">{{ value }} meses</template>
      </FactTable>
      <template #note>
        En la segunda reincidencia la tabla fija {{ secondRepeatMonths }} meses, y con otra más la
        ley permite cancelar la libreta. Todos los plazos se estiran hasta que la multa esté pagada.
        <a :href="sourceUrl(2)" target="_blank" rel="noopener noreferrer"
          >Decreto 303/023, artículo 4</a
        >.
      </template>
    </PageSection>

    <PageSection
      id="reglas"
      title="Las seis reglas que conviene saber antes"
      intro="Cada una lleva la frase textual de la norma que la dice."
    >
      <VRow>
        <VCol v-for="rule in DRUNK_DRIVING_RULES" :key="rule.id" cols="12" md="6">
          <NormCard
            :headline="rule.headline"
            :detail="rule.detail"
            :quote="rule.quote"
            :article="rule.article"
            :url="sourceUrl(rule.sourceIndex)"
          />
        </VCol>
      </VRow>
    </PageSection>

    <PageSection
      id="analisis-de-sangre"
      :title="`Si no estás de acuerdo: el análisis de sangre, en ${bloodWindowHours} horas`"
      intro="El Decreto 285/016 te da derecho a confirmar o corregir la espirometría con un examen de alcoholemia. El plazo es corto y no se recupera."
    >
      <StepList :steps="BLOOD_TEST_STEPS.map(step => step.text)" />
      <template #note>
        <a :href="sourceUrl(5)" target="_blank" rel="noopener noreferrer"
          >Decreto 285/016, artículos 2 a 5</a
        >
      </template>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { ExchangeRate } from '~/types/api'
import {
  BLOOD_TEST_STEPS,
  BLOOD_TEST_WINDOW_HOURS as bloodWindowHours,
  DRUNK_DRIVING_FINE_UR as fineUr,
  DRUNK_DRIVING_PAGE,
  DRUNK_DRIVING_RULES,
  DRUNK_DRIVING_SECOND_REPEAT_MONTHS as secondRepeatMonths,
  DRUNK_DRIVING_SOURCES,
  SUSPENSION_BANDS,
  finePesos,
} from '~/utils/drunkDriving'
import { currentIndicatorValue, indicatorFromSlug } from '~/utils/indicators'

const { getProcessedExchangeData } = useApiService()

const BAND_HEADERS = [
  { key: 'label', title: 'Resultado', lead: false },
  { key: 'firstMonths', title: 'Primera vez' },
  { key: 'repeatMonths', title: 'Reincidencia' },
]

const sourceUrl = (index: number) => DRUNK_DRIVING_SOURCES[index]?.url

// La UR del día, de la misma API que /indicadores; sin ella la página muestra sólo las UR.
const { data: urValue } = await useAsyncData('alcohol-volante-ur', async () => {
  const indicator = indicatorFromSlug('unidad-reajustable')
  if (!indicator) return null
  const result = await getProcessedExchangeData('')
  const rows = (result?.exchangeData ?? []) as ExchangeRate[]
  return currentIndicatorValue(rows, indicator)
})

const finePesosDisplay = computed(() => {
  const pesos = finePesos(fineUr, urValue.value)
  return pesos === null ? null : pesos.toLocaleString('es-UY', { maximumFractionDigits: 0 })
})
</script>
