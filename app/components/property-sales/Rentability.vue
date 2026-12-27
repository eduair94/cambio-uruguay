<!--
  ¿Conviene comprarla para alquilar? El calculador de la ficha de venta.

  La estimación (alquiler de las parecidas, enero de temporada) la calcula el job de oportunidades y
  viaja en la ficha (`property.rentability`, docs/app/PROPERTY_YIELD.md); acá sólo corre la cuenta
  con los supuestos que la persona cambia (utils/propertyRentability.ts). Todo el año y temporada son
  dos negocios distintos y se muestran por separado, nunca sumados.
-->
<template>
  <section v-if="estimate" class="sale-yield" aria-labelledby="sale-yield-title">
    <h2 id="sale-yield-title" class="cu-block-title">{{ t('title') }}</h2>
    <p class="sale-yield__lead">{{ t('lead', { zone: zoneName }) }}</p>
    <VAlert
      v-if="estimate.pricePosition"
      type="info"
      variant="tonal"
      density="compact"
      class="sale-yield__position"
      data-test="sale-yield-position"
    >
      {{ t(estimate.pricePosition) }}
    </VAlert>
    <div v-if="deal" class="sale-yield__deal" data-test="sale-yield-deal">
      <h3>{{ t('rentalDealTitle') }}</h3>
      <p>{{ deal.line }}. {{ deal.basis }} {{ deal.price }}</p>
      <template v-if="deal.warnings.length">
        <h4>{{ t('rentalDealBefore') }}</h4>
        <BulletList>
          <li v-for="{ id, text, note } in deal.warnings" :key="id">
            <strong>{{ text }}.</strong> {{ note }}
          </li>
        </BulletList>
      </template>
      <NuxtLink :to="localePath(RENT_DEALS_PATH)" class="sale-yield__zones">
        {{ t('rentalDealAll') }}
        <VIcon icon="mdi-arrow-right" size="18" aria-hidden="true" />
      </NuxtLink>
    </div>
    <VBtnToggle
      v-if="estimate.annual && estimate.season"
      v-model="mode"
      mandatory
      divided
      variant="outlined"
      color="primary"
      density="comfortable"
      class="sale-yield__modes"
    >
      <VBtn value="annual" prepend-icon="mdi-calendar-sync">{{ t('annualTab') }}</VBtn>
      <VBtn value="season" prepend-icon="mdi-white-balance-sunny">{{ t('seasonTab') }}</VBtn>
    </VBtnToggle>

    <div
      v-if="mode === 'annual' && estimate.annual"
      class="sale-yield__body"
      data-test="sale-yield-annual"
    >
      <div class="sale-yield__stats">
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('rentEstimate') }}</span>
          <strong>{{ t('perMonth', { amount: usd(estimate.annual.rentUsd) }) }}</strong>
          <span class="sale-yield__soft">{{
            t('approxPesos', { amount: uyu(estimate.annual.rentUsd) })
          }}</span>
        </div>
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('grossYield') }}</span>
          <strong>{{ pct(annualResult.grossPct) }}</strong>
        </div>
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('netYield') }}</span>
          <strong>{{ pct(annualResult.netPct) }}</strong>
        </div>
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('payback') }}</span>
          <strong>{{ paybackText(annualResult.paybackYears) }}</strong>
        </div>
      </div>
      <p class="sale-yield__soft">
        {{ rangeText }}
        <template v-if="estimate.annual.errorPct !== null">{{
          t('expectedError', { pct: pct(estimate.annual.errorPct) })
        }}</template>
        <template v-if="estimate.annual.declaredRentUsd !== null">{{
          t('declaredRent', { amount: usd(estimate.annual.declaredRentUsd) })
        }}</template>
      </p>
      <template v-if="comparableRows.length">
        <h3>{{ t('comparablesTitle') }}</h3>
        <p class="sale-yield__soft">{{ t('comparablesNote') }}</p>
        <ul class="sale-yield__comparables" data-test="sale-yield-comparables">
          <li v-for="row in comparableRows" :key="row.key">
            <NuxtLink :to="localePath(rentalPropertyPath(row.key))">{{ row.title }}</NuxtLink>
            <span class="sale-yield__soft">{{ row.facts }}</span>
            <span class="sale-yield__asks">
              <strong>{{ row.asks }}</strong>
              <span class="sale-yield__soft">{{ row.adjusted }}</span>
            </span>
          </li>
        </ul>
      </template>
      <VAlert
        v-if="estimate.annual.summerMarket"
        type="info"
        variant="tonal"
        density="compact"
        data-test="sale-yield-summer-market"
      >
        {{ t('summerMarket') }}
      </VAlert>
      <CollapsibleSection
        :title="t('yourNumbers')"
        icon="mdi-tune-variant"
        class="sale-yield__inputs"
      >
        <div class="sale-yield__fields">
          <VTextField
            v-model.number="annual.monthlyRentUsd"
            :label="t('monthlyRent')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="annual.purchaseCostsPct"
            :label="t('purchaseCosts')"
            :hint="t('purchaseCostsHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="annual.vacancyMonths"
            :label="t('vacancy')"
            :hint="t('vacancyHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="annual.adminPct"
            :label="t('admin')"
            :hint="t('adminHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="annual.expensesUsd"
            :label="t('expenses')"
            :hint="advertExpenses === null ? t('expensesUnknown') : t('expensesAnnualHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="annual.propertyTaxesUsd"
            :label="t('propertyTaxes')"
            :hint="t('propertyTaxesHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="annual.maintenancePct"
            :label="t('maintenance')"
            :hint="t('maintenanceHint')"
            v-bind="numberField"
          />
          <VSelect
            v-model="annual.taxMode"
            :items="taxItems"
            :label="t('tax')"
            :hint="t('taxHint')"
            persistent-hint
            variant="outlined"
            density="comfortable"
          />
        </div>
      </CollapsibleSection>
      <h3>{{ t('breakdown') }}</h3>
      <dl class="sale-yield__breakdown">
        <div>
          <dt>{{ t('grossIncome') }}</dt>
          <dd>{{ usd(annualResult.grossIncomeUsd) }}</dd>
        </div>
        <div>
          <dt>{{ t('costs') }}</dt>
          <dd>− {{ usd(annualResult.costsUsd) }}</dd>
        </div>
        <div>
          <dt>{{ t('incomeTax') }}</dt>
          <dd>− {{ usd(annualResult.taxUsd) }}</dd>
        </div>
        <div class="sale-yield__total">
          <dt>{{ t('netIncome') }}</dt>
          <dd>{{ usd(annualResult.netIncomeUsd) }}</dd>
        </div>
        <div>
          <dt>{{ t('invested') }}</dt>
          <dd>{{ usd(annualResult.invested) }}</dd>
        </div>
      </dl>
    </div>

    <div
      v-if="mode === 'season' && estimate.season"
      class="sale-yield__body"
      data-test="sale-yield-season"
    >
      <div class="sale-yield__stats">
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('januaryEstimate') }}</span>
          <strong>{{ usd(estimate.season.januaryUsd) }}</strong>
        </div>
        <div v-if="estimate.season.februaryUsd" class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('februaryEstimate') }}</span>
          <strong>{{ usd(estimate.season.februaryUsd) }}</strong>
        </div>
        <div v-if="estimate.season.reveillonUsd" class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('reveillonEstimate') }}</span>
          <strong>{{ usd(estimate.season.reveillonUsd) }}</strong>
          <span class="sale-yield__soft">{{ t('reveillonNote') }}</span>
        </div>
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('netYield') }}</span>
          <strong>{{ pct(seasonResult.netPct) }}</strong>
        </div>
        <div class="sale-yield__stat">
          <span class="sale-yield__label">{{ t('payback') }}</span>
          <strong>{{ paybackText(seasonResult.paybackYears) }}</strong>
        </div>
      </div>
      <p class="sale-yield__januaries">
        {{
          t('januaries', {
            pct: pct(estimate.season.januaryPct),
            n: decimal(estimate.season.januaries, 0),
          })
        }}
        {{ t('reportCompare') }}
      </p>
      <p class="sale-yield__soft">
        {{
          t('januaryRange', {
            low: usd(estimate.season.q25Usd),
            high: usd(estimate.season.q75Usd),
            n: estimate.season.n,
            scope: t(`scope${estimate.season.scope}`),
          })
        }}
      </p>
      <p class="sale-yield__soft" data-test="sale-yield-registry">
        {{ t('seasonRegistry') }}
        <NuxtLink :to="localePath('/registro-alquiler-turistico-uruguay')" class="cu-link">{{
          t('seasonRegistryLink')
        }}</NuxtLink>
      </p>
      <CollapsibleSection
        :title="t('yourNumbers')"
        icon="mdi-tune-variant"
        class="sale-yield__inputs"
      >
        <div class="sale-yield__fields">
          <VTextField
            v-model.number="season.januaryUsd"
            :label="t('januaryRent')"
            v-bind="numberField"
          />
          <VCheckbox
            v-model="includeFebruary"
            :label="t('includeFebruary')"
            density="compact"
            hide-details
          />
          <VTextField
            v-if="includeFebruary"
            v-model.number="februaryUsd"
            :label="t('februaryRent')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="season.commissionPct"
            :label="t('commission')"
            :hint="t('commissionHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="season.expensesUsd"
            :label="t('expenses')"
            :hint="seasonExpensesHint"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="season.purchaseCostsPct"
            :label="t('purchaseCosts')"
            :hint="t('purchaseCostsHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="season.propertyTaxesUsd"
            :label="t('propertyTaxes')"
            :hint="t('propertyTaxesHint')"
            v-bind="numberField"
          />
          <VTextField
            v-model.number="season.maintenancePct"
            :label="t('maintenance')"
            :hint="t('maintenanceHint')"
            v-bind="numberField"
          />
          <VSelect
            v-model="season.taxMode"
            :items="taxItems"
            :label="t('tax')"
            :hint="t('taxHint')"
            persistent-hint
            variant="outlined"
            density="comfortable"
          />
        </div>
      </CollapsibleSection>
      <h3>{{ t('breakdown') }}</h3>
      <dl class="sale-yield__breakdown">
        <div>
          <dt>{{ t('grossIncome') }}</dt>
          <dd>{{ usd(seasonResult.grossIncomeUsd) }}</dd>
        </div>
        <div>
          <dt>{{ t('costs') }}</dt>
          <dd>− {{ usd(seasonResult.costsUsd) }}</dd>
        </div>
        <div>
          <dt>{{ t('incomeTax') }}</dt>
          <dd>− {{ usd(seasonResult.taxUsd) }}</dd>
        </div>
        <div class="sale-yield__total">
          <dt>{{ t('netIncome') }}</dt>
          <dd>{{ usd(seasonResult.netIncomeUsd) }}</dd>
        </div>
        <div>
          <dt>{{ t('invested') }}</dt>
          <dd>{{ usd(seasonResult.invested) }}</dd>
        </div>
      </dl>
    </div>

    <p class="sale-yield__soft">{{ t('noAppreciation') }}</p>
    <p class="sale-yield__sources">
      {{ t('sources') }}:
      <template v-for="(source, index) in sources" :key="source.url">
        <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a
        >{{ index < sources.length - 1 ? ' · ' : '' }}
      </template>
    </p>
    <NuxtLink
      :to="{ path: localePath(PROPERTY_SALES_PATH), hash: '#rentabilidad' }"
      class="sale-yield__zones"
    >
      {{ t('zoneLink') }}
      <VIcon icon="mdi-arrow-right" size="18" aria-hidden="true" />
    </NuxtLink>
  </section>
