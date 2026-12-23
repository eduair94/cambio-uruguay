<!--
  Which mobile plan is enough, on `/planes-antel-uruguay`: gigabytes and calls in, the cheapest
  contract that covers both out, with what the next step up costs. `mobileChoice` decides.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol cols="12" sm="6">
        <DecimalField
          v-model="gb"
          thousands
          variant="outlined"
          density="comfortable"
          label="Gigas que usás por mes fuera del wifi"
          suffix="GB"
          hint="Está en los ajustes del celular, en uso de datos"
          persistent-hint
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VSelect
          v-model="calls"
          :items="CALL_NEEDS"
          item-title="label"
          item-value="id"
          variant="outlined"
          density="comfortable"
          label="Llamadas comunes"
          hide-details
        />
      </VCol>
    </VRow>
    <div aria-live="polite" class="mt-5">
      <StatTile
        v-if="choice.prepaid"
        label="Te alcanza sin contrato"
        :value="`Prepago: $\u00A0${ANTEL_PREPAID_TOPUP} cada 30 días`"
        note="Es la recarga mínima que mantiene WhatsApp gratis. Se usa para datos y llamadas."
      />
      <StatTile
        v-else-if="choice.plan"
        label="El más barato que te alcanza"
        :value="`${choice.plan.name}: $\u00A0${formatNumber(choice.plan.price, 0)}`"
        :note="step"
      />
      <p v-else class="text-body-2">
        Ningún plan trae tantos gigas: el más grande es de {{ largest }} GB. A partir de ahí se
        recarga.
      </p>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import {
  ANTEL_MOBILE_PLANS,
  ANTEL_PREPAID_TOPUP,
  CALL_NEEDS,
  mobileChoice,
  type CallNeed,
} from '~/utils/antelPlans'

const gb = ref<number | null>(20)
const calls = ref<CallNeed>('few')

const choice = computed(() => mobileChoice(gb.value, calls.value))
const largest = Math.max(...ANTEL_MOBILE_PLANS.map(plan => plan.gb))
const step = computed(() => {
  const { plan, next } = choice.value
  if (!plan || !next) return undefined
  return `El siguiente es ${next.name}: $\u00A0${formatNumber(next.price - plan.price, 0)} más por mes y ${next.gb - plan.gb} GB más.`
})
</script>
