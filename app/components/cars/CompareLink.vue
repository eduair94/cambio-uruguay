<template>
  <!-- Con un aviso, un botón y no un enlace: cada tarjeta abría SU comparación (`?autos=<key>`,
       noindex y fuera de robots.txt), una URL por aviso y por idioma. Una granja que ignora
       robots.txt y `nofollow` las recorría igual: del 24 al 25/11/2026 fue 137 de las últimas 250
       sesiones de Clarity, todas de una página y cero toques. Sin `href` no hay URL que descubrir;
       la persona que toca el botón llega a la misma comparación. -->
  <VBtn
    :to="carKey ? undefined : localePath(carComparisonLocation())"
    variant="outlined"
    :size="size"
    prepend-icon="mdi-compare-horizontal"
    class="car-compare-link"
    :aria-label="carKey ? t('compareCar') : undefined"
    @click="openOwnComparison"
  >
    {{ t(carKey ? 'compareOne' : 'compare') }}
  </VBtn>
</template>

<script setup lang="ts">
import { carComparisonLocation } from '~/utils/carComparison'

const props = withDefaults(
  defineProps<{
    carKey?: string
    /** En la ficha va junto al botón del aviso y lleva su altura. */
    size?: 'small' | 'default'
  }>(),
  { carKey: undefined, size: 'small' }
)
const localePath = useLocalePath()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      compareCar: 'Comparar este auto',
      compareOne: 'Comparar',
      compare: 'Comparar autos',
    },
    en: { compareCar: 'Compare this car', compareOne: 'Compare', compare: 'Compare cars' },
    pt: {
      compareCar: 'Comparar este carro',
      compareOne: 'Comparar',
      compare: 'Comparar carros',
    },
  },
})

function openOwnComparison() {
  if (!props.carKey) return
  return navigateTo(localePath(carComparisonLocation(props.carKey)))
}
</script>

<style scoped>
.car-compare-link {
  position: relative;
  z-index: 1;
  align-self: flex-start;
  margin-top: 8px;
}
</style>
