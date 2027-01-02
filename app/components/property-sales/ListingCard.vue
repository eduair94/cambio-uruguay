<!-- Un aviso de venta en una lista, sobre la tarjeta común de inmuebles (`property/Card.vue`). -->
<template>
  <PropertyCard
    class="sale-card"
    :layout="layout"
    :photo-first="photoFirst"
    :data-sale-key="property.key"
    :title="property.title"
    :to="localePath(propertySalePath(property.key))"
    :place="
      propertyCardPlace(property.neighborhood, property.locality || property.department) ||
      t('unknown')
    "
    :facts="facts"
    :marks="marks"
    :source="propertySaleSourceName(property.source)"
    :seller="seller"
    :seen="t('seenShort', { date: propertyCardDay(property.lastSeen, locale) })"
    :seen-at="property.lastSeen"
    :seen-note="`${t('read')}: ${readDate}`"
    :original="property.closed && !closedLinkWorks(property.closed) ? '' : property.url"
    :original-label="t('original')"
    :detail-label="t(quickView ? 'quickDetail' : 'detail')"
    :image="property.image"
    :viewer="quickView"
    :quick-view="quickView"
    :viewer-label="t('viewPhotos')"
    :no-photo-label="t('noPhoto')"
    @photo="emit('quick-view')"
    @quick-view="emit('quick-view')"
  >
    <template #price>
      <ClosedMark :closed="property.closed" />
      <p class="sale-card__cost">
        <span class="property-card__price">{{ money(property.price) }}</span>
        <span class="property-card__soft">{{ t('price') }}</span>
      </p>
      <p v-if="property.currencyInferred" class="property-card__soft">
        {{ t('currencyInferred') }}
      </p>
      <p v-if="area" class="property-card__soft">
        {{
          t('perArea', {
            price: money({
              amount: property.price.amount / area,
              currency: property.price.currency,
            }),
            basis: t(areaBasis),
          })
        }}
      </p>
      <p class="property-card__soft">
        {{
          property.expenses ? `${t('expenses')}: ${money(property.expenses)}` : t('expensesUnknown')
        }}
      </p>
      <!-- Lo que el texto del aviso ofrece para pagarla (utils/advertFacts.ts). -->
      <p v-if="financing" class="property-card__soft sale-card__yield" data-test="sale-financing">
        <VIcon icon="mdi-cash-multiple" size="16" aria-hidden="true" />
        <span>
          Financia: <span>{{ financing }}</span>
        </span>
      </p>
      <p
        v-if="yieldLine && !roi && !(rentalDeal && dealShown)"
        class="property-card__soft sale-card__yield"
        data-test="sale-yield"
      >
        <VIcon icon="mdi-cash-sync" size="16" aria-hidden="true" />
        {{ yieldLine }}
      </p>
    </template>
    <!-- En la lista de oportunidades para alquilar, la cuenta que la ordena y por qué está ahí. -->
    <template v-if="rentalDeal && dealShown" #notes>
      <div class="sale-card__roi" data-test="sale-rental-deal">
        <p class="sale-card__roi-figure">
          <strong>{{ rentalDeal.pct }}</strong>
          <span>{{ rentalDeal.pctLabel }}</span>
        </p>
        <p class="sale-card__roi-figure">
          <strong>{{ rentalDeal.income }}</strong>
          <span>{{ rentalDeal.incomeLabel }}</span>
        </p>
        <p class="sale-card__roi-basis">
          {{ rentalDeal.basis }} {{ rentalDeal.zone }} {{ rentalDeal.price }}
        </p>
      </div>
    </template>
    <!-- En la lista de lo que se vende en pozo: contra una terminada, y cuándo se entrega. -->
    <template v-else-if="presale && presaleShown" #notes>
      <div class="sale-card__roi" data-test="sale-presale">
        <p class="sale-card__roi-figure">
          <strong>{{ presale.gap }}</strong>
          <span>{{ presale.gapLabel }}</span>
        </p>
        <p class="sale-card__roi-figure">
          <strong>{{ presale.delivery }}</strong>
          <span>{{ presale.deliveryLabel }}</span>
        </p>
        <p class="sale-card__roi-basis">{{ presale.total }} {{ presale.rent }}</p>
      </div>
    </template>
    <!-- Con la rentabilidad encendida, las cifras del alquiler elegido: lo que ordena la lista. -->
    <template v-else-if="roi" #notes>
      <div class="sale-card__roi" data-test="sale-roi">
        <p class="sale-card__roi-figure">
          <strong>{{ roi.pct }}</strong>
          <span>{{ roi.pctLabel }}</span>
        </p>
        <p class="sale-card__roi-figure">
          <strong>{{ roi.income }}</strong>
          <span>{{ roi.incomeLabel }}</span>
        </p>
        <p class="sale-card__roi-basis">{{ roi.payback }} · {{ roi.sample }}</p>
      </div>
    </template>
    <template #photo-action>
      <VBtn
        class="sale-card__save"
        :aria-label="`${t(favorites.has(property.key) ? 'unsave' : 'save')}: ${property.title}`"
        :aria-pressed="favorites.has(property.key)"
        :icon="favorites.has(property.key) ? 'mdi-heart' : 'mdi-heart-outline'"
        size="44"
        variant="text"
        color="link"
        @click="favorites.toggle(property.key)"
      />
    </template>
    <VCheckbox
      v-if="compareable"
      :model-value="compared"
      :label="t('selectCompare')"
      hide-details
      @update:model-value="$emit('compare', property.key)"
    />
    <VSnackbar v-model="favorites.limited.value" timeout="4000">{{ t('savedLimit') }}</VSnackbar>
    <VSnackbar v-model="favorites.notStored.value" timeout="6000">{{
      t('savedTemporary')
    }}</VSnackbar>
  </PropertyCard>
