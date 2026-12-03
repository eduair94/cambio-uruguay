<template>
  <article class="opportunity-card" :aria-labelledby="headingId" data-testid="opportunity-card">
    <ul v-if="labels.length" class="opportunity-card__labels" :aria-label="t('reasons')">
      <li
        v-for="label in labels"
        :key="label.id"
        :class="`opportunity-card__label--${label.tone}`"
        data-testid="opportunity-label"
      >
        {{ label.label }}
      </li>
    </ul>
    <div class="opportunity-card__overview">
      <div class="opportunity-card__photo">
        <!-- La foto abre el visor sin salir del listado; la ficha sigue en el titulo y en el pie. -->
        <button
          v-if="subject.image && !imageFailed"
          type="button"
          class="opportunity-card__open"
          :aria-label="`${t('viewPhotos')}: ${subject.title}`"
          @click="requestPreview"
        >
          <img
            :src="subject.image"
            :alt="subject.title"
            loading="lazy"
            decoding="async"
            width="420"
            height="315"
            referrerpolicy="no-referrer"
            @error="imageFailed = true"
          />
          <span class="opportunity-card__zoom" aria-hidden="true">
            <VIcon icon="mdi-image-multiple-outline" size="15" />
            {{ t('viewPhotos') }}
          </span>
        </button>
        <span v-else class="opportunity-card__no-photo">
          <VIcon icon="mdi-home-outline" size="40" />
          {{ t('noImage') }}
        </span>
        <span v-if="subject.image && !imageFailed" class="opportunity-card__credit">{{
          t('photoCredit', { source: sourceName(subject.source) })
        }}</span>
      </div>
      <div class="opportunity-card__body">
        <p class="opportunity-card__zone">
          {{
            [subject.neighborhood, subject.locality, subject.department]
              .filter((value, index, all) => value && all.indexOf(value) === index)
              .join(' · ')
          }}
        </p>
        <div class="opportunity-card__asking">
          <strong>{{ money(subject.comparisonPrice) }}</strong>
          <span>{{ t(subject.operation === 'rent' ? 'monthly' : 'asking') }}</span>
        </div>
        <h3 :id="headingId">
          <NuxtLink v-if="propertyPath" :to="localePath(propertyPath)">{{ subject.title }}</NuxtLink
          ><a v-else :href="subject.url" target="_blank" rel="noopener noreferrer">{{
            subject.title
          }}</a>
        </h3>
        <p class="opportunity-card__specs">{{ specs(subject) }}</p>
      </div>
      <!--
        Dentro de la grilla y no al principio del resumen: en el teléfono va ANTES de la línea de
        características, para que precio y evidencia entren juntos en la primera pantalla (a
        320×820 quedaba entera debajo del borde). En el escritorio ocupa el ancho entero debajo
        de la foto, en el mismo lugar de siempre.
      -->
      <div v-if="metric && !stale" class="opportunity-card__comparison">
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
        </p>
        <p>
          {{
            t('comparisonEvidence', {
              n: number(analysis.distinctN),
              sellers: number(analysis.sellersN),
            })
          }}
        </p>
      </div>
    </div>
    <div class="opportunity-card__summary">
      <p v-if="subject.operation === 'rent' && subject.expenses" class="opportunity-card__meta">
        {{
          t('rentBreakdown', {
            rent: originalMoney(subject.price),
            expenses: originalMoney(subject.expenses),
          })
        }}
      </p>
      <p class="opportunity-card__meta">
        {{ sourceName(subject.source) }} · {{ t('sourceRead', { date: date(subject.lastSeen) }) }}
      </p>
      <RentalsAvailabilityReport
        v-if="subject.operation === 'rent'"
        :offers="[subject]"
        :summary="subject.availability"
        :title="subject.title"
      />
      <RentalsZoneBars
        :place="{
          department: subject.department,
          neighborhood: subject.neighborhood,
          locality: subject.locality,
        }"
      />
      <div class="opportunity-card__actions cu-actions">
        <VBtn v-if="propertyPath" :to="localePath(propertyPath)" variant="flat" color="primary">{{
          t(subject.operation === 'sale' ? 'saleDetail' : 'detail')
        }}</VBtn
        ><VBtn
          :href="subject.url"
          target="_blank"
          rel="noopener noreferrer"
          variant="text"
          append-icon="mdi-open-in-new"
          >{{ t('original') }}</VBtn
        >
      </div>
    </div>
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
  </article>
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
const imageFailed = ref(false)
const headingId = computed(() => `opportunity-${subject.value.id.replace(/[^\w-]/g, '-')}`)
const propertyPath = computed(() => opportunityPropertyPath(subject.value))
function requestPreview() {
  if (!subject.value.image || imageFailed.value) return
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
.opportunity-card {
  min-width: 0;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.opportunity-card__overview {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 20px;
  padding: 20px 20px 0;
  align-items: start;
}
.opportunity-card__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  list-style: none;
  padding: 16px 20px 0;
  margin: 0;
}
.opportunity-card__labels li {
  max-width: 100%;
  padding: 5px 9px;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.4;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.opportunity-card__labels .opportunity-card__label--value {
  color: #14532d;
  background: #e7f4eb;
}
.opportunity-card__labels .opportunity-card__label--caution {
  color: #713f12;
  background: #fff3d6;
}
.opportunity-card__label-explanations li + li {
  margin-top: 8px;
}
html[data-theme='dark'] .opportunity-card__labels .opportunity-card__label--value {
  color: #b7efcb;
  background: #16392b;
}
html[data-theme='dark'] .opportunity-card__labels .opportunity-card__label--caution {
  color: #ffe3a3;
  background: #49361b;
}
.opportunity-card__photo {
  position: relative;
  height: 172px;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.opportunity-card__open {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: zoom-in;
}
/* La foto hace algo distinto que el resto de la tarjeta: sin cartel, abrir un visor sorprende. */
.opportunity-card__zoom {
  position: absolute;
  top: 8px;
  left: 8px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.7rem;
  font-weight: 700;
  opacity: 0;
  transition: opacity 160ms ease;
}
.opportunity-card__open:hover .opportunity-card__zoom,
.opportunity-card__open:focus-visible .opportunity-card__zoom {
  opacity: 1;
}
@media (hover: none) {
  .opportunity-card__zoom {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .opportunity-card__zoom {
    transition: none;
  }
}
.opportunity-card__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  position: absolute;
  inset: 0;
}
.opportunity-card__no-photo {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 12px;
  font-size: 0.8rem;
  text-align: center;
}
.opportunity-card__credit {
  position: absolute;
  bottom: 0;
  inset-inline: 0;
  background: #121a2e;
  color: #fff !important;
  font-size: 0.68rem;
  padding: 6px 10px;
}
.opportunity-card__body {
  min-width: 0;
}
.opportunity-card__summary {
  padding: 16px 20px 20px;
}
.opportunity-card p {
  margin: 0;
}
.opportunity-card__zone {
  font-size: 0.82rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-card h3 {
  margin: 12px 0 6px;
  font-size: 1rem;
  line-height: 1.45;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.opportunity-card h3 a {
  color: inherit;
  text-decoration: none;
}
.opportunity-card h3 a:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.opportunity-card__specs {
  font-size: 0.83rem;
  line-height: 1.6;
}
.opportunity-card__asking {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 4px;
}
.opportunity-card__asking span {
  font-size: 0.76rem;
  line-height: 1.4;
}
.opportunity-card__asking strong {
  font-size: clamp(1.65rem, 3vw, 2rem);
  line-height: 1.2;
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}
.opportunity-card__asking strong,
.opportunity-card__range dd {
  font-variant-numeric: tabular-nums;
}
.opportunity-card__comparison {
  padding: 12px 0;
  margin-bottom: 8px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* Hija de la grilla de la vista general: el ancho entero debajo de la foto. Los márgenes
   negativos le devuelven la separación que tenía como primer elemento del resumen (16 px arriba
   en vez del `gap` de 20; abajo, los 8 px que absorbían el margen de la línea siguiente). */
.opportunity-card__overview > .opportunity-card__comparison {
  grid-column: 1 / -1;
  margin: -4px 0 -13px;
}
.opportunity-card__comparison p {
  margin-top: 4px;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-card__difference {
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.92rem;
  font-weight: 700;
}
.opportunity-card__comparables strong small {
  display: block;
  font-size: 0.74rem;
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
  font-size: 0.82rem;
}
.opportunity-card__metric-pair dd {
  margin: 4px 0 0;
  font-size: 0.8rem;
}
.opportunity-card__meta {
  margin-top: 5px !important;
  font-size: 0.78rem;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 14px;
}
/* Vuetify's own inline padding stays: the "open in new" append icon sits in a
   negative margin (height / -9), and at 10px it was 6px from the box edge. */
.opportunity-card__actions :deep(.v-btn) {
  min-height: 44px;
  font-size: 0.78rem;
}
.opportunity-card__details {
  width: auto;
  margin: 0 20px 20px;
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
  font-size: 0.84rem;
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
  font-size: 0.78rem;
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
  font-size: 0.76rem;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.opportunity-card__comparables strong {
  font-size: 0.85rem;
  padding-top: 10px;
  white-space: nowrap;
}
.opportunity-card a:focus-visible {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}
@media (max-width: 700px) {
  /* El cuerpo se disuelve en la grilla para que la línea de características vaya a todo el ancho
     debajo de la foto: al lado, en ~170 px, ocupaba tres renglones y empujaba la comparación fuera
     de la primera pantalla. */
  .opportunity-card__overview {
    grid-template-columns: 96px minmax(0, 1fr);
    grid-template-rows: auto auto 1fr auto auto;
    gap: 4px 12px;
    padding: 12px 16px 0;
  }
  /* Precio y evidencia juntos: la comparación sube por encima de la línea de características
     (en el DOM sigue después, que es el orden en que se lee). */
  .opportunity-card__overview > .opportunity-card__comparison {
    grid-row: 4;
    margin: 4px 0;
  }
  .opportunity-card__body {
    display: contents;
  }
  .opportunity-card__photo {
    grid-column: 1;
    grid-row: 1 / 4;
  }
  .opportunity-card__zone,
  .opportunity-card__asking,
  .opportunity-card__body h3 {
    grid-column: 2;
  }
  .opportunity-card__specs {
    grid-column: 1 / -1;
    grid-row: 5;
  }
  .opportunity-card__labels {
    padding: 10px 16px 0;
  }
  /* Más justas, las dos etiquetas entran en una fila a 390 px. */
  .opportunity-card__labels li {
    padding: 3px 8px;
  }
  .opportunity-card__photo {
    height: 136px;
  }
  .opportunity-card__credit {
    font-size: 0.65rem;
    padding: 4px;
  }
  .opportunity-card__summary {
    padding: 12px 16px 16px;
  }
  .opportunity-card__comparison {
    padding-block: 8px;
  }
  .opportunity-card__body h3 {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .opportunity-card__body h3:focus-within {
    -webkit-line-clamp: unset;
    overflow: visible;
  }
  .opportunity-card__details {
    margin-inline: 16px;
  }
  .opportunity-card__comparables li {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .opportunity-card__comparables strong {
    padding-top: 4px;
  }
}
@media (max-width: 360px) {
  .opportunity-card__overview {
    grid-template-columns: 76px minmax(0, 1fr);
    gap: 10px;
  }
  .opportunity-card__asking strong {
    font-size: 1.5rem;
  }
}
</style>
