<!--
  Household income per person against the ceiling the Fondo publishes. Its own component because no
  piece of the kit computes. The sum runs in the browser and asks for nothing.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="income"
          thousands
          label="Ingresos líquidos del hogar por mes"
          prefix="$"
          hint="Sin contar lo que ganan tus hermanos"
          persistent-hint
        />
      </VCol>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="siblingsIncome"
          thousands
          label="Lo que ganan tus hermanos (opcional)"
          prefix="$"
          hint="El Fondo lo cuenta por la mitad"
          persistent-hint
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VSelect
          v-model="people"
          :items="PEOPLE"
          label="Personas en el hogar, contándote"
          hide-details
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VSelect v-model="kind" :items="KINDS" label="La beca es" hide-details />
      </VCol>
    </VRow>
    <div class="mt-5" aria-live="polite">
      <StatTile
        v-if="result"
        label="Ingreso por persona"
        :value="`$ ${formatNumber(result.perPerson, 0)}`"
        :note="VERDICTS[result.verdict](result)"
      />
      <p v-else class="text-body-2 text-medium-emphasis">
        Escribí los ingresos del hogar para compararlos con el tope.
      </p>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import { fundIncomeCheck, type FundIncomeCheck, type FundKind } from '~/utils/studyGrants'

const PEOPLE = Array.from({ length: 12 }, (_, index) => index + 1)
const KINDS: { title: string; value: FundKind }[] = [
  { title: 'Nueva', value: 'first' },
  { title: 'Renovación', value: 'renewal' },
]

const income = ref<number | null>(null)
const siblingsIncome = ref<number | null>(null)
const people = ref(4)
const kind = ref<FundKind>('first')

const result = computed(() =>
  fundIncomeCheck({
    income: income.value,
    siblingsIncome: siblingsIncome.value,
    people: people.value,
    kind: kind.value,
  })
)

const VERDICTS: Record<FundIncomeCheck['verdict'], (check: FundIncomeCheck) => string> = {
  within: check =>
    `Está dentro del tope de $ ${formatNumber(check.limit, 0)}. Falta que cumplas lo demás: edad, bienes y, si ya cursás, materias aprobadas.`,
  exception: check =>
    `Pasa el tope de $ ${formatNumber(check.limit, 0)}, pero no el máximo de $ ${formatNumber(check.exceptionLimit, 0)}: el Fondo puede darla como excepción si ve una situación más vulnerable.`,
  over: check =>
    `Pasa el máximo de $ ${formatNumber(check.exceptionLimit, 0)} que el Fondo admite por excepción.`,
}
</script>
