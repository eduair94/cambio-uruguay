<!--
  «En esta página»: los atajos a las secciones de una página larga, debajo de su encabezado.

  Nació en /bicicletas-electricas-uruguay (5/12/2026): en un teléfono la página medía 39.000 px y el
  directorio de avisos, lo que la mayoría viene a mirar, empezaba a los 21.000, sin nada arriba que
  dijera que estaba ahí. Son enlaces de verdad (`#id`): andan sin JavaScript y Atrás vuelve arriba.
  El destino necesita `scroll-margin-top` en la página para no quedar debajo de la barra superior.

    <PageJumps :items="[{ href: '#modelos-title', label: 'Modelos' }]" />
-->
<template>
  <nav class="page-jumps" :aria-label="label">
    <span class="cu-eyebrow">{{ label }}</span>
    <ul class="page-jumps__list cu-list-reset">
      <li v-for="item in items" :key="item.href">
        <VChip :href="item.href" size="small" variant="tonal" :prepend-icon="item.icon">
          {{ item.label }}
        </VChip>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    items: ReadonlyArray<{ href: string; label: string; icon?: string }>
    label?: string
  }>(),
  { label: 'En esta página' }
)
</script>

<style scoped>
.page-jumps {
  display: grid;
  gap: 8px;
  margin-top: 20px;
}
.page-jumps__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
