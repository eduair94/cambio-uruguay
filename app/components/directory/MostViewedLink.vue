<!--
  «Lo más visto» en el encabezado de un directorio (utils/mostViewed.ts, docs/app/MAS_VISTOS.md).

  Sólo desde 960 px: en el teléfono nada nuevo va arriba del primer precio, y ahí llevan la barra «En
  esta sección» (utils/familiaNav.ts), el pie del directorio y el bloque «Cuánto se mira» de cada aviso.

    <DirectoryMostViewedLink page="autos" />
-->
<template>
  <NuxtLink
    :to="localePath(target.path)"
    class="cu-link cu-icon-link most-viewed-link"
    data-testid="most-viewed-link"
  >
    <VIcon icon="mdi-eye-outline" size="16" aria-hidden="true" />
    <span>{{ target.path.endsWith('vistas') ? 'Las más vistas' : 'Los más vistos' }}</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { mostViewedPage, type MostViewedKey } from '~/utils/mostViewed'

const props = defineProps<{ page: MostViewedKey }>()
const localePath = useLocalePath()
const target = computed(() => mostViewedPage(props.page))
</script>

<style scoped>
@media (max-width: 959px) {
  .most-viewed-link {
    display: none;
  }
}
</style>
