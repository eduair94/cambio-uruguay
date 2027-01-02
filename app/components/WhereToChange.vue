<!-- eslint-disable vue/no-v-html -->
<!--
  "¿Dónde cambiar?" — recommends WHERE to buy/sell a currency.
  Two layers:
   1. Deterministic ranking (utils/recommendation.ts) from live rates. This is the
      reliable core and renders immediately (SSR-friendly once data loads).
   2. An optional AI prose recommendation fetched client-side from
      /api/where-to-change and rendered as sanitized Markdown inside <ClientOnly>.
-->
<template>
  <section class="where-to-change-section py-8 py-sm-12" data-testid="where-to-change">
    <VContainer>
      <HomeSectionHeading
        :title="t('whereToChange.title')"
        :subtitle="t('whereToChange.subtitle')"
      />

      <VCard variant="elevated" class="wtc-card pa-4 pa-md-6" elevation="0">
        <div class="wtc-layout">
          <!-- Controls -->
          <VRow class="wtc-controls">
            <VCol cols="12" sm="4" md="12">
              <VSelect
                v-model="operation"
                :items="operationItems"
                :label="t('whereToChange.operation')"
                variant="outlined"
                density="comfortable"
                hide-details
                item-title="title"
                item-value="value"
                data-testid="wtc-operation"
                prepend-inner-icon="mdi-swap-vertical"
              />
            </VCol>
            <VCol cols="12" sm="4" md="12">
              <VAutocomplete
                v-model="currency"
                :items="currencyItems"
                :label="t('whereToChange.currency')"
                variant="outlined"
                density="comfortable"
                hide-details
                item-title="title"
                item-value="value"
                data-testid="wtc-currency"
                prepend-inner-icon="mdi-cash-multiple"
              />
            </VCol>
            <VCol cols="12" sm="4" md="12">
              <VTextField
                v-model="amountDisplay"
                :label="t('whereToChange.amount')"
                variant="outlined"
                density="comfortable"
                hide-details
                type="text"
                inputmode="decimal"
                data-testid="wtc-amount"
                prepend-inner-icon="mdi-cash"
              />
            </VCol>
          </VRow>

          <div class="wtc-results">
            <!-- Loading the live rates -->
            <LoadingState v-if="loadingRates" variant="block" :label="`${t('loading')}…`" />

            <!-- No data for this currency -->
            <VAlert
              v-else-if="!ranking.ranked.length"
              type="info"
              variant="tonal"
              data-testid="wtc-empty"
            >
              {{ t('whereToChange.noData') }}
            </VAlert>

            <!-- Deterministic ranking -->
            <div v-else class="wtc-ranking" data-testid="wtc-ranking">
              <p class="text-subtitle-1 font-weight-bold mb-3">
                {{ rankingHeading }}
              </p>
              <VList class="wtc-list bg-transparent" lines="two" role="list">
                <VListItem
                  v-for="(house, index) in topRanked"
                  :key="house.origin"
                  class="wtc-item mb-2 px-3"
                  role="listitem"
                  data-testid="wtc-house"
                >
                  <template #prepend>
                    <VAvatar
                      :color="index === 0 ? 'success' : 'primary'"
                      size="40"
                      class="font-weight-bold"
                    >
                      #{{ index + 1 }}
                    </VAvatar>
                  </template>
                  <VListItemTitle class="font-weight-bold" data-testid="wtc-house-name">
                    {{ house.name }}
                  </VListItemTitle>
                  <VListItemSubtitle>
                    <span class="wtc-rate"
                      >{{ operation === 'buy' ? t('sell') : t('buy') }}:
                      {{ formatUyu(house.rate) }}</span
                    >
                    <span v-if="house.savingsVsAvg > 0" class="wtc-savings">
                      {{ t('whereToChange.savings', { amount: formatUyu(house.savingsVsAvg) }) }}
                    </span>
                  </VListItemSubtitle>
                  <StaleRateChip
                    :entry="frozenFor(house.origin, currency, houseType(house.origin))"
                    class="mt-1"
                  />
                  <template #append>
                    <div class="text-right">
                      <div class="text-caption text-grey-lighten-1">
                        {{
                          operation === 'buy'
                            ? t('whereToChange.youSpend')
                            : t('whereToChange.youReceive')
                        }}
                      </div>
                      <div class="text-h6 font-weight-bold" data-testid="wtc-house-total">
                        {{ formatUyu(house.total) }}
                      </div>
                    </div>
                  </template>
                </VListItem>
              </VList>

              <p class="text-caption text-grey-lighten-1 mt-2">
                {{ t('whereToChange.marketAverage') }}: {{ formatUyu(ranking.marketAverage) }}
              </p>
            </div>
          </div>

          <!-- AI prose recommendation (client-only, never blocks SSR). Under the controls on a
               desktop, after the ranking on a phone: it explains the ranking. -->
          <div v-if="!loadingRates && ranking.ranked.length" class="wtc-aside">
            <ClientOnly>
              <LoadingState v-if="aiPending" :label="t('whereToChange.aiLoading')" />
              <div v-else-if="renderedRecommendation" class="wtc-ai" data-testid="wtc-ai">
                <div class="d-flex align-center mb-2">
                  <VIcon size="small" color="primary" class="mr-1">mdi-creation</VIcon>
                  <span class="text-caption text-grey-lighten-1">
                    {{ t('whereToChange.aiLabel') }}
                  </span>
                </div>
                <!-- eslint-disable-next-line vue/no-v-html -->
                <div class="wtc-ai-content text-body-1" v-html="renderedRecommendation" />
              </div>
            </ClientOnly>
          </div>
        </div>
      </VCard>
    </VContainer>
  </section>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import DOMPurify from 'isomorphic-dompurify'
