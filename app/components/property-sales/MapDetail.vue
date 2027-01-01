<!--
  El aviso elegido en el mapa de ventas: la tarjeta de la lista más lo que sólo trae la ficha
  (descripción, equipamiento, anunciante, servicios cercanos). El marco es el común de los mapas
  (`MapDetailPanel`); flota sobre el mapa o, con `docked`, ocupa la columna de la lista.
-->
<template>
  <MapDetailPanel
    class="sale-map__panel"
    testid="sale-map-detail"
    :title="t('facts')"
    :close-label="t(docked ? 'mapBackToList' : 'close')"
    :busy="pending"
    :fullscreen="fullscreen"
    :docked="docked"
    :reset-on="point?.key ?? null"
    @close="emit('close')"
  >
    <div v-if="pending" class="sale-map-detail__loading">
      <!-- El precio y la zona ya están en el punto: se leen mientras llega el resto. -->
      <p v-if="point" class="sale-map-detail__price cu-num">{{ money(point.price) }}</p>
      <p v-if="point?.currencyInferred" class="text-body-2">{{ t('currencyInferred') }}</p>
      <p v-if="point && place">{{ place }}</p>
      <LoadingState variant="skeleton" type="image, paragraph" :label="t('detailsLoading')" />
    </div>
    <div v-else-if="error" class="sale-map-detail__error" role="alert">
      <VIcon size="32" icon="mdi-home-search-outline" />
      <p>{{ t('mapDetailError') }}</p>
      <VBtn color="primary" variant="tonal" @click="emit('retry')">{{ t('retry') }}</VBtn>
    </div>
    <template v-else-if="property">
      <PropertySalesListingCard
        :property="property"
        :area-basis="areaBasis"
        :rent="rent"
        :layout="cardLayout"
      />
      <p class="sale-map-detail__precision">
        <VIcon size="16" icon="mdi-map-marker-radius-outline" />
        {{ t(property.geo?.precision === 'approximate' ? 'approximate' : 'exact') }}
      </p>
      <p v-if="description" class="sale-map-detail__description">{{ description }}</p>
      <ul v-if="property.amenities.length" class="sale-map-detail__amenities cu-list-reset">
        <li v-for="amenity in property.amenities.slice(0, 10)" :key="amenity">{{ amenity }}</li>
      </ul>
      <PropertyAdvertiserContact v-if="!property.closed" :publisher="property" />
      <PropertyPhoneReveal
        v-if="!property.closed"
        operation="sale"
        :property-key="property.key"
        :title="property.title"
        :has-contact="hasContact"
        :publishers="[property]"
        heading-tag="h4"
        class="my-6"
      />
      <PropertyNearbyServices operation="sale" :property-key="property.key" />
    </template>
  </MapDetailPanel>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import {
  propertySaleMoney,
  type PropertySaleAreaBasis,
  type PropertySaleDetailResponse,
  type PropertySaleMapPoint,
  type PropertySaleMoney,
  type PropertySalesQuery,
} from '~/utils/propertySales'
import { propertyCardPlace } from '~/utils/propertyCard'
import { propertySalesMessages } from '~/utils/propertySalesMessages'

const props = withDefaults(
  defineProps<{
    /** El punto tocado: lo poco que se sabe antes de que llegue el aviso. */
    point: PropertySaleMapPoint | null
    property: PropertySaleDetailResponse['property'] | null
    pending: boolean
    error: boolean
    areaBasis?: PropertySaleAreaBasis
    /** La rentabilidad por alquiler elegida en la lista: la tarjeta dice lo mismo que allá. */
    rent?: PropertySalesQuery['rent']
    fullscreen?: boolean
    docked?: boolean
    /** Viene con la ficha que pidió el mapa: ¿hay un teléfono para revelar con un clic? */
    hasContact?: boolean
  }>(),
  { areaBasis: 'built', rent: '', fullscreen: false, docked: false, hasContact: false }
)
const emit = defineEmits<{ close: []; retry: [] }>()
const { t, locale } = useI18n({ useScope: 'local', messages: propertySalesMessages })
// En la hoja del teléfono la foto va al costado: la tarjeta entera entra sin tapar el mapa. En el
// panel de escritorio (360 px) y en la columna de la lista, arriba.
const { smAndDown } = useDisplay()
const cardLayout = computed(() => (smAndDown.value && !props.docked ? 'row' : 'tile'))
const money = ({ amount, currency }: PropertySaleMoney) =>
  propertySaleMoney(amount, currency, locale.value)
const place = computed(() =>
  props.point
    ? propertyCardPlace(props.point.neighborhood, props.point.locality || props.point.department)
    : ''
)
// 600 caracteres y sin cortar una palabra: el texto entero está en la ficha.
const description = computed(() => {
  const value = props.property?.description?.trim() || ''
  return value.length > 600
    ? `${value
        .slice(0, 600)
        .replace(/\s+\S*$/, '')
        .trimEnd()}…`
    : value
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.sale-map__panel) :where(p) {
    margin: 0;
  }
}
.sale-map-detail__price {
  font-size: var(--cu-font-lead);
  font-weight: 700;
}
.sale-map-detail__loading {
  display: grid;
  gap: 8px;
}
.sale-map-detail__error {
  display: grid;
  justify-items: start;
  gap: 12px;
  padding-top: 4px;
}
.sale-map-detail__precision {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.sale-map-detail__description {
  margin-top: 16px;
  font-size: var(--cu-font-list);
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.sale-map-detail__amenities {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}
.sale-map-detail__amenities li {
  padding: 4px 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: var(--cu-radius-sm, 8px);
  font-size: 0.75rem;
}
</style>
