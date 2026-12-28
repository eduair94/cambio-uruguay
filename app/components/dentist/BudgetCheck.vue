<!--
  «¿Es caro mi presupuesto?»: cada fila contra la orientación de la AOU, la Facultad y el rango que
  publican las clínicas. Todo se calcula en el navegador y nada se guarda ni viaja en la dirección: qué
  tratamiento necesita alguien es un dato de salud. Las cuentas están en utils/dentalPrices.ts.
-->
<template>
  <div class="budget-check" data-testid="dental-budget">
    <DentistPriceRows v-model="rows" />
    <p class="text-body-2 text-medium-emphasis mb-0">
      Lo que escribís queda en tu navegador. Si son dos arreglos iguales, poné dos filas.
    </p>

    <SurfaceCard v-if="budget.rows.length" data-testid="dental-budget-result">
      <div class="budget-check__result">
        <section v-for="(row, index) in budget.rows" :key="index" class="budget-check__row">
          <h3 class="cu-block-title mb-1">
            <span>{{ row.treatment.label }}</span
            >: <span>{{ dentalMoney(row.amount, row.currency) }}</span>
          </h3>
          <BulletList>
            <li v-if="row.otherCurrency">
              Los precios que tenemos de este tratamiento están en otra moneda. No los comparamos.
            </li>
            <li v-if="row.reference">
              <!-- Una frase entera por caso: partida en pedazos, el traductor la arma mal. -->
              <template v-if="row.reference.gap.direction === 'igual'">
                Es igual a la referencia de la AOU:
                <strong>{{ dentalMoney(row.reference.amount) }}</strong
                >.
              </template>
              <template v-else-if="row.reference.gap.direction === 'encima'">
                Está <strong>{{ row.reference.gap.percent }}&nbsp;%</strong> por encima de la
                referencia de la AOU: <strong>{{ dentalMoney(row.reference.amount) }}</strong
                >.
              </template>
              <template v-else>
                Está <strong>{{ row.reference.gap.percent }}&nbsp;%</strong> por debajo de la
                referencia de la AOU: <strong>{{ dentalMoney(row.reference.amount) }}</strong
                >.
              </template>
            </li>
            <li v-else-if="row.treatment.aou?.extra">
              La referencia de la AOU es
              <strong>{{ dentalMoney(row.treatment.aou.amount) }}</strong>
              <span>{{ row.treatment.aou.extra }}</span
              >. No la comparamos con tu presupuesto, que puede tener todo incluido.
            </li>
            <li v-if="row.clinics">
              <template v-if="row.clinics.gap?.direction === 'encima'">
                Está <strong>{{ row.clinics.gap.percent }}&nbsp;%</strong> por encima del precio más
                alto que publican las clínicas:
                <strong>{{ dentalMoney(row.clinics.max, row.currency) }}</strong
                >.
              </template>
              <template v-else-if="row.clinics.gap?.direction === 'debajo'">
                Está <strong>{{ row.clinics.gap.percent }}&nbsp;%</strong> por debajo del precio más
                bajo que publican las clínicas:
                <strong>{{ dentalMoney(row.clinics.min, row.currency) }}</strong
                >.
              </template>
              <template v-else-if="row.clinics.min !== row.clinics.max">
                Está dentro de lo que publican las clínicas:
                <strong>{{ dentalMoney(row.clinics.min, row.currency) }}</strong> a
                <strong>{{ dentalMoney(row.clinics.max, row.currency) }}</strong
                >.
              </template>
              <template v-else>
                Es lo que publican las clínicas:
                <strong>{{ dentalMoney(row.clinics.min, row.currency) }}</strong
                >.
              </template>
            </li>
            <li v-if="row.treatment.faculty?.amount === 0">
              En la Facultad de Odontología es gratis.
            </li>
            <li v-else-if="row.treatment.faculty">
              En 2026, la Facultad de Odontología cobra
              <strong>{{
                dentalMoney(row.treatment.faculty.amount, row.treatment.currency)
              }}</strong
              >. Te atienden estudiantes u odontólogos.
            </li>
            <li v-if="!row.otherCurrency && !hasAnyPrice(row)">
              No tenemos un precio publicado para comparar.
            </li>
            <li v-if="row.treatment.note">{{ row.treatment.note }}</li>
          </BulletList>
        </section>

        <div class="budget-check__total" role="status">
          <p v-if="budget.totals.UYU" class="mb-0">
            Tu presupuesto en pesos suma <strong>{{ dentalMoney(budget.totals.UYU) }}</strong
            >.
          </p>
          <p v-if="budget.totals.USD" class="mb-0">
            Tu presupuesto en dólares suma
            <strong>{{ dentalMoney(budget.totals.USD, 'USD') }}</strong
            >.
          </p>
          <template v-if="budget.compared && budget.rows.length > 1">
            <p class="mb-0">
              Las filas que tienen referencia de la AOU suman
              <strong>{{ dentalMoney(budget.compared.quoted) }}</strong> en tu presupuesto y
              <strong>{{ dentalMoney(budget.compared.reference) }}</strong> en la referencia.
              <template v-if="budget.compared.gap.direction === 'encima'">
                Estás <strong>{{ budget.compared.gap.percent }}&nbsp;%</strong> por encima.
              </template>
              <template v-else-if="budget.compared.gap.direction === 'debajo'">
                Estás <strong>{{ budget.compared.gap.percent }}&nbsp;%</strong> por debajo.
              </template>
            </p>
            <p v-if="budget.withoutReference" class="mb-0">
              Filas que quedaron afuera de esa cuenta:
              <strong>{{ budget.withoutReference }}</strong
              >.
            </p>
          </template>
        </div>

        <p class="text-body-2 text-medium-emphasis mb-0">
          Una diferencia no dice si el trabajo está bien o mal cobrado: puede venir del material,
          del laboratorio o de lo que incluye. Pedí el detalle por escrito.
        </p>
        <VBtn
          variant="tonal"
          class="budget-check__report"
          data-testid="dental-budget-report"
          @click="$emit('report', filledRows)"
        >
          Ya lo pagué: contar estos precios
        </VBtn>
      </div>
    </SurfaceCard>
  </div>
</template>

<script setup lang="ts">
import {
  dentalBudget,
  dentalMoney,
  type DentalClinicRow,
  type DentalComparison,
  type DentalQuoteRow,
} from '~/utils/dentalPrices'
import type { DentalEditableRow } from './PriceRows.vue'

const props = defineProps<{
  /** Los precios normales que hoy publica la página, para el rango de las clínicas. */
  published: readonly DentalClinicRow[]
}>()
defineEmits<{ report: [rows: DentalQuoteRow[]] }>()

const rows = ref<DentalEditableRow[]>([{ id: 1, treatment: null, amount: null, currency: 'UYU' }])
const budget = computed(() => dentalBudget(rows.value, props.published))
/** Lo comparado, para pasarlo al formulario si el lector lo pide. */
const filledRows = computed<DentalQuoteRow[]>(() =>
  budget.value.rows.map(({ treatment, amount, currency }) => ({
    treatment: treatment.key,
    amount,
    currency,
  }))
)

const hasAnyPrice = ({ reference, clinics, treatment }: DentalComparison) =>
  !!(reference || clinics || treatment.faculty || treatment.aou)
</script>

<style scoped>
.budget-check {
  display: grid;
  gap: var(--cu-space-4);
}
.budget-check__result {
  display: grid;
  gap: var(--cu-space-4);
}
.budget-check__total {
  display: grid;
  gap: 4px;
}
.budget-check__report {
  justify-self: start;
}
</style>