import { marked } from 'marked'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { rankExchanges, type Operation, type RankableRate } from '@/utils/recommendation'

const { t, locale } = useI18n()
// Reuse the shared, deduped exchange-rates fetch instead of issuing another
// identical request for the day's dataset.
const { realRows: sharedRows, pending: ratesPending } = useExchangeRates()
const { frozenFor } = useFrozenQuotes()

// A processed row carries the house display name under localData.name.
interface ProcessedRow {
  origin: string
  code: string
  buy?: number
  sell?: number
  type?: string
  frozen?: boolean
  localData: { name?: string } | null
}

const operation = ref<Operation>('buy')
const currency = ref<string>('USD')
const amountInput = ref<number>(100)

// Plain/cash quotes only, derived from the shared dataset (carrying the house
// display name for the ranking). No second fetch of its own.
const rates = computed<RankableRate[]>(() =>
  (sharedRows.value as unknown as ProcessedRow[])
    .filter(r => !r.type || r.type === 'BILLETE')
    .map(r => ({
      origin: r.origin,
      code: r.code,
      buy: r.buy,
      sell: r.sell,
      type: r.type as RankableRate['type'],
      name: r.localData?.name ?? r.origin,
      // The backend's mark (utils/marketOutlier.ts): without it the ranking crowns a frozen board.
      ...(r.frozen === true ? { frozen: true } : {}),
    }))
)
const houseType = (origin: string) =>
  rates.value.find(row => row.origin === origin && row.code === currency.value)?.type
const loadingRates = computed(() => ratesPending.value && rates.value.length === 0)

const operationItems = computed(() => [
  { title: t('buy'), value: 'buy' as Operation },
  { title: t('sell'), value: 'sell' as Operation },
])

// Currency codes present in the live data (UYU excluded — it's the base).
const currencyItems = computed(() => {
  const codes = new Set<string>()
  for (const r of rates.value) {
    if (r.code && r.code !== 'UYU') codes.add(r.code)
  }
  if (!codes.size) codes.add('USD')
  return Array.from(codes)
    .sort()
    .map(code => ({ title: `${code} - ${t('codes.' + code)}`, value: code }))
})

// es-UY formatted amount field bound to the numeric source of truth.
const amountDisplay = computed<string>({
  get: () => (amountInput.value > 0 ? formatNumber(amountInput.value, 0) : ''),
  set: (raw: string) => {
    const cleaned = raw.replace(/\./g, '').replace(',', '.')
    const parsed = Number(cleaned)
    amountInput.value = Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  },
})

const ranking = computed(() =>
  rankExchanges(rates.value, currency.value, operation.value, amountInput.value)
)
const topRanked = computed(() => ranking.value.ranked.slice(0, 5))

const rankingHeading = computed(() =>
  operation.value === 'buy'
    ? `${t('bestToBuy')} ${currency.value}`
    : `${t('bestToSell')} ${currency.value}`
)

function formatNumber(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return ''
  return new Intl.NumberFormat('es-UY', { minimumFractionDigits: 0, maximumFractionDigits }).format(
    value
  )
}
function formatUyu(value: number): string {
  return `$ ${formatNumber(value, 2)}`
}

