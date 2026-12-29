<template>
  <!-- El mismo panel que autos, motos y cortadoras: columna en escritorio, cajón en el celular. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    noun="modelo"
    noun-plural="modelos"
    @apply="apply"
    @clear="clear"
    @update:open="emit('update:open', $event)"
  >
    <DirectoryManySelect
      v-model="draft.modelo"
      search
      :items="modelItems"
      label="Modelo"
      placeholder="Escribí el modelo"
      data-testid="filtro-modelo"
    />
    <DirectoryManySelect
      v-model="draft.estado"
      :items="stateItems"
      label="Estado"
      placeholder="Nuevo y usado"
      data-testid="filtro-estado"
    />
    <DirectoryManySelect
      v-model="draft.marca"
      :items="brandItems"
      label="Marca"
      placeholder="Cualquier marca"
      data-testid="filtro-marca"
    />
    <DirectoryManySelect
      v-model="draft.memoria"
      :items="storageItems"
      label="Memoria"
      placeholder="Cualquier memoria"
      data-testid="filtro-memoria"
    />
    <DirectoryRangeFields
      v-model:min="draft.precioMin"
      v-model:max="draft.precioMax"
      label="Precio en pesos"
      testid="filtro-precio"
    />
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import {
  PHONE_MULTI_KEYS,
  phoneNormalizeQuery,
  phoneStateLabel,
  phoneStorageLabel,
  type PhoneFacet,
  type PhoneFacets,
  type PhoneQuery,
} from '~/utils/phoneDirectory'

const props = withDefaults(
  defineProps<{
    query: PhoneQuery
    facets: PhoneFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: PhoneQuery]; 'update:open': [value: boolean] }>()

const asText = (value: number | null) => (value === null ? '' : String(value))
const toDraft = (query: PhoneQuery) => ({
  estado: multiFilterList(query.estado),
  marca: multiFilterList(query.marca),
  modelo: multiFilterList(query.modelo),
  memoria: multiFilterList(query.memoria),
  precioMin: asText(query.precioMin),
  precioMax: asText(query.precioMax),
})
const draft = reactive(toDraft(props.query))
// La columna de escritorio aplica sola; el cajón del celular espera «Ver N modelos».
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
// Un modelo de una marca que ya no está elegida dejaría la lista vacía sin decir por qué.
watch(
  () => draft.marca,
  brands => {
    if (brands.length)
      draft.modelo = draft.modelo.filter(model =>
        brands.some(brand => model.startsWith(`${brand}-`))
      )
  }
)

/** Las opciones con su conteo, más lo elegido que los demás filtros dejaron sin modelos. */
const options = (
  rows: PhoneFacet[],
  chosen: readonly string[],
  name: (value: string) => string = value => value
) => [
  ...rows.map(({ value, label, count }) => ({ title: `${label} (${count})`, value, label })),
  ...chosen
    .filter(value => !rows.some(row => row.value === value))
    .map(value => ({ title: name(value), value, label: name(value) })),
]
const stateItems = computed(() => options(props.facets.states, draft.estado, phoneStateLabel))
const brandItems = computed(() => options(props.facets.brands, draft.marca))
const modelItems = computed(() => options(props.facets.models, draft.modelo))
const storageItems = computed(() =>
  options(props.facets.storages, draft.memoria, phoneStorageLabel)
)

function apply() {
  const lists = Object.fromEntries(PHONE_MULTI_KEYS.map(name => [name, draft[name].join(',')]))
  emit(
    'apply',
    phoneNormalizeQuery({ ...draft, ...lists, q: props.query.q, orden: props.query.orden })
  )
}
function clear() {
  emit('apply', phoneNormalizeQuery({ orden: props.query.orden }))
}
</script>
