<template>
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="emit('apply', closedNormalizeQuery({ orden: query.orden }))"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar"
      placeholder="Modelo, barrio…"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="filtro-q"
    />
    <DirectoryManySelect
      v-model="draft.rubro"
      :items="closedRubroOptions(counts, query)"
      label="Rubro"
      placeholder="Todos"
      data-testid="filtro-rubro"
    />
    <DirectoryManySelect
      v-model="draft.estado"
      :items="closedEstadoOptions(counts, query)"
      label="Qué pasó"
      placeholder="Todos"
      data-testid="filtro-estado"
    />
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import {
  closedEstadoOptions,
  closedNormalizeQuery,
  closedRubroOptions,
  type ClosedCounts,
  type ClosedQuery,
} from '~/utils/closedListings'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: ClosedQuery
    counts: ClosedCounts
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: ClosedQuery]; 'update:open': [value: boolean] }>()

const toDraft = (query: ClosedQuery) => ({
  // `clearable` deja el campo en null.
  q: query.q as string | null,
  rubro: multiFilterList(query.rubro),
  estado: multiFilterList(query.estado),
})
const draft = reactive(toDraft(props.query))
// La columna de escritorio aplica sola; el cajón del celular espera «Ver N avisos».
const live = useLiveFilters(
  () => draft,
  apply,
  () => !props.mobile
)
watch(
  () => props.query,
  next => {
    Object.assign(draft, toDraft(next))
    live.synced()
  }
)
function apply() {
  emit('apply', closedNormalizeQuery({ ...draft, orden: props.query.orden }))
}
</script>
