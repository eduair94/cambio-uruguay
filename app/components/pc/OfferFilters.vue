<template>
  <!-- El panel de los demás directorios: columna en escritorio (se aplica sola), cajón en el celular
       («Ver N avisos»). Cada lista acepta varias opciones. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="emit('apply', pcOffersQuery({ orden: props.query.orden }))"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar en el título"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="pc-offers-q"
    />
    <DirectoryManySelect
      v-for="field in FIELDS"
      :key="field.name"
      v-model="draft[field.name]"
      :items="facets[field.name]"
      :label="field.label"
      :placeholder="field.placeholder"
      :search="field.name === 'modelo'"
      :data-testid="`pc-offers-${field.name}`"
    >
      <template v-if="field.help" #append-inner>
        <DirectoryFieldHelp :label="field.label" :text="field.help" />
      </template>
    </DirectoryManySelect>
    <DirectoryRangeFields
      v-model:min="draft.precioMinUsd"
      v-model:max="draft.precioMaxUsd"
      label="Precio en dólares"
      testid="pc-offers-precio"
    />
    <VCheckbox
      v-model="draft.buenas"
      :label="`Al menos ${PC_GOOD_PRICE_PCT} % por debajo de la mediana`"
      density="compact"
      hide-details
      data-testid="pc-offers-buenas"
    />
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import {
  PC_GOOD_PRICE_PCT,
  pcOffersQuery,
  type PcOfferFacets,
  type PcOffersQuery,
} from '~/utils/pcOffers'

const props = withDefaults(
  defineProps<{
    query: PcOffersQuery
    facets: PcOfferFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: PcOffersQuery]; 'update:open': [value: boolean] }>()

const FIELDS = [
  { name: 'pieza', label: 'Pieza', placeholder: 'Todas', help: null },
  { name: 'modelo', label: 'Modelo', placeholder: 'Todos', help: null },
  { name: 'estado', label: 'Estado', placeholder: 'Nuevo y usado', help: null },
  {
    name: 'zocalo',
    label: 'Socket',
    placeholder: 'Todos',
    help: 'El encastre del procesador en la motherboard: los dos tienen que tener el mismo. Sólo lo tienen los avisos de procesadores y motherboards.',
  },
  {
    name: 'ddr',
    label: 'Tipo de memoria',
    placeholder: 'Todos',
    help: 'La motherboard acepta un solo tipo. Sólo lo tienen los avisos de memorias y motherboards.',
  },
  { name: 'vende', label: 'Dónde se publica', placeholder: 'Todos', help: null },
] as const

const asText = (value: number | null) => (value == null ? '' : String(value))
const toDraft = (query: PcOffersQuery) => ({
  q: query.q as string | null,
  pieza: multiFilterList(query.pieza),
  modelo: multiFilterList(query.modelo),
  estado: multiFilterList(query.estado),
  zocalo: multiFilterList(query.zocalo),
  ddr: multiFilterList(query.ddr),
  vende: multiFilterList(query.vende),
  precioMinUsd: asText(query.precioMinUsd),
  precioMaxUsd: asText(query.precioMaxUsd),
  buenas: query.buenas,
})
const draft = reactive(toDraft(props.query))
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
  emit(
    'apply',
    pcOffersQuery({
      ...draft,
      // `clearable` deja el texto en null.
      q: draft.q ?? '',
      ...Object.fromEntries(FIELDS.map(({ name }) => [name, draft[name].join(',')])),
      orden: props.query.orden,
    })
  )
}
</script>