</template>

<script setup lang="ts">
import type { PropertySaleListing } from '~/utils/propertySales'
import { PROPERTY_SALES_PATH, propertySaleMoney, RENT_DEALS_PATH } from '~/utils/propertySales'
import { rentalDealTexts } from '~/utils/rentalDealText'
import { rentalPropertyPath, rentalTight } from '~/utils/rentalPresentation'
import { dateLocale } from '~/utils/format'
import {
  annualReturn,
  DEFAULT_ASSUMPTIONS,
  expensesInUsd,
  PUNTA_DEL_ESTE_EXPENSES_PCT,
  RENTABILITY_SOURCES,
  seasonReturn,
  type AnnualAssumptions,
  type RentComparable,
  type SeasonAssumptions,
} from '~/utils/propertyRentability'
import { propertyRentabilityMessages } from '~/utils/propertyRentabilityMessages'

const props = withDefaults(
  defineProps<{
    property: PropertySaleListing
    /** The rental adverts behind the estimate that are still published. */
    comparables?: readonly RentComparable[]
  }>(),
  { comparables: () => [] }
)
const { t, locale } = useI18n({ useScope: 'local', messages: propertyRentabilityMessages })
const localePath = useLocalePath()

const estimate = computed(() => props.property.rentability || null)
const mode = ref<'annual' | 'season'>(estimate.value?.annual ? 'annual' : 'season')
const numberField = {
  type: 'number',
  variant: 'outlined',
  density: 'comfortable',
  min: 0,
  persistentHint: true,
} as const

