<!--
  The answer to «busco un auto con estos requisitos»: what there is today that meets all of them, by
  model, and what one looser requirement would add. Every figure comes calculated from
  /api/cars/questions/<slug>.
-->
<template>
  <div>
    <StatRow v-if="summary.total" :stats="stats" class="cu-gap-below" />

    <PageSection
      v-if="summary.models.length"
      title="Qué modelos hay"
      intro="Los que tienen tres avisos o más que cumplen, el de más oferta primero."
    >
      <FactTable
        :headers="MODEL_HEADERS"
        :items="summary.models"
        caption="Modelos con avisos que cumplen los requisitos"
      >
        <template #item.model="{ item }">
          <!-- Sin página propia, el modelo lleva a sus avisos: como texto suelto la gente lo tocaba
               y no pasaba nada (Clarity, 28/12/2026). -->
          <NuxtLink
            :to="
              item.hasPage
                ? localePath(carMarketPath(item.marketSlug))
                : directory({ ...page.criteria, model: item.marketSlug })
            "
          >
            {{ item.brand }} {{ item.model }}
          </NuxtLink>
        </template>
        <template #item.adverts="{ item }">
          <NuxtLink
            :to="directory({ ...page.criteria, model: item.marketSlug })"
            :aria-label="`${carQuestionAdverts(item.adverts)} de ${item.brand} ${item.model}`"
          >
            {{ item.adverts }}
          </NuxtLink>
        </template>
        <template #item.medianUsd="{ item }">{{ formatCarUsd(item.medianUsd) }}</template>
        <template #item.years="{ item }">
          {{ item.yearFrom === item.yearTo ? item.yearFrom : `${item.yearFrom} a ${item.yearTo}` }}
        </template>
        <template #item.medianKm="{ item }">{{ km(item.medianKm) }}</template>
        <template #item.economy="{ item }">
          {{ economy(item.litersPer100Km) }}
          <CarsEconomyUnitSwitch v-if="item.litersPer100Km !== null" icon-only />
        </template>
        <template #item.parts="{ item }">{{ carQuestionParts(item.partsIndex) ?? '—' }}</template>
      </FactTable>
      <template #note>
        Precio y kilómetros del medio: la mitad de los avisos está por debajo y la otra mitad, por
        encima. El consumo es el del modelo y los repuestos se comparan con el modelo típico. Para
        puntuarlos según tu uso, está
        <NuxtLink :to="localePath(CAR_ADVISOR_PATH)">el asesor de compra</NuxtLink>.
      </template>
    </PageSection>

    <PageSection
      v-if="summary.years.length"
      title="Cuánto sale según el año"
      intro="Los años con dos avisos o más que cumplen."
    >
      <FactTable :headers="YEAR_HEADERS" :items="summary.years" caption="Precio pedido por año">
        <template #item.medianUsd="{ item }">{{ formatCarUsd(item.medianUsd) }}</template>
        <template #item.medianKm="{ item }">{{ km(item.medianKm) }}</template>
      </FactTable>
    </PageSection>

    <PageSection v-if="page.listings.length" title="Avisos que cumplen hoy">
      <div class="cu-listing-grid">
        <CarsListingCard v-for="car in page.listings" :key="car.key" :car="car" />
      </div>
      <VBtn color="primary" class="cu-cta-btn" :to="directory(page.criteria)">
        Ver todos en el directorio
      </VBtn>
      <template #note>
        No están los que declaran deuda, choque o papeles pendientes, ni los que no dicen en qué
        moneda está el precio.
      </template>
    </PageSection>

    <PageSection
      v-if="summary.relaxations.length"
      title="Si aflojás un requisito"
      intro="Cuántos avisos aparecen con ese único cambio y todo lo demás igual."
    >
      <RowList>
        <RowItem
          v-for="option in summary.relaxations"
          :key="option.key"
          :to="directory(relaxedCriteria(page.criteria, option))"
        >
          {{ carQuestionRelaxLabel(option, page.criteria) }}: {{ carQuestionAdverts(option.total) }}
        </RowItem>
      </RowList>
    </PageSection>

    <FaqSection v-if="faq.length" :items="faq" heading="Preguntas frecuentes" />
  </div>
</template>

<script setup lang="ts">
import { CAR_ADVISOR_PATH } from '~/utils/carAdvisorFigures'
import { CAR_ECONOMY_UNIT_LABELS, formatEconomyNumber } from '~/utils/carEconomyUnits'
import {
  carQuestionAdverts,
  carQuestionDirectoryQuery,
  carQuestionFaq,
  carQuestionParts,
  carQuestionRelaxLabel,
  relaxedCriteria,
  type CarQuestionCriteria,
  type CarQuestionSearchResponse,
} from '~/utils/carQuestions'
import { CARS_PATH, carMarketPath, formatCarKm, formatCarUsd } from '~/utils/cars'

const props = defineProps<{ page: CarQuestionSearchResponse }>()

const MODEL_HEADERS = [
  { key: 'model', title: 'Modelo' },
  { key: 'adverts', title: 'Avisos', align: 'end' },
  { key: 'medianUsd', title: 'Precio', align: 'end' },
  { key: 'years', title: 'Años', align: 'end' },
  { key: 'medianKm', title: 'Kilómetros', align: 'end' },
  { key: 'economy', title: 'Consumo', align: 'end' },
  { key: 'parts', title: 'Repuestos', align: 'end' },
] as const
const YEAR_HEADERS = [
  { key: 'year', title: 'Año' },
  { key: 'adverts', title: 'Avisos', align: 'end' },
  { key: 'medianUsd', title: 'Precio', align: 'end' },
  { key: 'medianKm', title: 'Kilómetros', align: 'end' },
] as const

const localePath = useLocalePath()
const { unit } = useCarEconomyUnit()
const summary = computed(() => props.page.summary)
const faq = computed(() => carQuestionFaq(props.page))
const stats = computed(() => [
  { label: 'Cumplen todo', value: carQuestionAdverts(summary.value.total) },
  ...(summary.value.medianUsd === null
    ? []
    : [{ label: 'Precio del medio', value: formatCarUsd(summary.value.medianUsd) }]),
  { label: 'De automotoras', value: String(summary.value.dealers) },
  { label: 'De particulares', value: String(summary.value.privates) },
])

const km = (value: number | null) => (value === null ? '—' : formatCarKm(value))
const economy = (liters: number | null) =>
  liters === null
    ? '—'
    : `${formatEconomyNumber(liters, unit.value)} ${CAR_ECONOMY_UNIT_LABELS.fuel[unit.value].short}`
const directory = (criteria: CarQuestionCriteria) =>
  localePath({ path: CARS_PATH, query: carQuestionDirectoryQuery(criteria) })
</script>
