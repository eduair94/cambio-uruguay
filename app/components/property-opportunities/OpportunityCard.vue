<!--
  Una oportunidad: la diferencia de precio y con qué se compara van primero, y el inmueble debajo,
  sobre la tarjeta común (`property/Card.vue`). Los comparables y los motivos se abren al pie.
-->
<template>
  <PropertyCard
    class="opportunity-card"
    :aria-labelledby="headingId"
    data-testid="opportunity-card"
    layout="row"
    photo-first
    :heading-id="headingId"
    :title="subject.title"
    :to="propertyPath && localePath(propertyPath)"
    :place="propertyCardPlace(subject.neighborhood, subject.locality, subject.department)"
    :facts="specs(subject)"
    :marks="marks"
    :marks-label="t('reasons')"
    :source="sourceName(subject.source)"
    :seen="t('seenShort', { date: propertyCardDay(subject.lastSeen, locale) })"
    :seen-at="subject.lastSeen"
    :seen-note="t('sourceRead', { date: date(subject.lastSeen) })"
    :original="subject.url"
    :original-label="t('original')"
    :detail-label="t(subject.operation === 'sale' ? 'saleDetail' : 'detail')"
    :image="subject.image"
    viewer
    :viewer-label="t('viewPhotos')"
    :no-photo-label="t('noImage')"
    :photo-credit="t('photoCredit', { source: sourceName(subject.source) })"
    @photo="requestPreview"
  >
    <template v-if="metric && !stale" #lead>
      <div class="opportunity-card__comparison">
        <strong class="opportunity-card__difference">{{
          t(metric.signal === 'price_per_m2' ? 'belowPerArea' : 'below', {
            n: number(metric.gapPct, 1),
          })
        }}</strong>
        <p>
          <template v-if="metric.signal === 'price_per_m2'"
            >{{ perAreaMoney(metric.value) }} ·
          </template>
          {{ t(metric.signal === 'price_per_m2' ? 'perAreaMedian' : 'median') }}:
          {{
            metric.signal === 'price_per_m2' ? perAreaMoney(metric.median) : money(analysis.median)
          }}
          ·
          {{
            t('comparisonEvidence', {
              n: number(analysis.distinctN),
              sellers: number(analysis.sellersN),
            })
          }}
          · {{ t('notAppraisal') }}
        </p>
      </div>
    </template>
    <template #price>
      <p class="opportunity-card__asking">
        <strong class="property-card__price">{{ money(subject.comparisonPrice) }}</strong>
        <span class="property-card__soft">{{
          subject.operation === 'rent' && subject.expenses
            ? t('rentBreakdown', {
                rent: originalMoney(subject.price),
                expenses: originalMoney(subject.expenses),
              })
            : t(subject.operation === 'rent' ? 'monthly' : 'asking')
        }}</span>
      </p>
    </template>
    <template v-if="subject.operation === 'rent'" #notes>
      <RentalsAvailabilityNotice
        :summary="availability.shownSummary([subject], subject.availability)"
      />
    </template>
    <template v-if="subject.operation === 'rent'" #menu>
      <RentalsAvailabilityReport
        menu
        :offers="[subject]"
        :summary="subject.availability"
        :title="subject.title"
      />
    </template>
    <CollapsibleSection
      class="opportunity-card__details"
      data-testid="opportunity-comparables"
      :title="t('showComparables')"
    >
      <div class="opportunity-card__expanded">
        <section>
          <h4>{{ t('reasons') }}</h4>
          <ul v-if="labels.length" class="opportunity-card__label-explanations">
            <li v-for="label in labels" :key="label.id">
              <strong>{{ label.label }}.</strong> {{ label.explanation }}
            </li>
          </ul>
          <p v-if="exploratory" class="opportunity-card__exploration">
            {{ exploratoryReasons.join(' ') }}
          </p>
          <p>
            {{
              t('referenceReasons', {
                n: number(analysis.distinctN),
                sellers: number(analysis.sellersN),
                min: number(analysis.areaMin, 1),
                max: number(analysis.areaMax, 1),
              })
            }}
          </p>
          <p>{{ t('confidence') }}: {{ t(analysis.confidence) }}. {{ t('confidenceHint') }}</p>
          <p>{{ t('comparisonBand', { n: number(analysis.areaTolerancePct ?? 15) }) }}</p>
          <dl v-if="metric" class="opportunity-card__range">
            <dt>{{ t('range') }} · {{ t(metric.signal) }}</dt>
            <dd>
              {{ metric.signal === 'price_per_m2' ? perAreaMoney(metric.q25) : money(metric.q25) }}
              –
              {{ metric.signal === 'price_per_m2' ? perAreaMoney(metric.q75) : money(metric.q75) }}
            </dd>
          </dl>
          <p class="opportunity-card__meta">{{ t('rangeHint') }}</p>
          <dl class="opportunity-card__metric-pair">
            <div>
              <dt>{{ t('total_price') }}</dt>
              <dd>
                {{ money(subject.comparisonPrice) }} · {{ t('median') }}
                {{ money(analysis.median) }}
              </dd>
              <dd>{{ gap(analysis.gapPct) }}</dd>
            </div>
            <div v-if="analysis.perAreaMedian">
              <dt>{{ t('price_per_m2') }} · {{ t(opportunityAreaKey(subject.area)) }}</dt>
              <dd>
                {{ perAreaMoney(subject.comparisonPrice / subject.area.value) }} · {{ t('median') }}
                {{ perAreaMoney(analysis.perAreaMedian) }}
              </dd>
              <dd>{{ gap(analysis.perAreaGapPct) }}</dd>
            </div>
          </dl>
          <p v-if="analysis.sensitivity" class="opportunity-card__meta">
            {{
              t('sensitivity', {
                sellers: number(analysis.sensitivity.omittedSellersN),
                total: gap(analysis.sensitivity.minimumGapPct),
                area: gap(analysis.sensitivity.minimumPerAreaGapPct),
              })
            }}
          </p>
        </section>
        <RentalsZoneBars
          v-if="!propertyPath"
          :place="{
            department: subject.department,
            neighborhood: subject.neighborhood,
            locality: subject.locality,
          }"
        />
        <section v-if="item.cautions.length">
          <h4>{{ t('limitations') }}</h4>
          <ul>
            <li v-for="caution in item.cautions" :key="caution">{{ t(caution) }}</li>
          </ul>
        </section>
        <section>
          <h4>{{ t('comparableTitle') }}</h4>
          <p class="opportunity-card__meta">{{ t('comparableHint') }}</p>
          <p v-if="item.comparables.length < analysis.distinctN" class="opportunity-card__meta">
            {{
              t('comparableSample', {
                shown: number(item.comparables.length),
                total: number(analysis.distinctN),
              })
            }}
          </p>
          <ol class="opportunity-card__comparables">
            <li v-for="comparable in item.comparables" :key="comparable.id">
              <div>
                <a :href="comparable.url" target="_blank" rel="noopener noreferrer">
                  {{ comparable.title }}
                  <VIcon icon="mdi-open-in-new" size="14" class="ml-1" aria-hidden="true" />
                </a>
                <p>{{ specs(comparable) }}</p>
                <p>{{ sourceName(comparable.source) }} · {{ date(comparable.lastSeen) }}</p>
                <p>
                  {{ t('areaDifference', { n: number(comparable.differences.areaPercent, 1) }) }}
                </p>
                <p
                  v-for="difference in comparable.differences.featureDifferences ?? []"
                  :key="difference.feature"
                >
                  {{
                    t('featureDifference', {
                      feature: t(`feature_${difference.feature}`),
                      subject: featureValue(difference.subject),
                      comparable: featureValue(difference.comparable),
                    })
                  }}
                </p>
              </div>
              <strong
                >{{ money(comparable.comparisonPrice)
                }}<small v-if="metric?.signal === 'price_per_m2'">{{
                  perAreaMoney(comparable.comparisonPrice / comparable.area.value)
                }}</small></strong
              >
            </li>
          </ol>
        </section>
      </div>
    </CollapsibleSection>
  </PropertyCard>
