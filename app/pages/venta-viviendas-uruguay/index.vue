<template>
  <PropertySalesDirectory />
</template>
<script setup lang="ts">
// El directorio usa el ancho del marco (layouts/default.vue).
//
// Hasta el 7/12/2026 esta era una ruta PADRE que dibujaba la ficha como hija
// (un NuxtPage hijo cuando había `key`). Para Nuxt volver de la ficha no cambiaba de página,
// así que daba la navegación por terminada en el acto y reponía el scroll con la ficha todavía en
// pantalla: la lista llegaba después y la persona quedaba en el pie (utils/scrollRestore.ts).
// Hermanas, como las de alquileres, autos y motos, el router espera a la lista.
definePageMeta({ wide: true })
</script>
