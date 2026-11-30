<!--
  "¿Cuánto ahorrás comparando?" — what buying dollars at the cheapest board saves over the
  market's average board, for an amount the reader types.

  Redesigned 2026-11-29. Two things changed besides the look:
  * The figure was wrong by a factor of the dollar. The field says US$ but `computeSavings` takes
    a PESO amount (it divides by the rate to get dollars), so US$ 1.000 printed "$ 16,72" where the
    saving is ~$ 690. The amount is now converted to pesos at the best board before the call.
  * The answer carries its evidence (DESIGN.md, Evidence Card): which house is the cheapest, at
    what price, against how many boards and what average, and what each one costs in total. A bare
    "Ahorrás $ X" asked to be believed; the two totals let the reader check the subtraction.

  The drawing is the set's balance scale (`/img/grabados/balanza.webp`), printed as a mask in the
  home's engraving ink so one file serves both themes; it sits beside the copy, never behind it.
-->
<template>
  <section class="savings" :aria-labelledby="titleId">
    <div class="savings__art" aria-hidden="true" />

    <div class="savings__body">
      <h2 :id="titleId" class="savings__title">{{ $t('ahorro.title') }}</h2>

      <div class="savings__input-row">
        <VTextField
          :model-value="amountText"
          :label="$t('ahorro.amount')"
          prefix="US$"
          variant="outlined"
          density="comfortable"
          inputmode="numeric"
          hide-details
          class="savings__field"
          data-testid="savings-amount"
          @update:model-value="onAmount"
        />
        <div class="savings__presets" role="group" :aria-label="$t('ahorro.presets')">
          <button
            v-for="preset in PRESETS"
            :key="preset"
            type="button"
            class="savings__preset"
            :class="{ 'savings__preset--on': preset === amount }"
            :aria-pressed="preset === amount ? 'true' : 'false'"
            @click="setAmount(preset)"
          >
            {{ formatInt(preset) }}
          </button>
        </div>
      </div>

      <div v-if="result" class="savings__result" aria-live="polite">
        <div class="savings__answer">
          <span class="savings__label">{{ $t('ahorro.saving') }}</span>
          <span class="savings__figure" data-testid="savings-figure">{{
            formatUYU(result.savings, 0)
          }}</span>
          <span class="savings__pct">{{ $t('ahorro.pct', { pct: formatPct(result.pct) }) }}</span>
        </div>

        <dl class="savings__ledger">
          <div class="savings__line savings__line--best">
            <dt>
              {{ $t('ahorro.bestLine', { house: result.bestName, rate: formatUYU(result.best) }) }}
            </dt>
            <dd>{{ formatUYU(result.bestTotal, 0) }}</dd>
          </div>
          <div class="savings__line">
            <dt>
              {{ $t('ahorro.avgLine', { count: result.count, rate: formatUYU(result.avg) }) }}
            </dt>
            <dd>{{ formatUYU(result.avgTotal, 0) }}</dd>
          </div>
        </dl>
      </div>
      <p v-else-if="amount > 0" class="savings__empty">{{ $t('ahorro.noData') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { formatUYU } from '~/utils/format'
import { quotesForCurrency } from '~/utils/currencyPages'
import { computeSavings } from '~/utils/rateStats'

const PRESETS = [100, 500, 1000, 5000] as const

const { realRows, bestSell } = useExchangeRates()
const { locale } = useI18n()
const titleId = useId()

const amount = ref(1000)
const amountText = ref('1000')

function onAmount(raw: string | null): void {
  const digits = String(raw ?? '').replace(/\D/g, '')
  amountText.value = digits
  amount.value = digits ? Number(digits) : 0
}
function setAmount(value: number): void {
  amount.value = value
  amountText.value = String(value)
}

const result = computed(() => {
  const best = bestSell('USD')
  const quotes = quotesForCurrency(realRows.value ?? [], 'USD').filter(
    q => typeof q.sell === 'number' && q.sell > 0
  )
  if (!best || quotes.length < 2 || !(amount.value > 0)) return null
  const avg = quotes.reduce((sum, q) => sum + (q.sell as number), 0) / quotes.length
  // computeSavings takes the PESO amount spent at the best board (see the note at the top).
  const { savings, pct } = computeSavings(amount.value * best, best, avg)
  if (!(savings > 0)) return null
  const bestQuote = quotes.find(q => q.sell === best)
  return {
    savings,
    pct,
    best,
    avg,
    count: quotes.length,
    bestName: bestQuote?.name ?? '',
    bestTotal: amount.value * best,
    avgTotal: amount.value * avg,
  }
})

const formatInt = (n: number) => n.toLocaleString('es-UY')
const formatPct = (n: number) =>
  n.toLocaleString(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
</script>

<style scoped>
/* Tokens come from the home's `.home-container` (dark values, light overrides at its end); the
   fallbacks keep the card legible if it is ever mounted elsewhere. */
.savings {
  display: grid;
  grid-template-columns: minmax(0, 200px) minmax(0, 1fr);
  align-items: center;
  gap: 24px;
  padding: 24px;
  border-radius: 16px;
  background: var(--surface, rgb(var(--v-theme-surface)));
  border: 1px solid var(--hairline, rgba(var(--v-border-color), var(--v-border-opacity)));
  text-align: left;
}

.savings__art {
  aspect-ratio: 520 / 354;
  width: 100%;
  background-color: var(--engraving-ink, rgb(var(--v-theme-link)));
  -webkit-mask: url('/img/grabados/balanza.webp') center / contain no-repeat;
  mask: url('/img/grabados/balanza.webp') center / contain no-repeat;
  opacity: 0.7;
}

.savings__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.savings__title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
  text-wrap: balance;
}

.savings__input-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

.savings__field {
  flex: 0 1 200px;
  min-width: 160px;
}

.savings__presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Plain buttons, not chips: they set a value, and the one in force says so (aria-pressed). */
.savings__preset {
  min-height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--hairline, rgba(var(--v-border-color), var(--v-border-opacity)));
  background: transparent;
  color: var(--ink-soft, rgb(var(--v-theme-on-surface)));
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    background-color 0.14s cubic-bezier(0.2, 0, 0, 1),
    border-color 0.14s cubic-bezier(0.2, 0, 0, 1),
    color 0.14s cubic-bezier(0.2, 0, 0, 1);
}
.savings__preset:hover {
  border-color: rgba(var(--v-theme-primary), 0.6);
  color: var(--ink, rgb(var(--v-theme-on-surface)));
}
.savings__preset--on {
  background: rgba(var(--v-theme-primary), 0.16);
  border-color: rgba(var(--v-theme-primary), 0.7);
  color: var(--ink, rgb(var(--v-theme-on-surface)));
}

.savings__result {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--hairline, rgba(var(--v-border-color), var(--v-border-opacity)));
}

.savings__answer {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}

.savings__label {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ink-soft, rgb(var(--v-theme-on-surface)));
}

.savings__figure {
  /* The Display step: this figure is the card's whole answer. */
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-success));
}

.savings__pct {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ink-soft, rgb(var(--v-theme-on-surface)));
}

.savings__ledger {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.savings__line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  font-size: 0.875rem;
  line-height: 1.45;
}
.savings__line dt {
  min-width: 0;
  color: var(--ink-soft, rgb(var(--v-theme-on-surface)));
}
.savings__line dd {
  margin: 0;
  flex-shrink: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
}
.savings__line--best dd {
  color: rgb(var(--v-theme-success));
}

.savings__empty {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-soft, rgb(var(--v-theme-on-surface)));
}

/* Phone: the drawing goes above the copy, small, so the figure is still in the first screenful. */
@media (max-width: 599.98px) {
  .savings {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    padding: 16px;
  }
  .savings__art {
    width: 140px;
    justify-self: center;
  }
  .savings__title {
    text-align: center;
  }
  .savings__field {
    flex-basis: 100%;
  }
}
</style>
