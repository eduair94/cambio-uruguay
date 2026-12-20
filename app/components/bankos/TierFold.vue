<!--
  Los textos de descuento de un emisor, sin la cola: los primeros a la vista y el resto en un
  plegable.

  Los tramos llegan ordenados por cuántas marcas cubren, y la cola es larga y fina: en Itaú, 56
  tarjetas de las cuales más de cuarenta decían «1 marca · 1 local» y empujaban la tabla con
  buscador ~6.500 px hacia abajo en un teléfono (medido el 19/12/2026). El plegable es
  `CollapsibleSection`, que es `eager`: la cola sigue en el HTML del servidor.

  Uso: <BankosTierFold :items="group.entries" v-slot="{ item }">…una tarjeta…</BankosTierFold>
-->
<template>
  <slot v-for="(item, i) in fold.head" :key="i" :item="item" />
  <CollapsibleSection v-if="fold.tail.length" :title="tailTitle" class="tier-fold">
    <slot v-for="(item, i) in fold.tail" :key="i" :item="item" />
  </CollapsibleSection>
</template>

<script setup lang="ts" generic="T">
import { foldTail } from '~/utils/foldTail'

const props = defineProps<{ items: T[] }>()

const fold = computed(() => foldTail(props.items))
const tailTitle = computed(() => {
  const n = fold.value.tail.length
  return `Ver ${n === 1 ? 'el otro texto' : `los otros ${n} textos`}, con menos marcas`
})
</script>

<style scoped>
.tier-fold {
  margin-bottom: 8px;
}
</style>
