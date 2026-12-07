<!-- Un aviso de venta en una lista, sobre la tarjeta común de inmuebles (`property/Card.vue`). -->
<template>
  <PropertyCard
    class="sale-card"
    :layout="layout"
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
    :original="property.url"
    :original-label="t('original')"
    :detail-label="t('detail')"
    :image="property.image"
    :viewer="quickView"
    :viewer-label="t('viewPhotos')"
    :no-photo-label="t('noPhoto')"
    @photo="emit('quick-view')"
  >
    <template #price>
      <p class="sale-card__cost">
        <span class="property-card__price">{{ money(property.price) }}</span>
        <span class="property-card__soft">{{ t('price') }}</span>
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
      <p v-if="yieldLine" class="property-card__soft sale-card__yield" data-test="sale-yield">
        <VIcon icon="mdi-cash-sync" size="16" aria-hidden="true" />
        {{ yieldLine }}
      </p>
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
    <VSnackbar v-model="favorites.storageFailed.value" timeout="6000">{{
      t('savedTemporary')
    }}</VSnackbar>
  </PropertyCard>
</template>

<script setup lang="ts">
import {
  propertySaleMoney,
  propertySalePath,
  type PropertySaleAreaBasis,
  type PropertySaleSummary,
} from '~/utils/propertySales'
import { propertyCardDay, propertyCardPlace, type PropertyCardMark } from '~/utils/propertyCard'
import { propertySaleSourceName, propertySalesMessages } from '~/utils/propertySalesMessages'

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
  }>(),
  { areaBasis: 'built', compareable: false, compared: false, quickView: false, layout: 'tile' }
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
/** Rentabilidad estimada (docs/app/PROPERTY_YIELD.md): bruta, y la de un enero en zona de temporada. */
const percent = (value: number) =>
  `${new Intl.NumberFormat(dateLocale(locale.value), { maximumFractionDigits: 1 }).format(value)} %`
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
/** Lo que obliga a mirar dos veces el precio (ocupada, proyecto, reforma): nunca se esconde. */
const marks = computed<PropertyCardMark[]>(() =>
  props.property.conditions.map(id => ({ id, tone: 'warn', text: t(id) }))
)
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
  align-items: center;
  gap: 4px;
}
.sale-card__cost {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 6px;
}
</style>
