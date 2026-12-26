<!-- Qué es una visita y qué no: igual en cada página de lo más visto y en su índice. -->
<template>
  <ul class="cu-list">
    <li>
      Una visita es una persona que abrió la ficha o la vista rápida y se quedó al menos tres
      segundos. Cada persona cuenta una vez por día en cada una.
    </li>
    <li>
      Sólo cuenta quien entra desde Uruguay, y se descartan los programas automáticos. Lo que se
      mira en Mercado Libre, Facebook u otros sitios no está acá.
    </li>
    <li v-if="ownSince">
      Contamos nuestras propias visitas desde el <b>{{ viewsDay(ownSince) }}</b
      >. Las de antes son de Google Analytics y son menos, porque ahí sólo está quien aceptó las
      cookies. Por eso un período se compara con el anterior sólo cuando contamos los dos nosotros.
      Cuántos siguieron al sitio original también se cuenta desde ese día.
    </li>
    <li>
      No guardamos quién miró qué: sólo el total de cada día.
      <NuxtLink :to="localePath('/privacidad')" class="cu-link">Privacidad</NuxtLink>.
    </li>
    <li>El ranking se actualiza cada hora. Nadie puede pagar por aparecer.</li>
  </ul>
</template>

<script setup lang="ts">
import { viewsDay } from '~/utils/mostViewed'

defineProps<{ ownSince: string | null }>()
const localePath = useLocalePath()
</script>
