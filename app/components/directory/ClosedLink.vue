<!--
  «Vendidos y retirados» en el encabezado de un directorio: los avisos de ese rubro que dejaron de
  ofrecerse (/avisos-vendidos-uruguay, docs/app/AVISOS_VENDIDOS.md).

    <DirectoryClosedLink rubro="autos" />
-->
<template>
  <NuxtLink
    :to="{ path: localePath(CLOSED_PATH), query: { rubro } }"
    class="cu-link cu-icon-link"
    data-testid="closed-link"
  >
    <VIcon
      icon="mdi-archive-clock-outline"
      size="16"
      class="d-none d-md-inline-flex"
      aria-hidden="true"
    />
    <!-- En el teléfono, una palabra: con las dos bajaba de renglón y empujaba el primer precio. -->
    <span class="d-md-none">{{ rubro === 'alquileres' ? 'Alquilados' : 'Vendidos' }}</span>
    <span class="d-none d-md-inline">{{
      rubro === 'alquileres' ? 'Alquilados y retirados' : 'Vendidos y retirados'
    }}</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { CLOSED_PATH, type ClosedRubro } from '~/utils/closedListings'

defineProps<{ rubro: ClosedRubro }>()
const localePath = useLocalePath()
</script>