</template>

<script setup lang="ts">
import { advertFinancingShort } from '~/utils/advertFacts'
import {
  propertySaleMoney,
  propertySalePath,
  type PropertySaleAreaBasis,
  type PropertySaleSummary,
} from '~/utils/propertySales'
import { closedLinkWorks } from '~/utils/closedScope'
import { propertyCardDay, propertyCardPlace, type PropertyCardMark } from '~/utils/propertyCard'
import { propertyDealCardMark } from '~/utils/propertyDealText'
import { rentFigures, type RentBasis } from '~/utils/propertyRentability'
import { propertySaleRentTexts, rentPercent } from '~/utils/propertySaleRentText'
import { propertySaleSourceName, propertySalesMessages } from '~/utils/propertySalesMessages'
import { presaleMarks, presaleTexts } from '~/utils/presale'
import { rentalDealMarks, rentalDealTexts } from '~/utils/rentalDealText'
import { rentalTight } from '~/utils/rentalPresentation'

const props = withDefaults(
  defineProps<{
    property: PropertySaleSummary
    areaBasis?: PropertySaleAreaBasis
    compareable?: boolean
    compared?: boolean
    /** La foto abre la vista rápida de la lista (docs/app/MODO_REPASO.md); sin ella, la ficha. */
    quickView?: boolean
    /** Desde 960 px: `tile` (foto arriba, para grillas) o `row` (foto a la izquierda). */
    layout?: 'tile' | 'row'
    /** En el teléfono, la foto a lo ancho arriba (las listas); sin esto, la fila compacta (el mapa). */
    photoFirst?: boolean
    /** La rentabilidad por alquiler elegida en la lista: sus cifras pasan al frente. '' = apagada. */
    rent?: '' | RentBasis
    /** La lista es la de oportunidades para alquilar: la cuenta de cada una va a la vista. */
    dealShown?: boolean
    /** La lista es la de viviendas en pozo: la comparación de cada una va a la vista. */
    presaleShown?: boolean
  }>(),
  {
    areaBasis: 'built',
    compareable: false,
    compared: false,
    quickView: false,
    layout: 'tile',
    photoFirst: false,
    rent: '',
    dealShown: false,
    presaleShown: false,
  }
)
const emit = defineEmits<{ compare: [key: string]; 'quick-view': [] }>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const localePath = useLocalePath()
const favorites = usePropertySaleFavorites()

const money = ({ amount, currency }: PropertySaleSummary['price']) =>
  propertySaleMoney(amount, currency, locale.value)