</template>

<script setup lang="ts">
import type {
  OpportunityItem,
  OpportunityMoney,
  OpportunityPublicListing,
  OpportunitySource,
  OpportunitySignal,
} from '~/utils/propertyOpportunities'
import { propertyOpportunityMessages } from '~/utils/propertyOpportunityMessages'
import { propertyCardDay, propertyCardPlace, type PropertyCardMark } from '~/utils/propertyCard'
import { propertyOpportunityLabels } from '~/utils/propertyOpportunityLabels'
import type { PropertyPreviewRequest } from '~/utils/photoViewer'
import {
  opportunityAreaKey,
  opportunityDate,
  opportunityGallerySource,
  opportunityMoney,
  opportunityNumber,
  opportunityPropertyPath,
  opportunitySourceLabels,
  opportunityPrimaryMetric,
} from '~/utils/propertyOpportunityPresentation'

const props = defineProps<{
  item: OpportunityItem
  signal?: 'all' | OpportunitySignal
  stale?: boolean
}>()
const { t, te, locale } = useI18n({ useScope: 'local', messages: propertyOpportunityMessages })
const localePath = useLocalePath()
const availability = useRentalAvailability()
const subject = computed(() => props.item.subject)
const analysis = computed(() => props.item.analysis)
const labels = computed(() => {
  const result = propertyOpportunityLabels(props.item, {
    locale: locale.value,
    selectedSignal: props.signal,
    stale: props.stale,
  })
  // Common expenses are already itemized below. Reserve badges for the
  // selection criteria and evidence level instead of repeating that metadata.
  return [...(result.primary ? [result.primary] : []), ...result.secondary].filter(
    label => label.id !== 'expenses_known'
  )
})
const marks = computed<PropertyCardMark[]>(() =>
  labels.value.map(label => ({
    id: label.id,
    text: label.label,
    tone: label.tone === 'value' ? 'good' : label.tone === 'caution' ? 'warn' : undefined,
    testid: 'opportunity-label',
  }))
)
const metric = computed(() => opportunityPrimaryMetric(props.item, props.signal))
const exploratory = computed(() => analysis.value.evidenceTier === 'exploratory')
const exploratoryReasons = computed(() => {
  const reasons: string[] = []
  if (analysis.value.distinctN < 8) reasons.push(t('smallSample'))
  if (analysis.value.comparisonScope === 'wider_area') reasons.push(t('widerArea'))
  if (analysis.value.comparisonScope === 'local_context') reasons.push(t('localContext'))
  if (!reasons.length) reasons.push(t('exploratoryHint'))
  return reasons
})
const emit = defineEmits<{ preview: [PropertyPreviewRequest] }>()
const headingId = computed(() => `opportunity-${subject.value.id.replace(/[^\w-]/g, '-')}`)
const propertyPath = computed(() => opportunityPropertyPath(subject.value))
function requestPreview() {
  if (!subject.value.image) return
  emit('preview', {
    title: subject.value.title,
    photos: [
      {
        url: subject.value.image,
        sourceName: sourceName(subject.value.source),
        sourceUrl: subject.value.url,
      },
    ],
    source: opportunityGallerySource(subject.value),
    detailHref: propertyPath.value ? localePath(propertyPath.value) : '',
  })
}
const number = (value: number, digits = 0) => opportunityNumber(value, locale.value, digits)
const originalMoney = (value: OpportunityMoney) => opportunityMoney(value, locale.value)
const money = (value: number) => originalMoney({ amount: value, currency: analysis.value.currency })
const perAreaMoney = (value: number) =>
  `${money(value)} ${t(subject.value.operation === 'rent' ? 'perAreaMonthlyUnit' : 'perAreaUnit')}`