const zoneName = computed(
  () => props.property.neighborhood || props.property.locality || props.property.department
)
const advertExpenses = computed(() =>
  expensesInUsd(props.property.expenses, estimate.value?.usdUyu || 0)
)
/** Summer homes pay their common expenses all year; without the advert's figure, the report's 2 %. */
const seasonFallback = computed(
  () =>
    advertExpenses.value === null &&
    props.property.department === 'Maldonado' &&
    props.property.propertyType === 'apartamento'
)
const seasonExpensesHint = computed(() =>
  seasonFallback.value
    ? t('expensesFallback')
    : advertExpenses.value === null
      ? t('expensesUnknown')
      : t('expensesSeasonHint')
)

function initialAnnual(): AnnualAssumptions {
  const value = estimate.value
  return {
    priceUsd: value?.priceUsd || 0,
    monthlyRentUsd: value?.annual?.rentUsd || 0,
    purchaseCostsPct: DEFAULT_ASSUMPTIONS.purchaseCostsPct,
    vacancyMonths: value?.annual?.summerMarket
      ? DEFAULT_ASSUMPTIONS.summerMarketVacancyMonths
      : DEFAULT_ASSUMPTIONS.vacancyMonths,
    adminPct: DEFAULT_ASSUMPTIONS.adminPct,
    expensesUsd: Math.round(advertExpenses.value ?? 0),
    propertyTaxesUsd: 0,
    maintenancePct: DEFAULT_ASSUMPTIONS.maintenancePct,
    taxMode: DEFAULT_ASSUMPTIONS.taxMode,
  }
}
function initialSeason(): SeasonAssumptions {
  const value = estimate.value
  const priceUsd = value?.priceUsd || 0
  return {
    priceUsd,
    januaryUsd: value?.season?.januaryUsd || 0,
    februaryUsd: 0,
    purchaseCostsPct: DEFAULT_ASSUMPTIONS.purchaseCostsPct,
    commissionPct: DEFAULT_ASSUMPTIONS.seasonCommissionPct,
    expensesUsd: Math.round(
      advertExpenses.value ??
        (seasonFallback.value ? (priceUsd * PUNTA_DEL_ESTE_EXPENSES_PCT) / 100 / 12 : 0)
    ),
    propertyTaxesUsd: 0,
    maintenancePct: DEFAULT_ASSUMPTIONS.maintenancePct,
    taxMode: DEFAULT_ASSUMPTIONS.taxMode,
  }
}
const annual = reactive<AnnualAssumptions>(initialAnnual())
const season = reactive<SeasonAssumptions>(initialSeason())
const includeFebruary = ref(false)
const februaryUsd = ref(estimate.value?.season?.februaryUsd || 0)
watch(
  () => props.property.key,
  () => {
    Object.assign(annual, initialAnnual())
    Object.assign(season, initialSeason())
    includeFebruary.value = false
    februaryUsd.value = estimate.value?.season?.februaryUsd || 0
    mode.value = estimate.value?.annual ? 'annual' : 'season'
  }
)
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const annualResult = computed(() =>
  annualReturn({
    ...annual,
    monthlyRentUsd: num(annual.monthlyRentUsd),
    purchaseCostsPct: num(annual.purchaseCostsPct),
    vacancyMonths: num(annual.vacancyMonths),
    adminPct: num(annual.adminPct),
    expensesUsd: num(annual.expensesUsd),
    propertyTaxesUsd: num(annual.propertyTaxesUsd),
    maintenancePct: num(annual.maintenancePct),
  })
)
const seasonResult = computed(() =>
  seasonReturn({
    ...season,
    januaryUsd: num(season.januaryUsd),
    februaryUsd: includeFebruary.value ? num(februaryUsd.value) : 0,
    purchaseCostsPct: num(season.purchaseCostsPct),
    commissionPct: num(season.commissionPct),
    expensesUsd: num(season.expensesUsd),
    propertyTaxesUsd: num(season.propertyTaxesUsd),
    maintenancePct: num(season.maintenancePct),
  })
)
const taxItems = computed(() => [
  { title: t('taxWithholding'), value: 'withholding' },
  { title: t('taxNet'), value: 'net' },
  { title: t('taxExempt'), value: 'exempt' },
])
const sources = computed(() => [
  RENTABILITY_SOURCES.irpf,
  RENTABILITY_SOURCES.deductions,
  RENTABILITY_SOURCES.infocasas,
])
const decimal = (value: number, digits = 1) =>
  new Intl.NumberFormat(dateLocale(locale.value), { maximumFractionDigits: digits }).format(value)