const area = computed(() => props.property.areas[props.areaBasis])
const facts = computed(() => {
  const { propertyType, bedrooms, bathrooms } = props.property
  return [
    t(propertyType),
    bedrooms === 0 ? t('studio') : bedrooms && t('bedroomCount', { n: bedrooms }, bedrooms),
    bathrooms && t('bathroomCount', { n: bathrooms }, bathrooms),
    area.value ? `${area.value} m²` : t('areaUnknown'),
  ]
    .filter(Boolean)
    .join(' · ')
})
const financing = computed(() => advertFinancingShort(props.property.advert))
/** Rentabilidad estimada (docs/app/PROPERTY_YIELD.md): bruta, y la de un enero en zona de temporada. */
const percent = (value: number) => rentalTight(rentPercent(value, locale.value))
const yieldLine = computed(() => {
  const estimate = props.property.rentability
  if (!estimate) return ''
  return [
    estimate.annual && t('yieldChip', { pct: percent(estimate.annual.grossPct) }),
    estimate.season && t('seasonChip', { pct: percent(estimate.season.januaryPct) }),
  ]
    .filter(Boolean)
    .join(' · ')
})
/** Con la rentabilidad encendida, las cifras del alquiler elegido (utils/propertySaleRentText.ts). */
const roi = computed(() => {
  const figures = props.rent ? rentFigures(props.property.rentability, props.rent) : null
  return figures
    ? propertySaleRentTexts(figures, (key, values) => t(key, values ?? {}), locale.value)
    : null
})
const rentalDeal = computed(() =>
  rentalDealTexts(
    props.property.rentability,
    props.property,
    (key, values) => t(key, values ?? {}),
    locale.value
  )
)
const presale = computed(() =>
  presaleTexts(props.property.presale, (key, values) => t(key, values ?? {}), locale.value)
)
/**
 * Lo que obliga a mirar dos veces el precio (ocupada, proyecto, reforma): nunca se esconde. Con la
 * rentabilidad a la vista se suma el precio que queda lejos del de sus parecidas: un precio bajo
 * infla el porcentaje y uno alto lo achica, y el lector tiene que saberlo antes de comparar.
 */
const marks = computed<PropertyCardMark[]>(() => {
  const position = roi.value && props.property.rentability?.pricePosition
  const said = props.property.conditions.map(id => ({ id, tone: 'warn' as const, text: t(id) }))
  // En la lista de pozo todas lo son: el bloque de cifras ya lo dice.
  const conditions = props.presaleShown ? said.filter(({ id }) => id !== 'project') : said
  return [
    ...propertyDealCardMark(props.property.deal, t, locale.value),
    ...rentalDealMarks(rentalDeal.value, props.dealShown, (key, values) => t(key, values ?? {})),
    ...presaleMarks(presale.value, (key, values) => t(key, values ?? {})),
    ...conditions,
    ...(position === 'below'
      ? [{ id: 'roi-below', tone: 'warn' as const, text: t('roiBelow'), note: t('roiBelowNote') }]
      : position === 'premium'
        ? [{ id: 'roi-premium', text: t('roiPremium'), note: t('roiPremiumNote') }]
        : []),
  ]
})
const seller = computed(() =>
  [props.property.sellerName, props.property.ownerDirect?.declared && t('owner')]
    .filter(Boolean)
    .join(' · ')
)
const readDate = computed(() =>
  new Intl.DateTimeFormat(dateLocale(locale.value), {
    dateStyle: 'medium',
    timeZone: 'America/Montevideo',
  }).format(new Date(props.property.lastSeen))
)
</script>

<style scoped>
.sale-card__yield {
  display: flex;
  /* El ícono va con el primer renglón: el texto ocupa dos o tres en la tarjeta angosta. */
  align-items: flex-start;
  gap: 4px;
}
/* Un recuadro quieto, sin borde ni sombra: es una estimación nuestra, no un dato del aviso. Del
   ancho de la tarjeta (las notas se alinean al inicio) y con las dos cifras a la par. */
.sale-card__roi {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 12px;
  justify-self: stretch;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.sale-card__roi-figure {
  display: grid;
  color: var(--property-card-soft);
  font-size: 0.75rem;
  line-height: 1.35;
}
.sale-card__roi-figure strong {
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--cu-font-lead);
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}
.sale-card__roi-basis {
  grid-column: 1 / -1;
  color: var(--property-card-soft);
  font-size: 0.75rem;
}
.sale-card__cost {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 6px;
}
</style>
