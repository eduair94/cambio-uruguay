<template>
  <!-- El panel de los demás directorios. Primero el auto (marca, modelo, año) y después la pieza: es
       el orden en que se pide un repuesto en el mostrador. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="emit('apply', carPartsNormalizeQuery({ tipo: query.tipo, orden: query.orden }))"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Pieza o número OEM"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="filtro-q"
    />
    <VAutocomplete
      v-model="draft.marca"
      :items="brandItems"
      label="Marca"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-marca"
      @update:model-value="draft.modelo = []"
    />
    <DirectoryManySelect
      v-if="draft.marca && (facets.models?.length || draft.modelo.length)"
      v-model="draft.modelo"
      search
      :items="many(facets.models)"
      label="Modelo"
      placeholder="Cualquier modelo"
      data-testid="filtro-modelo"
    />
    <VAutocomplete
      v-model="draft.anio"
      :items="yearItems"
      label="Año del auto"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-anio"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Año del auto"
          text="También salen los avisos que no declaran los años, marcados en su tarjeta"
        />
      </template>
    </VAutocomplete>
    <template v-if="!query.tipo">
      <DirectoryManySelect
        v-model="draft.sistema"
        :items="many(facets.systems)"
        label="Parte del auto"
        placeholder="Todo el auto"
        data-testid="filtro-sistema"
      />
      <DirectoryManySelect
        v-if="facets.pieces?.length || draft.pieza.length"
        v-model="draft.pieza"
        search
        :items="many(facets.pieces)"
        label="Pieza"
        placeholder="Cualquier pieza"
        data-testid="filtro-pieza"
      />
      <DirectoryManySelect
        v-model="draft.estado"
        :items="many(facets.conditions)"
        label="Estado"
        placeholder="Usados y nuevos"
        data-testid="filtro-estado"
      />
      <DirectoryRangeFields
        v-model:min="draft.precioMin"
        v-model:max="draft.precioMax"
        label="Precio en pesos"
        testid="filtro-precio"
      />
    </template>
    <CollapsibleSection v-model:open="moreOpen" class="mt-1" :eager="false">
      <template #title>
        <span data-testid="cr-filters-more">
          {{ moreCount ? `Más filtros (${moreCount})` : 'Más filtros' }}
        </span>
      </template>
      <div class="d-flex flex-column ga-3 pb-2">
        <template v-if="!query.tipo">
          <DirectoryManySelect
            v-model="draft.lado"
            :items="many(facets.sides)"
            label="Lado"
            placeholder="Los dos lados"
          />
          <DirectoryManySelect
            v-model="draft.posicion"
            :items="many(facets.positions)"
            label="Posición"
            placeholder="Adelante y atrás"
          />
        </template>
        <DirectoryManySelect
          v-model="draft.vendedor"
          :items="many(facets.sources)"
          label="Dónde se publica"
          placeholder="Todos"
        />
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { VAutocomplete } from '~/pickers/VAutocomplete'
import {
  carPartsNormalizeQuery,
  carPartsNumber,
  carPartsYears,
  type CarPartsFacet,
  type CarPartsFacets,
  type CarPartsQuery,
} from '~/utils/carPartsDirectory'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: CarPartsQuery
    facets: CarPartsFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: CarPartsQuery]; 'update:open': [value: boolean] }>()

const asText = (value: number | null) => (value === null ? '' : String(value))
// Los de selección múltiple (`CAR_PARTS_MULTI_KEYS`) son listas en el borrador y vuelven a ser el texto
// de la URL al aplicar.
const toDraft = (query: CarPartsQuery) => ({
  q: query.q as string | null,
  marca: query.marca as string | null,
  modelo: multiFilterList(query.modelo),
  anio: asText(query.anio) as string | null,
  sistema: multiFilterList(query.sistema),
  pieza: multiFilterList(query.pieza),
  estado: multiFilterList(query.estado),
  lado: multiFilterList(query.lado),
  posicion: multiFilterList(query.posicion),
  precioMin: asText(query.precioMin),
  precioMax: asText(query.precioMax),
  vendedor: multiFilterList(query.vendedor),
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

const moreCount = computed(
  () => [draft.lado, draft.posicion, draft.vendedor].filter(list => list.length).length
)
// Abre solo si ya hay alguno puesto: un filtro vigente nunca queda escondido.
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

/** `title` es lo que se lee en la lista, con el conteo; `label`, lo que lleva la ficha de lo elegido. */
const many = (rows: CarPartsFacet[] | undefined) =>
  (rows ?? []).map(row => ({
    title: `${row.label} (${carPartsNumber(row.count)})`,
    value: row.value,
    label: row.label,
  }))
const brandItems = computed(() => [
  { title: 'Cualquier marca', value: '' },
  ...many(props.facets.brands),
])
const yearItems = [
  { title: 'Cualquier año', value: '' },
  ...carPartsYears().map(year => ({ title: String(year), value: String(year) })),
]
function apply() {
  // `clearable` y los autocompletados dejan el campo en null.
  const plain = Object.fromEntries(
    Object.entries(draft).map(([name, value]) => [name, value ?? ''])
  )
  emit(
    'apply',
    carPartsNormalizeQuery({ ...plain, tipo: props.query.tipo, orden: props.query.orden })
  )
}
</script>
