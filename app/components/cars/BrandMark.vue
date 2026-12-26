<!--
  El logo de una marca de autos en el color del texto, o el ícono de auto si no lo tenemos. Los
  logos están en un solo archivo (public/img/autos/marcas.svg, Simple Icons, CC0): una descarga que
  sirve para todas las páginas. Siempre va al lado del nombre escrito, así que es decorativo.
-->
<template>
  <svg v-if="known" class="brand-mark" :width="size" :height="size" aria-hidden="true">
    <use :href="`/img/autos/marcas.svg#${slug}`" />
  </svg>
  <VIcon v-else class="brand-mark" icon="mdi-car-outline" :size="size" aria-hidden="true" />
</template>

<script setup lang="ts">
import { CAR_BRAND_MARKS } from '~/utils/carBrandPage'

const props = withDefaults(defineProps<{ slug: string; size?: number }>(), { size: 32 })
const known = computed(() => CAR_BRAND_MARKS.has(props.slug))
</script>

<style scoped>
.brand-mark {
  flex: 0 0 auto;
  fill: currentColor;
}
</style>