// Map locale to the backend language code.
const apiLang = computed<string>(() => {
  const loc = locale.value
  if (loc.startsWith('en')) return 'en'
  if (loc.startsWith('pt')) return 'pt'
  return 'es'
})

// AI prose: lazy, client-only, never blocks SSR. Refetches when the key changes.
const aiUrl = computed(
  () =>
    `/api/where-to-change?currency=${encodeURIComponent(currency.value)}&op=${operation.value}&lang=${apiLang.value}`
)
const { data: aiData, pending: aiPending } = useLazyFetch<{ recommendation: string | null }>(
  aiUrl,
  { server: false }
)

marked.setOptions({ breaks: true, gfm: true })

const renderedRecommendation = computed<string>(() => {
  const text = aiData.value?.recommendation
  if (!text) return ''
  const html = marked.parse(text.replace(/^\s*\w+GPT\s*:\s*/i, '')) as string
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'code'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
})

// Default to USD if quoted, otherwise the first available currency — once the
// shared dataset arrives.
watch(
  rates,
  rows => {
    if (rows.length && !rows.some(r => r.code === 'USD')) {
      const first = currencyItems.value[0]
      if (first) currency.value = first.value
    }
  },
  { immediate: true }
)

// GA4: a deliberate change of operation/currency means the visitor is actually
// using the "where to change" recommender — high-signal engagement.
const trackWtc = useTrack()
watch([operation, currency], ([op, cur]) => {
  trackWtc('where_to_change', { operation: op, currency: cur })
})
</script>

<style scoped>
/* Same band and surface as the AI section above it (AIInsights.vue). */
.where-to-change-section {
  background: rgba(var(--v-theme-on-surface), 0.025);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.wtc-card {
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
}

/* A desktop puts the question at the left and the answer at the right: the page's column is wide
   enough for both, and a single 1200 px row would leave the house and its total too far apart. */
.wtc-layout {
  display: grid;
  gap: 24px;
}

@media (min-width: 960px) {
  .wtc-layout {
    grid-template: 'controls results' auto 'aside results' 1fr / minmax(0, 5fr) minmax(0, 7fr);
    gap: 24px 40px;
  }

  .wtc-controls {
    grid-area: controls;
    --v-col-gap-y: 16px;
  }

  .wtc-results {
    grid-area: results;
  }

  .wtc-aside {
    grid-area: aside;
  }
}

.wtc-item {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
}

/* The rate and what it saves are two facts: each keeps its line whole, and on a phone the second goes
   under the first instead of breaking «Ahorrás $ / 81,3» against the total. */
.wtc-rate,
.wtc-savings {
  display: inline-block;
  white-space: nowrap;
}

.wtc-rate {
  margin-right: 8px;
}

/* The subtitle fades its text; the saving is read in the status ink at full strength. */
.wtc-item :deep(.v-list-item-subtitle) {
  opacity: 1;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.wtc-savings {
  color: var(--cu-success-ink);
}

.wtc-ai-content {
  color: rgba(255, 255, 255, 0.9);
  line-height: 1.6;
}

.wtc-ai-content :deep(p) {
  margin-bottom: 0.5rem;
}

.wtc-ai-content :deep(strong) {
  color: #90caf9;
}

.wtc-ai-content :deep(em) {
  color: rgba(255, 255, 255, 0.7);
}

/* Light theme: the card was authored for the dark home canvas (white-alpha
   overlays + light text). Re-skin to a white card on a light band so the
   theme-default dark text reads with full contrast. */
.v-theme--light .wtc-card {
  background: #ffffff;
  border-color: rgba(15, 23, 42, 0.1);
}

.v-theme--light .wtc-item {
  background: rgba(15, 23, 42, 0.03);
  border-color: rgba(15, 23, 42, 0.08);
}

/* Rank-#1 avatar: success green darken-2 (#388e3c) leaves white at 4.11:1 — a
   touch under AA. Drop to #2e7d32 for white text at 5.1:1. */
.v-theme--light .wtc-item :deep(.v-avatar.bg-success) {
  background-color: #2e7d32 !important;
}

.v-theme--light .wtc-ai-content {
  color: rgba(15, 23, 42, 0.9);
}

.v-theme--light .wtc-ai-content :deep(strong) {
  color: #1565c0;
}

.v-theme--light .wtc-ai-content :deep(em) {
  color: rgba(15, 23, 42, 0.65);
}
</style>
