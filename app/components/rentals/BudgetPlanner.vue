<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { rentalPageMessages } from '~/utils/rentalPageMessages'
import { rentalBudget, rentalMoney } from '~/utils/rentalPresentation'
import type { RentalOffer } from '~/utils/rentals'

const props = defineProps<{ offer: RentalOffer; usdUyu: number }>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalPageMessages })
// Un solo panel; `open` sólo alimenta el `data-cta` del encabezado.
const PANEL = 'rental-budget'
const panel = ref<string | null>(null)
const open = computed(() => panel.value === PANEL)
const values = ref<Record<'expenses' | 'services' | 'entry' | 'budget', string | number | null>>({
  expenses: '',
  services: '',
  entry: '',
  budget: '',
})
const needsExpenses = computed(
  () =>
    props.offer.commonExpenses === null ||
    (props.offer.commonExpenses !== 0 && !props.offer.commonExpensesCurrency)
)
const rateMissing = computed(
  () =>
    !(props.usdUyu > 0) &&
    (props.offer.currency === 'USD' || props.offer.commonExpensesCurrency === 'USD')
)
// The planner's fields in their order; the common-expenses estimate only when the listing lacks it.
const fields = computed(() =>
  (
    [
      { key: 'expenses', label: 'estimatedExpenses' },
      { key: 'services', label: 'services' },
      { key: 'entry', label: 'entry' },
      { key: 'budget', label: 'ownBudget' },
    ] as const
  ).filter(field => field.key !== 'expenses' || needsExpenses.value)
)
// DecimalField devuelve null con el campo vacío.
const isEmpty = (value: string | number | null) => value === null || String(value).trim() === ''
const amount = (value: string | number | null) => (isEmpty(value) ? null : Number(value))
const invalid = (value: string | number | null) =>
  !isEmpty(value) &&
  (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 10_000_000)
const hasInvalid = computed(() =>
  Object.entries(values.value).some(
    ([key, value]) => (key !== 'expenses' || needsExpenses.value) && invalid(value)
  )
)
const result = computed(() =>
  rentalBudget(props.offer, props.usdUyu, {
    expenses: amount(values.value.expenses),
    services: amount(values.value.services),
    entry: amount(values.value.entry),
    budget: amount(values.value.budget),
  })
)
const money = (value: number) => rentalMoney(value, 'UYU', locale.value)
watch(
  () => `${props.offer.source}:${props.offer.listingId}`,
  () => {
    values.value.expenses = ''
  }
)
</script>

<template>
  <!-- VExpansionPanels directo y no CollapsibleSection: el `data-cta` tiene que ir en el
       encabezado (en la raíz contaría también los clics en los campos). -->
  <VExpansionPanels v-model="panel" class="rental-budget" data-testid="rental-budget">
    <VExpansionPanel :value="PANEL" eager>
      <!-- Mide quién lo abre, no quién lo cierra: el plugin escucha en captura, así que el clic
           se lee antes de que el panel cambie. -->
      <VExpansionPanelTitle :data-cta="open ? undefined : 'rental-budget-open'">{{
        t('planner')
      }}</VExpansionPanelTitle>
      <VExpansionPanelText>
        <p>{{ t('plannerHint') }}</p>
        <div class="rental-budget__inputs">
          <DecimalField
            v-for="field in fields"
            :key="field.key"
            v-model="values[field.key]"
            thousands
            :label="t(field.label)"
            persistent-placeholder
            :error="invalid(values[field.key])"
            :aria-invalid="invalid(values[field.key])"
            hide-details
          />
        </div>
        <div class="rental-budget__result" aria-live="polite" aria-atomic="true">
          <p v-if="hasInvalid" role="alert">{{ t('invalidAmount') }}</p>
          <template v-else>
            <dl>
              <dt>{{ t('calculatedMonthly') }}</dt>
              <dd>{{ result.monthly === null ? t('notPublished') : money(result.monthly) }}</dd>
            </dl>
            <p v-if="result.monthly === null">
              {{ t(rateMissing ? 'rateUnavailable' : 'costUnknown') }}
            </p>
            <dl v-if="result.firstMonth !== null">
              <dt>{{ t('calculatedEntry') }}</dt>
              <dd>{{ money(result.firstMonth) }}</dd>
            </dl>
            <p v-if="result.remaining !== null" class="rental-budget__balance">
              {{
                t(result.remaining < 0 ? 'overBudget' : 'remaining', {
                  price: money(Math.abs(result.remaining)),
                })
              }}
            </p>
            <p v-if="result.estimatedExpenses">{{ t('estimatedHint') }}</p>
          </template>
        </div>
      </VExpansionPanelText>
    </VExpansionPanel>
  </VExpansionPanels>
</template>

<style scoped>
.rental-budget p {
  margin: 12px 0;
  line-height: 1.6;
}
.rental-budget__inputs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 20px;
  margin-block: 20px;
}
.rental-budget__result dl {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-block: 14px;
}
.rental-budget__result dd {
  margin: 0;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.rental-budget__balance {
  font-weight: 700;
}
@media (max-width: 599px) {
  .rental-budget__inputs {
    grid-template-columns: 1fr;
  }
}
</style>
