<!--
  Qué quiere decir cada estado de un aviso que ya no se ofrece y de dónde sale el tiempo publicado. Lo
  llevan el índice (sin `rubro`: habla de los dos) y la página de cada directorio.
-->
<template>
  <ul class="cu-list cu-measure closed-reading">
    <li>
      <strong>{{ words.done }}, reservado o pausado.</strong> Lo marcó quien publicó el aviso. La
      fecha es el día que lo vimos así.
    </li>
    <li>
      <strong>Ya no está publicado.</strong> Su portal lo dio de baja y nadie dijo por qué: pudo
      {{ words.verb }}, vencer o que lo hayan borrado.
    </li>
    <li>
      <strong>El tiempo publicado</strong> va desde la fecha que da el portal hasta el día que lo
      vimos cerrado. Si el portal no da la fecha, contamos desde que lo vimos por primera vez y
      decimos «o más».
    </li>
    <li>
      <strong>El precio es el último que pedía.</strong> Por cuánto se cerró no lo publica nadie.
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { ClosedRubro } from '~/utils/closedListings'

const props = defineProps<{ rubro?: ClosedRubro }>()
const words = computed(() => {
  if (!props.rubro) return { done: 'Vendido o alquilado', verb: 'venderse o alquilarse' }
  return props.rubro === 'alquileres'
    ? { done: 'Alquilado', verb: 'alquilarse' }
    : { done: 'Vendido', verb: 'venderse' }
})
</script>

<style scoped>
.closed-reading {
  display: grid;
  gap: var(--cu-space-2);
}
</style>