const gap = (value: number) => t(value >= 0 ? 'below' : 'above', { n: number(Math.abs(value), 1) })
const featureValue = (value: string) =>
  /^\d+$/.test(value)
    ? t('parkingCount', { n: Number(value) })
    : t(te(`featureValue_${value}`) ? `featureValue_${value}` : 'featureValue_unknown')
const date = (value: string) => opportunityDate(value, locale.value) || t('unknownDate')
const sourceName = (source: OpportunitySource) => opportunitySourceLabels[source]
function specs(listing: OpportunityPublicListing) {
  return [
    t(listing.propertyType === 'casa' ? 'house' : 'apartment'),
    listing.bedrooms === 0 ? t('studio') : t('beds', { n: listing.bedrooms }),
    listing.bathrooms === 1 ? t('oneBath') : t('baths', { n: listing.bathrooms }),
    `${number(listing.area.value, 1)} ${t(opportunityAreaKey(listing.area))}`,
  ].join(' · ')
}
</script>

<style scoped>
.opportunity-card__label-explanations li + li {
  margin-top: 8px;
}
.opportunity-card__asking {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 6px;
}
/* En el teléfono la foto manda, pero el precio, que es de lo que trata esta tarjeta, tiene que entrar
   en la primera pantalla: 3:2 y el precio pegado a la foto, antes que el lugar y el título
   (tests/e2e/property-opportunities.spec.ts). */
