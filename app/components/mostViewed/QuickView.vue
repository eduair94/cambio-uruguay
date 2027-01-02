<!--
  La ficha emergente de un aviso del ranking que no tiene página propia: la misma vista rápida de los
  directorios (components/directory/QuickView.vue), con lo que trae el ranking. Un aviso de Facebook suma
  ahí todas sus fotos y lo que escribió el vendedor.
-->
<template>
  <DirectoryQuickView
    v-if="row"
    :open="index !== null"
    :title="row.title"
    :subtitle="row.facts.join(' · ')"
    :pictures="row.image ? [row.image] : []"
    :price="rowPrice(row) || 'Sin precio'"
    :price-label="row.closed && row.price !== null ? 'Pedía' : undefined"
    :facts="facts"
    :text-of="textOf"
    :external-href="row.closed && !closedLinkWorks(row.closed) ? null : row.url"
    external-label="Ver el aviso original"
    :position="(index ?? 0) + 1"
    :total="rows.length"
    :has-prev="(index ?? 0) > 0"
    :has-next="(index ?? 0) < rows.length - 1"
    :no-photo-icon="page.icon"
    :downloadable="false"
    @update:open="open => !open && emit('update:index', null)"
    @prev="move(-1)"
    @next="move(1)"
  >
    <DirectoryInterest
      v-if="index !== null && row.id && !row.closed"
      :directory="directory"
      :item="row.id"
      :links="[row.url]"
      heading-tag="h3"
    />
  </DirectoryQuickView>
</template>

<script setup lang="ts">
import { closedPageOf } from '~/utils/closedPages'
import { closedFacts } from '~/utils/closedQuickView'
import { closedLinkWorks } from '~/utils/closedScope'
import {
  MODEL_PREFIX,
  rowPrice,
  type MostViewedKey,
  type MostViewedPage,
  type MostViewedRow,
} from '~/utils/mostViewed'

const props = defineProps<{
  rows: readonly MostViewedRow[]
  /** El abierto, como índice en `rows`; null cerrado. */
  index: number | null
  page: MostViewedPage
}>()
const emit = defineEmits<{ 'update:index': [value: number | null] }>()

const directory = computed(() => props.page.key as MostViewedKey)
// El último abierto queda dibujado mientras el diálogo se cierra.
const row = shallowRef<MostViewedRow | null>(null)
watch(
  () => (props.index === null ? null : props.rows[props.index]),
  next => {
    if (next) row.value = next
  },
  { immediate: true }
)
/** Lo que escribió el vendedor: un modelo no es un aviso, y uno retirado por su dueño no lo muestra. */
const textOf = computed(() => {
  const { id, closed } = row.value ?? {}
  if (!id || id.startsWith(MODEL_PREFIX) || closed?.state === 'removed') return null
  return descriptionExpected(directory.value, id) ? { feed: directory.value, id } : null
})
const { locale } = useI18n()
/** De un aviso que ya no se ofrece, qué pasó con él; como en las páginas de lo vendido. */
const facts = computed(() => {
  const rubro = closedPageOf(props.page.key)?.rubro
  return row.value?.closed && rubro ? closedFacts(row.value.closed, rubro, locale.value) : []
})
function move(step: number) {
  const next = (props.index ?? 0) + step
  if (props.rows[next]) emit('update:index', next)
}
</script>