const pct = (value: number) => `${decimal(value)}\u00A0%`
const usd = (value: number) => rentalTight(propertySaleMoney(value, 'USD', locale.value))
const uyu = (value: number) =>
  rentalTight(propertySaleMoney(value * (estimate.value?.usdUyu || 0), 'UYU', locale.value))
const deal = computed(() =>
  rentalDealTexts(
    estimate.value,
    props.property,
    (key, values) => t(key, values ?? {}),
    locale.value
  )
)
const rangeText = computed(() => {
  const annual = estimate.value?.annual
  if (!annual) return ''
  const sample = { n: annual.n, scope: t(`scope${annual.scope}`) }
  return annual.lowUsd === null || annual.highUsd === null
    ? t('sampleOnly', sample)
    : t('likelyRange', { ...sample, low: usd(annual.lowUsd), high: usd(annual.highUsd) })
})
const comparableRows = computed(() =>
  props.comparables.map(item => ({
    key: item.key,
    title: item.title || item.place,
    facts: [
      item.place,
      item.bedrooms === null
        ? ''
        : t('comparableBedrooms', { n: item.bedrooms }, Math.min(item.bedrooms, 2)),
      item.areaM2 ? `${decimal(item.areaM2, 0)} m²` : '',
    ]
      .filter(Boolean)
      .join(' · '),
    asks: rentalTight(propertySaleMoney(item.price.amount, item.price.currency, locale.value)),
    adjusted: t('comparableAdjusted', { amount: usd(item.adjustedUsd) }),
  }))
)
const paybackText = (years: number | null) =>
  years === null ? t('never') : t('years', { n: decimal(years, 0) })
