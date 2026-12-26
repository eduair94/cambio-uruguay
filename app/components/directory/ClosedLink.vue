<!--
  «Vendidos y retirados» en el encabezado de un directorio: los avisos de ese rubro que dejaron de
  ofrecerse, en su propia página (utils/closedPages.ts, docs/app/AVISOS_VENDIDOS.md).

    <DirectoryClosedLink page="autos" />
-->
<template>
  <NuxtLink
    :to="{ path: localePath(target.path), query }"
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
    <span class="d-md-none">{{ rented ? 'Alquilados' : 'Vendidos' }}</span>
    <span class="d-none d-md-inline">{{
      rented ? 'Alquilados y retirados' : 'Vendidos y retirados'
    }}</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { closedPage, type ClosedPageKey } from '~/utils/closedPages'

const props = withDefaults(
  defineProps<{
    page: ClosedPageKey
    /** Los filtros que la página de cerrados entiende igual (la categoría de equipar). */
    query?: Record<string, string>
  }>(),
  { query: () => ({}) }
)
const localePath = useLocalePath()
const target = computed(() => closedPage(props.page))
const rented = computed(() => target.value.rubro === 'alquileres')
</script>
