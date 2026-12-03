<!--
  Un ranking de la portada: las casas que mejor pagan (o más barato venden) una moneda, en orden, con
  lo que da cada una por el mismo monto. La portada monta dos, uno por operación, y muestra el que
  corresponde a «Vendo» o «Compro»; el otro queda en el HTML, con sus enlaces.

  El orden y qué precio se puede coronar los decide la página (utils/marketOutlier.ts): acá llega la
  lista hecha. La marca de pizarra quieta va fuera del enlace: se enfoca y explica por su cuenta.
-->
<template>
  <section class="rate-ranking best-rates-card" :aria-labelledby="titleId">
    <h3 :id="titleId" class="best-rates-title">{{ title }}</h3>
    <ol class="rate-ranking__list">
      <li v-for="(row, index) in rows" :key="`${row.origin}-${row.type}`" class="rate-ranking__row">
        <NuxtLink
          class="rate-item"
          :class="{ 'rate-item--best': index === 0 }"
          :to="localePath(canonicalRoutePath(`/historico/${row.origin}/${code}`))"
        >
          <span class="rate-position">{{ index + 1 }}</span>
          <span class="rate-item__house">
            <span class="rate-name">{{ row.source }}</span>
            <span class="rate-item__note">
              <span v-if="row.account">{{ t('account') }}</span>
              <span
                v-if="row.comparison"
                class="rate-amount__difference"
                :class="{ 'd-none d-sm-inline': row.account && !row.comparison.difference }"
              >
                <template v-if="row.account">{{ ' · ' }}</template>
                <template v-if="row.comparison.difference > 0">
                  {{ t(selling ? 'less' : 'more', { amount: money(row.comparison.difference) }) }}
                  <span class="d-none d-sm-inline">{{ t('thanFirst') }}</span>
                </template>
                <template v-else>{{ t(index === 0 ? 'best' : 'same') }}</template>
              </span>
            </span>
          </span>
          <span class="rate-item__figures">
            <template v-if="row.comparison">
              <span class="rate-amount__label d-sr-only">
                {{ t(selling ? 'receive' : 'pay') }} (UYU)
              </span>
              <strong class="rate-amount__total">{{ money(row.comparison.total, 2) }}</strong>
              <span class="rate-item__note">
                {{ t('at') }} <span class="rate-value">{{ number(row.rate, 2) }}</span>
              </span>
            </template>
            <strong v-else class="rate-value">{{ money(row.rate, 2) }}</strong>
          </span>
        </NuxtLink>
        <StaleRateChip :entry="row.frozen" dense class="rate-ranking__stale" data-tour="frozen" />
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import type { FrozenEntry } from '~/server/api/frozen-quotes.get'
import { requiresAccount } from '~/utils/exchangeChannel'
import { compareRateAmounts } from '~/utils/rateAmountComparison'

export interface RankedRate {
  origin: string
  source: string
  rate: number
  /** La variante de la pizarra (mostrador, eBROU…), no el lado del precio. */
  type: string
  frozen: FrozenEntry | null
}

const props = defineProps<{
  title: string
  rates: RankedRate[]
  code: string
  /** Cuánto de `code` se compara en todas las filas; 0 = sólo la cotización. */
  amount: number
  selling: boolean
}>()

const titleId = useId()
const localePath = useLocalePath()
const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      symbol: '$',
      receive: 'Recibís',
      pay: 'Pagás',
      at: 'a',
      account: 'Requiere cuenta',
      less: '{amount} menos',
      more: '{amount} más',
      thanFirst: 'que la primera',
      best: 'Mejor importe de esta lista',
      same: 'Mismo importe que la primera',
    },
    en: {
      symbol: '$U',
      receive: 'You receive',
      pay: 'You pay',
      at: 'at',
      account: 'Account required',
      less: '{amount} less',
      more: '{amount} more',
      thanFirst: 'than the first option',
      best: 'Best amount in this list',
      same: 'Same amount as the first option',
    },
    pt: {
      symbol: '$U',
      receive: 'Você recebe',
      pay: 'Você paga',
      at: 'a',
      account: 'Exige conta',
      less: '{amount} a menos',
      more: '{amount} a mais',
      thanFirst: 'que a primeira',
      best: 'Melhor valor desta lista',
      same: 'Mesmo valor da primeira',
    },
  },
})

const rows = computed(() =>
  props.rates.map(rate => ({
    ...rate,
    account: requiresAccount(rate.origin, rate.type),
    comparison: compareRateAmounts(
      props.amount,
      rate.rate,
      props.rates[0]?.rate ?? 0,
      props.selling
    ),
  }))
)

const number = (value: number, decimals: number) =>
  value.toLocaleString(dateLocale(locale.value), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
/** Una diferencia redonda va sin centavos: «$ 4 menos». */
const money = (value: number, decimals = Number.isInteger(value) ? 0 : 2) =>
  `${t('symbol')}\u00A0${number(value, decimals)}`
</script>

<style scoped>
/* The heading shares its line with the page's «Filtros» button, which sits in the second column of
   the page's grid (`.best-rates-grid`): the section spans both columns and passes them down. */
.rate-ranking {
  display: grid;
  grid-column: 1 / -1;
  grid-row: 1;
  grid-template-columns: subgrid;
  min-width: 0;
}

.best-rates-title {
  display: flex;
  align-items: center;
  /* As tall as the button beside it. */
  min-height: 44px;
  margin: 0;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
}

.rate-ranking__list {
  grid-column: 1 / -1;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.rate-ranking__row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.rate-item {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  min-height: 64px;
  padding-block: 8px;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
  text-decoration: none;
}

.rate-item:hover .rate-name,
.rate-item:focus-visible .rate-name {
  text-decoration: var(--cu-link-hover, underline);
}

.rate-position,
.rate-item__note {
  font-size: 0.875rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), 0.74);
}

.rate-position,
.rate-item__figures {
  font-variant-numeric: tabular-nums;
}

.rate-item__house {
  min-width: 0;
}

.rate-name,
.rate-item__house > .rate-item__note {
  display: block;
  overflow-wrap: anywhere;
}

.rate-name {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.4;
}

.rate-item__figures {
  text-align: right;
}

.rate-item__figures > strong,
.rate-item__figures > .rate-item__note {
  display: block;
  white-space: nowrap;
}

.rate-item__figures > strong {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

/* Under the name, on its vertical: the rank column and its gap. */
.rate-ranking__stale {
  margin: 0 0 12px 36px;
}
</style>
