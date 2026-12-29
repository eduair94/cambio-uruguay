<template>
  <!-- The panel of cars, motos and computers. Which filters it draws depends on the directory
       (`TECNOLOGIA_PAGES`): a monitor has Hz, a console has storage. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="clear"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Modelo o palabra"
      :placeholder="config.modelExample"
      persistent-placeholder
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="filtro-texto"
    />
    <DirectoryManySelect
      v-model="draft.tipo"
      :items="options.tipo"
      :label="config.variantLabel"
      placeholder="Todas las opciones"
      data-testid="filtro-tipo"
    />
    <DirectoryManySelect
      v-if="options.modelo.length"
      v-model="draft.modelo"
      search
      :items="options.modelo"
      label="Modelo"
      placeholder="Cualquier modelo"
      data-testid="filtro-modelo"
    />
    <DirectoryManySelect
      v-model="draft.estado"
      :items="options.estado"
      label="Estado"
      placeholder="Nuevo y usado"
      data-testid="filtro-estado"
    />
    <DirectoryRangeFields
      v-model:min="draft.precioMin"
      v-model:max="draft.precioMax"
      label="Precio en pesos"
      testid="filtro-precio"
    />
    <DirectoryManySelect
      v-if="options.marca.length"
      v-model="draft.marca"
      search
      :items="options.marca"
      label="Marca"
      placeholder="Cualquier marca"
    />
    <DirectoryManySelect
      v-if="config.screen"
      v-model="draft.pantalla"
      :items="options.pantalla"
      label="Tamaño de pantalla"
      placeholder="Cualquier tamaño"
      data-testid="filtro-pantalla"
    />
    <DirectoryManySelect
      v-if="config.engine"
      v-model="draft.cilindrada"
      :items="options.cilindrada"
      label="Cilindrada"
      placeholder="Cualquiera"
      data-testid="filtro-cilindrada"
    />
    <template v-if="config.display">
      <DirectoryManySelect
        v-model="draft.resolucion"
        :items="options.resolucion"
        label="Resolución"
        placeholder="Cualquiera"
      />
      <VSelect
        v-model="draft.hzMin"
        :items="hzItems"
        label="Hz mínimos"
        density="comfortable"
        variant="outlined"
        hide-details
      />
      <DirectoryManySelect
        v-model="draft.panel"
        :items="options.panel"
        label="Panel"
        placeholder="Cualquiera"
      />
      <VCheckbox v-model="draft.curvo" label="Curvo" density="compact" hide-details />
    </template>
    <DirectoryManySelect
      v-if="config.storage"
      v-model="draft.memoria"
      :items="options.memoria"
      label="Memoria"
      placeholder="Cualquiera"
      data-testid="filtro-memoria"
    />
    <VCheckbox
      v-if="config.sim"
      v-model="draft.chip"
      label="Con chip (4G o 5G)"
      density="compact"
      hide-details
    />
    <!-- Opens by itself when one of its filters is set, so none stays hidden. -->
    <CollapsibleSection v-model:open="moreOpen" :eager="false">
      <template #title>
        <span data-testid="tec-filters-more">
          Más filtros <span v-if="moreCount">({{ moreCount }})</span>
        </span>
      </template>
      <div class="d-flex flex-column ga-3 pb-2">
        <DirectoryManySelect
          v-if="options.fuente.length > 1"
          v-model="draft.fuente"
          :items="options.fuente"
          label="Dónde se publica"
          placeholder="Todos los sitios"
        />
        <DirectoryManySelect
          v-if="options.vendedor.length"
          v-model="draft.vendedor"
          search
          :items="options.vendedor"
          label="Tienda"
          placeholder="Cualquier tienda"
        />
        <DirectoryManySelect
          v-if="options.departamento.length"
          v-model="draft.departamento"
          :items="options.departamento"
          label="Departamento"
          placeholder="Todo el país"
        />
        <VSelect
          v-model="draft.dias"
          :items="sinceItems"
          label="Publicado"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VCheckbox v-model="draft.conFoto" label="Con foto" density="compact" hide-details />
        <VCheckbox
          v-model="draft.descuento"
          label="Con precio rebajado"
          density="compact"
          hide-details
        />
        <VCheckbox
          v-model="draft.envioGratis"
          label="Envío gratis"
          density="compact"
          hide-details
        />
        <p class="text-caption text-medium-emphasis mb-0">
          El modelo y los datos técnicos son lo que dice el título: un aviso que no los nombra no
          entra en ese filtro.
        </p>
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import {
  TECNOLOGIA_FLAG_KEYS,
  TECNOLOGIA_HZ_STEPS,
  TECNOLOGIA_MULTI_KEYS,
  TECNOLOGIA_PAGES,
  TECNOLOGIA_SINCE_STEPS,
  tecnologiaNormalizeQuery,
  type TecnologiaFacets,
  type TecnologiaQuery,
} from '~/utils/tecnologia'

