<!--
  Los puestos de un ranking. Tocar uno abre su ficha; un aviso sin ficha propia (equipar, cortadoras,
  repuestos) se mira acá mismo, en la ficha emergente de todos los directorios.
-->
<template>
  <ol v-bind="$attrs" class="cu-list-reset mv-list">
    <MostViewedRow
      v-for="(item, index) in items"
      :key="item.row.id"
      :row="item.row"
      :place="index + 1"
      :visits="item.visits"
      :before="item.before"
      :highest="items[0]!.visits"
      :icon="page.icon"
      :photo="page.photo"
      :rubro="rubro"
      @quick-view="open(item.row)"
    />
  </ol>
  <LazyMostViewedQuickView v-if="used" v-model:index="shown" :rows="pageless" :page="page" />
</template>

<script setup lang="ts">
import { closedPageOf } from '~/utils/closedPages'
import type { MostViewedPage, MostViewedRow } from '~/utils/mostViewed'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  page: MostViewedPage
  items: readonly { row: MostViewedRow; visits: number; before?: number | null }[]
}>()

const rubro = computed(() => closedPageOf(props.page.key)?.rubro)
const pageless = computed(() => props.items.map(item => item.row).filter(row => !row.path))
const shown = ref<number | null>(null)
/** La ficha emergente se descarga recién con el primer toque. */
const used = ref(false)
function open(row: MostViewedRow) {
  used.value = true
  shown.value = pageless.value.findIndex(item => item.id === row.id)
}
</script>

<style scoped>
/* En el teléfono cada puesto es una tarjeta (components/directory/ListingRow.vue). */
@media (min-width: 360px) and (max-width: 599px) {
  .mv-list {
    display: grid;
    gap: 16px;
  }
}
</style>
