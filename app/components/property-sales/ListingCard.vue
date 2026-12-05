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
    :viewer="preview"
    :viewer-label="t('viewPhotos')"
    :no-photo-label="t('noPhoto')"
    @photo="requestPreview"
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
import { propertySalePhotoRefs } from '~/utils/propertySalesPhotos'
import type { PropertyPreviewRequest } from '~/utils/photoViewer'

const props = withDefaults(
  defineProps<{
    property: PropertySaleSummary
    areaBasis?: PropertySaleAreaBasis
    compareable?: boolean
    compared?: boolean
    /** La foto abre el visor de quien la contiene; sin él, la foto también lleva a la ficha. */
    preview?: boolean
    /** Desde 960 px: `tile` (foto arriba, para grillas) o `row` (foto a la izquierda). */
    layout?: 'tile' | 'row'
  }>(),
  { areaBasis: 'built', compareable: false, compared: false, preview: false, layout: 'tile' }
)
const emit = defineEmits<{ compare: [key: string]; preview: [PropertyPreviewRequest] }>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const localePath = useLocalePath()
const favorites = usePropertySaleFavorites()

function requestPreview() {
  emit('preview', {
    title: props.property.title,
    photos: propertySalePhotoRefs(props.property),
    source: { kind: 'sale', key: props.property.key },
    detailHref: localePath(propertySalePath(props.property.key)),
  })
}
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
.sale-card__cost {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 6px;
}
</style>
