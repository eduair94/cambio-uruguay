<!--
  Los datos cortos de una tarjeta de aviso (año, kilómetros, caja…). En la fila y en la tarjeta de
  escritorio son una línea separada por «·»; en la lista del teléfono, etiquetas que se leen de un
  vistazo. El dibujo es de assets/css/listing-cards.css. Cada dato va en su elemento: así también se
  traduce por separado.
-->
<template>
  <ul v-if="facts.length" class="cu-listing-card__facts cu-listing-card__meta">
    <li v-for="fact in facts" :key="fact" class="cu-listing-card__fact">{{ fact }}</li>
  </ul>
</template>

<script setup lang="ts">
defineProps<{ facts: readonly string[] }>()
</script>
