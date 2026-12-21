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
      :items="options(facets.brands, 'Cualquier marca')"
      label="Marca"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-marca"
      @update:model-value="draft.modelo = ''"
    />
    <VAutocomplete
      v-if="draft.marca && facets.models?.length"
      v-model="draft.modelo"
      :items="options(facets.models, 'Cualquier modelo')"
      label="Modelo"
      density="comfortable"
      variant="outlined"
      hide-details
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
      <VSelect
        v-model="draft.sistema"
        :items="options(facets.systems, 'Todo el auto')"
        label="Parte del auto"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="filtro-sistema"
        @update:model-value="draft.pieza = ''"
      />
      <VAutocomplete
        v-if="facets.pieces?.length"
        v-model="draft.pieza"
        :items="options(facets.pieces, 'Cualquier pieza')"
        label="Pieza"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="filtro-pieza"
      />
      <VSelect
        v-model="draft.estado"
        :items="options(facets.conditions, 'Usados y nuevos')"
        label="Estado"
        density="comfortable"
        variant="outlined"
        hide-details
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
          Más filtros
          <span v-if="moreCount" class="text-medium-emphasis font-weight-regular"
            >({{ moreCount }})</span
          >
        </span>
      </template>
      <div class="d-flex flex-column ga-3 pb-2">
        <template v-if="!query.tipo">
          <VSelect
            v-model="draft.lado"
            :items="options(facets.sides, 'Los dos lados')"
            label="Lado"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VSelect
            v-model="draft.posicion"
            :items="options(facets.positions, 'Adelante y atrás')"
            label="Posición"
            density="comfortable"
            variant="outlined"
            hide-details
          />
        </template>
        <VSelect
          v-model="draft.vendedor"
          :items="options(facets.sources, 'Todos')"
          label="Dónde se publica"
          density="comfortable"
          variant="outlined"
          hide-details
        />
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import {
  carPartsNormalizeQuery,
  carPartsNumber,
  carPartsYears,
  type CarPartsFacet,
  type CarPartsFacets,
  type CarPartsQuery,
} from '~/utils/carPartsDirectory'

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
const toDraft = (query: CarPartsQuery) => ({
  q: query.q as string | null,
  marca: query.marca as string | null,
  modelo: query.modelo as string | null,
  anio: asText(query.anio) as string | null,
  sistema: query.sistema as string,
  pieza: query.pieza as string | null,
  estado: query.estado as string,
  lado: query.lado as string,
  posicion: query.posicion as string,
  precioMin: asText(query.precioMin),
  precioMax: asText(query.precioMax),
  vendedor: query.vendedor as string,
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
  () => [draft.lado, draft.posicion, draft.vendedor].filter(Boolean).length
)
// Abre solo si ya hay alguno puesto: un filtro vigente nunca queda escondido.
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

const options = (rows: CarPartsFacet[] | undefined, all: string) => [
  { title: all, value: '' },
  ...(rows ?? []).map(row => ({
    title: `${row.label} (${carPartsNumber(row.count)})`,
    value: row.value,
  })),
]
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
