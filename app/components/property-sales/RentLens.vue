<!--
  «Rentabilidad por alquiler» de /venta-viviendas-uruguay: con qué alquiler se lee la estimación de
  cada aviso (todo el año o temporada) y desde qué porcentaje. Apagada no filtra ni agrega nada.
  Encendida, la lista queda con los avisos que tienen esa estimación, cada tarjeta muestra sus
  cifras y los órdenes por rentabilidad son los de ese alquiler (docs/app/PROPERTY_YIELD.md).

  No decide nada: avisa qué eligió el lector y el directorio arma la búsqueda
  (`propertySalesWithRent`).
-->
<template>
  <div class="sale-rent-lens">
    <p :id="labelId" class="sale-rent-lens__label">{{ t('rentLens') }}</p>
    <div class="sale-rent-lens__controls">
      <VBtnToggle
        :model-value="rent || OFF"
        color="primary"
        class="cu-btn-grid"
        role="group"
        :aria-labelledby="labelId"
        data-testid="sale-rent-lens"
        @update:model-value="emit('update:rent', !$event || $event === OFF ? '' : $event)"
      >
        <VBtn
          v-for="option in OPTIONS"
          :key="option.value"
          :value="option.value"
          :aria-pressed="(rent || OFF) === option.value"
        >
          {{ t(option.label) }}
        </VBtn>
      </VBtnToggle>
      <VSelect
        v-if="rent"
        :model-value="minYield"
        :items="floors"
        :label="t(rent === 'season' ? 'minSeason' : 'minYield')"
        variant="outlined"
        density="compact"
        hide-details
        class="sale-rent-lens__floor"
        data-testid="sale-min-yield"
        @update:model-value="emit('update:minYield', $event)"
      />
      <VCheckbox
        v-if="!phone"
        :model-value="rentDeal"
        :label="t('rentalDeals')"
        density="compact"
        hide-details
        data-testid="sale-rental-deals"
        @update:model-value="emit('update:rentDeal', $event === true)"
      />
    </div>
    <p v-if="rentDeal && !phone" class="sale-rent-lens__hint">{{ t('rentalDealsHint') }}</p>
    <p v-if="rent" class="sale-rent-lens__hint">
      {{ t(rent === 'season' ? 'rentSeasonHint' : 'rentAnnualHint') }}
      <NuxtLink
        :to="{ path: route.path, query: route.query, hash: '#rentabilidad' }"
        class="cu-link"
      >
        {{ t('rentZones') }}
      </NuxtLink>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { RentBasis } from '~/utils/propertyRentability'
import { PROPERTY_SALE_RENT_FLOORS } from '~/utils/propertySales'
import { propertySalesMessages } from '~/utils/propertySalesMessages'

const props = defineProps<{
  /** El alquiler elegido; '' con la rentabilidad apagada. */
  rent: '' | RentBasis
  /** El piso, en porcentaje del precio pedido; `null` sin piso. */
  minYield: number | null
  /** Sólo las oportunidades para alquilar. En el teléfono se eligen en «Filtros» y en el orden. */
  rentDeal: boolean
  phone: boolean
}>()
const emit = defineEmits<{
  'update:rent': [value: '' | RentBasis]
  'update:minYield': [value: number | null]
  'update:rentDeal': [value: boolean]
}>()
const { t } = useI18n({ useScope: 'local', messages: propertySalesMessages })
const route = useRoute()
const labelId = useId()

/**
 * VBtnToggle no distingue '' de «nada elegido»: apagado lleva nombre propio. Sin `mandatory`:
 * tocar otra vez la opción encendida la apaga (llega `undefined`), como la cruz de su chip.
 */
const OFF = 'off'
const OPTIONS = [
  { value: OFF, label: 'rentOff' },
  { value: 'annual', label: 'rentAnnual' },
  { value: 'season', label: 'rentSeason' },
] as const
const floors = computed(() => {
  if (!props.rent) return []
  // Un piso que llegó por la URL y no está en la lista se muestra igual, en su lugar.
  const values = new Set(PROPERTY_SALE_RENT_FLOORS[props.rent])
  if (props.minYield !== null) values.add(props.minYield)
  return [
    { title: t('minYieldAny'), value: null },
    ...[...values].sort((a, b) => a - b).map(value => ({ title: `${value} %`, value })),
  ]
})
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.sale-rent-lens) :where(p) {
    margin: 0;
  }
}
.sale-rent-lens {
  padding-top: 16px;
}
.sale-rent-lens__label {
  margin-bottom: 8px;
  font-size: 0.875rem;
  font-weight: 700;
}
/* 20 px entre renglones: cuando el piso baja al suyo, su rótulo flota 9 px por encima del borde
   del campo y con 8 quedaba tocando el selector de arriba. */
.sale-rent-lens__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px 16px;
}
/* Tres opciones en un renglón desde 320 px (262 px útiles: tres celdas de 72 entran, de 88 no); el
   tope deja el piso al lado en la columna de siempre. */
.sale-rent-lens__controls .cu-btn-grid {
  --cu-btn-grid-min: 4.5rem;
  --cu-btn-grid-max: 22rem;
}
/* Del alto del selector de al lado (44 px), no los 40 de un campo compacto. */
.sale-rent-lens__floor {
  --v-input-control-height: 44px;
  flex: 1 1 14rem;
  max-width: 18rem;
}
.sale-rent-lens__hint {
  max-width: 72ch;
  margin-top: 8px;
  color: rgba(var(--v-theme-on-surface), 0.76);
  font-size: var(--cu-font-meta);
  line-height: 1.55;
}
@media (max-width: 599px) {
  .sale-rent-lens {
    padding-top: 12px;
  }
  .sale-rent-lens__controls .cu-btn-grid,
  .sale-rent-lens__floor {
    max-width: none;
  }
}
/* En el teléfono más angosto la celda mide 87 px: con 12 de aire a cada lado «Temporada» no entra. */
@media (max-width: 359px) {
  .sale-rent-lens__controls .cu-btn-grid > .v-btn {
    padding-inline: 4px;
  }
}
</style>
