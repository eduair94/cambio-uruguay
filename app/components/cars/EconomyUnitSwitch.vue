<!--
  El botón chico que cambia el consumo de km/L a L/100 km (y al revés) en el mismo lugar donde se lee:
  la celda «Consumo» de la ficha, la tarjeta, las tablas de los comparadores y los costos. Dice la unidad
  a la que se pasa. La elección es una sola para todo el sitio y se recuerda (useCarEconomyUnit).
-->
<template>
  <VBtn
    class="economy-switch text-none"
    :class="{ 'economy-switch--icon': iconOnly }"
    variant="text"
    :icon="iconOnly ? 'mdi-swap-horizontal' : undefined"
    :prepend-icon="iconOnly ? undefined : 'mdi-swap-horizontal'"
    :size="iconOnly ? 24 : 'x-small'"
    :aria-label="t('showIn', { unit: labels[next].long })"
    :title="t('showIn', { unit: labels[next].short })"
    data-testid="economy-unit-switch"
    @click.stop.prevent="set(next)"
  >
    <template v-if="!iconOnly" #default>{{ labels[next].short }}</template>
  </VBtn>
</template>

<script setup lang="ts">
import { CAR_ECONOMY_UNIT_LABELS, otherEconomyUnit } from '~/utils/carEconomyUnits'

const props = defineProps<{
  /** Un eléctrico: km/kWh y kWh/100 km. */
  electric?: boolean
  /** Sólo el ícono, donde el renglón no da para más (la tarjeta). */
  iconOnly?: boolean
}>()
const { unit, set } = useCarEconomyUnit()
const next = computed(() => otherEconomyUnit(unit.value))
const labels = computed(() => CAR_ECONOMY_UNIT_LABELS[props.electric ? 'electric' : 'fuel'])
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: { showIn: 'Ver el consumo en {unit}' },
    en: { showIn: 'Show fuel consumption in {unit}' },
    pt: { showIn: 'Ver o consumo em {unit}' },
  },
})
</script>

<style scoped>
/* 24 px de blanco táctil (WCAG 2.5.8). Encima del enlace que cubre la tarjeta. */
.economy-switch {
  position: relative;
  z-index: 1;
  min-width: 0;
  min-height: 24px;
  /* El fondo al tocarlo tiene sus 8 px de aire; en el renglón ocupa como si fueran 4. */
  padding: 0 8px;
  margin-inline: -4px;
  /* El margen negativo achica al contenedor que se ajusta al botón (la esquina de la celda): con el
     tope de 100 % de Vuetify la unidad se partía en dos renglones y tapaba el dato. */
  max-width: none;
  white-space: nowrap;
  font-size: var(--cu-font-label);
  letter-spacing: 0;
  color: var(--cu-primary-ink);
}
.economy-switch :deep(.v-btn__prepend) {
  margin-inline: 0 4px;
}
/* La celda de la ficha necesita 156 px para el rótulo, el ícono y la unidad, y a 360 px mide 151:
   en un teléfono angosto queda la unidad sola. */
@media (max-width: 399.98px) {
  .economy-switch:not(.economy-switch--icon) :deep(.v-btn__prepend) {
    display: none;
  }
}
.economy-switch--icon {
  flex: none;
  width: 24px;
  padding: 0;
  margin-inline: 0;
}
.economy-switch--icon :deep(.v-icon) {
  font-size: 18px; /* glyph */
}
</style>
