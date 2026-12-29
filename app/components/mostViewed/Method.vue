<!-- Qué es una visita y qué no: igual en cada página de lo más visto y en su índice. -->
<template>
  <BulletList>
    <li>
      Una visita es una persona que abrió la ficha o la vista rápida y se quedó al menos tres
      segundos. Cada persona cuenta una vez por día en cada una.
    </li>
    <li>
      Sólo cuenta quien entra desde Uruguay, y se descartan los programas automáticos. Las visitas
      que un aviso recibe en Mercado Libre, Facebook u otros sitios no están incluidas.
    </li>
    <li v-if="sold">
      Un aviso que se vendió, se alquiló, se reservó o se dio de baja conserva su puesto, con lo que
      le pasó y su último precio. Ya no suma visitas. Si no sabemos qué pasó con él, sale de la
      lista.
    </li>
    <li v-if="ownSince">
      Este sitio cuenta sus propias visitas y los clics hacia el aviso original desde el
      <b>{{ viewsDay(ownSince) }}</b
      >.
    </li>
    <li v-if="ownSince">
      Las visitas anteriores a esa fecha salen de Google Analytics y son menos, porque sólo incluyen
      a quien aceptó las cookies. Por eso un período se compara con el anterior sólo si las visitas
      de los dos las contó este sitio.
    </li>
    <li>
      No guardamos quién miró qué: sólo el total de cada día.
      <NuxtLink :to="localePath('/privacidad')" class="cu-link">Privacidad</NuxtLink>.
    </li>
    <li>El ranking se actualiza cada hora. Nadie puede pagar por aparecer.</li>
  </BulletList>
</template>

<script setup lang="ts">
import { viewsDay } from '~/utils/mostViewed'

defineProps<{
  ownSince: string | null
  /** Hay avisos que se venden: una tienda, un modelo o una cuenta, no. */
  sold?: boolean
}>()
const localePath = useLocalePath()
</script>