</script>

<style scoped>
.sale-yield {
  display: grid;
  gap: 12px;
  margin-block: 24px;
  padding: 16px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.sale-yield h2,
.sale-yield h3,
.sale-yield p {
  margin: 0;
}
.sale-yield__modes {
  flex-wrap: wrap;
  height: auto;
}
.sale-yield__body {
  display: grid;
  gap: 12px;
}
.sale-yield__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}
.sale-yield__stat {
  display: grid;
  /* La que trae los pesos abajo tiene un renglón más: sin esto, las otras bajaban su cifra. */
  align-content: start;
  gap: 2px;
}
.sale-yield__stat strong {
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
}
.sale-yield__label,
.sale-yield__soft,
.sale-yield__sources {
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.sale-yield__deal {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(var(--v-theme-success), 0.08);
}
.sale-yield__deal h4 {
  margin: 0;
  font-size: 1rem;
}
.sale-yield__comparables {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}
.sale-yield__comparables li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 16px;
  padding-block: 8px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
.sale-yield__comparables a {
  overflow-wrap: anywhere;
}
.sale-yield__asks {
  display: grid;
  grid-column: 2;
  grid-row: 1 / span 2;
  justify-items: end;
  text-align: end;
  font-variant-numeric: tabular-nums;
}
.sale-yield__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
}
.sale-yield__breakdown {
  display: grid;
  gap: 4px;
  margin: 0;
}
.sale-yield__breakdown div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.sale-yield__breakdown dd {
  margin: 0;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.sale-yield__total {
  font-weight: 600;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  padding-top: 4px;
}
.sale-yield__zones {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  justify-self: start;
  min-height: 44px;
}
</style>
