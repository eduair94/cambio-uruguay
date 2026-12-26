<!--
  «Vendidos y retirados» en el encabezado de un directorio: los avisos de ese rubro que dejaron de
  ofrecerse, en su propia página (utils/closedPages.ts, docs/app/AVISOS_VENDIDOS.md). En esa página el
  mismo lugar lleva de vuelta a lo que sigue publicado.

    <DirectoryClosedLink page="autos" />
-->
<template>
  <NuxtLink
    :to="{ path: localePath(closed ? target.live : target.path), query: closed ? {} : query }"
    class="cu-link cu-icon-link"
    :data-testid="closed ? 'live-link' : 'closed-link'"
  >
    <VIcon
      :icon="closed ? target.icon : 'mdi-archive-clock-outline'"
      size="16"
      class="d-none d-md-inline-flex"
      aria-hidden="true"
    />
    <span v-if="closed">{{ target.liveLabel }}</span>
    <template v-else>
      <!-- En el teléfono, una palabra: con las dos bajaba de renglón y empujaba el primer precio. -->
      <span class="d-md-none">{{ rented ? 'Alquilados' : 'Vendidos' }}</span>
      <span class="d-none d-md-inline">{{
        rented ? 'Alquilados y retirados' : 'Vendidos y retirados'
      }}</span>
    </template>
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
const closed = useClosed()
const target = computed(() => closedPage(props.page))
const rented = computed(() => target.value.rubro === 'alquileres')
</script>
