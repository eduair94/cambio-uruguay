<!--
  What a purchase in dollars ends up costing with each card. The reader says the card, the amount and
  whether the balance is in dollars or in pesos; the exchange rates come filled and can be changed.
-->
<template>
  <SurfaceCard>
    <VRow density="comfortable">
      <VCol cols="12" sm="7">
        <VSelect
          v-model="cardId"
          :items="cardOptions"
          label="Tarjeta"
          variant="outlined"
          hide-details
        />
      </VCol>
      <VCol cols="12" sm="5">
        <DecimalField
          v-model="amount"
          label="Precio de la compra"
          prefix="US$"
          thousands
          variant="outlined"
          hide-details
        />
      </VCol>
    </VRow>

    <VRadioGroup
      v-if="card.fundeaEnUsd"
      v-model="payFrom"
      label="La pagás desde"
      inline
      hide-details
      class="mt-3"
    >
      <VRadio label="Saldo en dólares" value="usd" />
      <VRadio label="Saldo en pesos" value="uyu" />
    </VRadioGroup>
    <p v-else class="text-body-2 text-medium-emphasis mt-3 mb-0">
      <span>{{ card.name }}</span> no tiene saldo en dólares: la compra sale siempre de tus pesos.
    </p>

    <div class="usd-cost__result mt-4" aria-live="polite" data-testid="usd-cost-result">
      <p class="text-body-2 text-medium-emphasis mb-0">Pagás de más</p>
      <p class="usd-cost__figure mb-0">
        <span>{{ formatUsd(extra.extraUsd) }}</span>
        <span class="usd-cost__pct">{{ formatNumberEs(extra.extraPct) }}&nbsp;%</span>
      </p>
      <dl class="usd-cost__pieces">
        <div v-for="piece in pieces" :key="piece.label">
          <dt>{{ piece.label }}</dt>
          <dd class="cu-num">{{ formatUsd(piece.usd) }}</dd>
        </div>
        <div class="usd-cost__total">
          <dt>Total en dólares</dt>
          <dd class="cu-num">{{ formatUsd(price + extra.extraUsd) }}</dd>
        </div>
        <div v-if="fromPesos" class="usd-cost__total">
          <dt>Te descuentan en pesos</dt>
          <dd class="cu-num">$&nbsp;{{ formatPesos(totalPesos) }}</dd>
        </div>
      </dl>
    </div>

    <CollapsibleSection
      v-if="fromPesos"
      title="Cambiar los tipos de cambio"
      icon="mdi-swap-horizontal"
      class="mt-4"
    >
      <VRow density="comfortable">
        <VCol cols="12" sm="6">
          <DecimalField
            :model-value="reference"
            label="Dólar de referencia (BCU)"
            prefix="$"
            variant="outlined"
            hide-details
            @update:model-value="ownReference = $event"
          />
        </VCol>
        <VCol cols="12" sm="6">
          <DecimalField
            :model-value="issuerRate"
            label="Dólar que te cobró la tarjeta"
            prefix="$"
            variant="outlined"
            hide-details
            @update:model-value="ownIssuerRate = $event"
          />
        </VCol>
      </VRow>
      <p class="text-body-2 text-medium-emphasis cu-prose mt-3 mb-0">
        El emisor no publica su margen. Si no ponés el que te aplicaron, usamos un
        {{ formatNumberEs(spreadPctOf(card)) }}&nbsp;% sobre el dólar de referencia.
      </p>
    </CollapsibleSection>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { PREX_CASE, purchaseExtra, spreadPctOf } from '~/utils/debitCards'
import { DEBIT_RANKING } from '~/utils/debitRankingPage'
import { formatNumberEs, formatUsd } from '~/utils/entityPages'

const cardOptions = DEBIT_RANKING.map(card => ({ title: card.name, value: card.id }))
const cardId = ref('prex')
const card = computed(() => DEBIT_RANKING.find(entry => entry.id === cardId.value)!)

const amount = ref<number | null>(PREX_CASE.purchaseUsd)
const price = computed(() => Math.max(0, amount.value ?? 0))

const payFrom = ref<'usd' | 'uyu'>('uyu')
const fromPesos = computed(() => !card.value.fundeaEnUsd || payFrom.value === 'uyu')

const { momentum } = useDollarTrend()
const round2 = (value: number) => Math.round(value * 100) / 100
/** What the reader typed wins over the figure we fill in. */
const ownReference = ref<number | null>(null)
const ownIssuerRate = ref<number | null>(null)
const reference = computed(
  () => ownReference.value || round2(momentum.value.latest ?? PREX_CASE.fxMid)
)
const issuerRate = computed(
  () => ownIssuerRate.value || round2(reference.value * (1 + spreadPctOf(card.value) / 100))
)
// A rate typed for one card says nothing about the next one.
watch(cardId, () => (ownIssuerRate.value = null))

const extra = computed(() =>
  purchaseExtra(
    card.value,
    price.value,
    fromPesos.value ? (issuerRate.value / reference.value - 1) * 100 : 0
  )
)
const pieces = computed(() => [
  { label: 'Precio', usd: price.value },
  { label: 'Comisión por compra afuera', usd: extra.value.commissionUsd },
  { label: 'IVA de la comisión', usd: extra.value.ivaUsd },
  ...(fromPesos.value ? [{ label: 'Margen del cambio', usd: extra.value.spreadUsd }] : []),
])

const totalPesos = computed(() => (price.value + extra.value.extraUsd) * reference.value)
const formatPesos = (value: number) => formatNumberEs(Math.round(value))
</script>

<style scoped>
.usd-cost__result {
  padding: var(--cu-space-4);
  border-radius: var(--cu-radius-md);
  background: rgba(var(--v-theme-primary), 0.1);
}
.usd-cost__figure {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--cu-space-3);
  font-size: var(--cu-font-content);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
.usd-cost__pct {
  font-size: var(--cu-font-title);
  font-weight: 600;
}
.usd-cost__pieces {
  display: grid;
  gap: var(--cu-space-2);
  margin: var(--cu-space-3) 0 0;
}
.usd-cost__pieces > div {
  display: flex;
  justify-content: space-between;
  gap: var(--cu-space-4);
}
.usd-cost__pieces dd {
  margin: 0;
}
.usd-cost__total {
  font-weight: 700;
}
</style>