const props = withDefaults(
  defineProps<{
    query: TecnologiaQuery
    facets: TecnologiaFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: TecnologiaQuery]; 'update:open': [value: boolean] }>()
const config = computed(() => TECNOLOGIA_PAGES[props.query.categoria])

type MultiKey = (typeof TECNOLOGIA_MULTI_KEYS)[number]
type FlagKey = (typeof TECNOLOGIA_FLAG_KEYS)[number]
const from = <K extends string, V>(keys: readonly K[], value: (key: K) => V) =>
  Object.fromEntries(keys.map(key => [key, value(key)])) as Record<K, V>
const asText = (value: number | null) => (value == null ? '' : String(value))
// Lists in the draft, one text with commas in the query.
const toDraft = (query: TecnologiaQuery) => ({
  q: query.q as string | null,
  precioMin: asText(query.precioMin),
  precioMax: asText(query.precioMax),
  hzMin: asText(query.hzMin),
  dias: asText(query.dias),
  ...from<MultiKey, string[]>(TECNOLOGIA_MULTI_KEYS, key => multiFilterList(query[key])),
  ...from<FlagKey, boolean>(TECNOLOGIA_FLAG_KEYS, key => query[key]),
})
const draft = reactive(toDraft(props.query))
// The desktop column applies by itself; the drawer of the phone waits for «Ver N avisos».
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
  () =>
    [draft.fuente, draft.vendedor, draft.departamento].filter(list => list.length).length +
    [draft.dias, draft.conFoto, draft.descuento, draft.envioGratis].filter(Boolean).length
)
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

/** What the search has, with its count, plus whatever is chosen and has no adverts left. */
const options = computed(() =>
  from(Object.keys(props.facets) as Array<keyof TecnologiaFacets>, name => {
    const rows = props.facets[name]
    return [
      ...rows.map(({ value, label, count }) => ({ value, label, title: `${label} (${count})` })),
      ...draft[name]
        .filter(value => !rows.some(row => row.value === value))
        .map(value => ({ value, label: value, title: value })),
    ]
  })
)
const hzItems = [
  { title: 'Cualquiera', value: '' },
  ...TECNOLOGIA_HZ_STEPS.map(value => ({ title: `${value} Hz o más`, value: String(value) })),
]
const sinceItems = [
  { title: 'Cuando sea', value: '' },
  ...TECNOLOGIA_SINCE_STEPS.map(value => ({
    title: value === 1 ? 'Hoy' : `En los últimos ${value} días`,
    value: String(value),
  })),
]

function apply() {
  emit(
    'apply',
    tecnologiaNormalizeQuery(
      {
        ...draft,
        q: draft.q ?? '',
        ...from<MultiKey, string>(TECNOLOGIA_MULTI_KEYS, key => draft[key].join(',')),
        ...from<FlagKey, string>(TECNOLOGIA_FLAG_KEYS, key => (draft[key] ? '1' : '')),
        orden: props.query.orden,
      },
      props.query.categoria
    )
  )
}
function clear() {
  emit('apply', tecnologiaNormalizeQuery({ orden: props.query.orden }, props.query.categoria))
}
</script>