@media (min-width: 360px) and (max-width: 959px) {
  .opportunity-card :deep(.property-card__photo) {
    aspect-ratio: 3 / 2;
  }
  .opportunity-card__asking {
    order: -3;
  }
}
.opportunity-card__comparison p {
  font-size: var(--cu-font-meta);
  color: var(--property-card-soft);
}
/* El dato de la tarjeta. */
.opportunity-card__difference {
  display: block;
  margin-bottom: 2px;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.opportunity-card__comparables strong small {
  display: block;
  font-size: var(--cu-font-label);
  font-weight: 500;
  white-space: normal;
}
.opportunity-card__metric-pair {
  display: grid;
  gap: 14px;
  margin: 16px 0;
}
.opportunity-card__metric-pair dt {
  font-weight: 700;
  font-size: var(--cu-font-meta);
}
.opportunity-card__metric-pair dd {
  margin: 4px 0 0;
  font-size: 0.8rem;
}
.opportunity-card__meta {
  margin-top: 5px !important;
  font-size: var(--cu-font-meta);
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-card__details {
  width: auto;
  margin-bottom: 12px;
}
.opportunity-card__expanded section + section {
  margin-top: 24px;
}
.opportunity-card h4 {
  font-size: 0.95rem;
  margin: 12px 0 10px;
}
.opportunity-card__expanded p,
.opportunity-card__expanded li {
  font-size: var(--cu-font-list);
  line-height: 1.65;
}
.opportunity-card__expanded ul {
  padding-left: 20px;
  margin: 0;
}
.opportunity-card__range {
  margin: 14px 0 0;
}
.opportunity-card__range dt {
  font-size: var(--cu-font-meta);
}
.opportunity-card__range dd {
  margin: 2px 0 0;
  font-weight: 700;
}
.opportunity-card__comparables {
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
}
.opportunity-card__comparables li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  padding: 12px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.opportunity-card__comparables a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  overflow-wrap: anywhere;
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.opportunity-card__comparables p {
  font-size: var(--cu-font-label);
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-card__comparables strong {
  font-size: var(--cu-font-list);
  padding-top: 10px;
  white-space: nowrap;
}
.opportunity-card a:focus-visible {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}
@media (min-width: 960px) {
  .opportunity-card__details {
    margin-bottom: 0;
  }
  .opportunity-card__difference {
    font-size: 1.25rem;
  }
}
@media (max-width: 700px) {
  .opportunity-card__comparables li {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .opportunity-card__comparables strong {
    padding-top: 4px;
  }
}
</style>
