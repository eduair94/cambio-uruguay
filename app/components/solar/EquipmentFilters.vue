<template>
  <!-- El panel de los demás directorios: columna en escritorio (se aplica sola), cajón en el celular
       («Ver N avisos»). Cada lista acepta varias opciones. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="emit('apply', solarEquipmentNormalize({ orden: props.query.orden }))"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar en el título"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="solar-eq-q"
    />
    <DirectoryManySelect
      v-for="field in FIELDS"
      :key="field.name"
      v-model="draft[field.name]"
      :items="facets[field.name] ?? []"
      :label="field.label"
      :placeholder="field.placeholder"
      :data-testid="`solar-eq-${field.name}`"
    >
      <template v-if="field.help" #append-inner>
        <DirectoryFieldHelp :label="field.label" :text="field.help" />
      </template>
    </DirectoryManySelect>
    <DirectoryRangeFields
      v-model:min="draft.precioMinUsd"
      v-model:max="draft.precioMaxUsd"
      label="Precio en dólares"
      testid="solar-eq-precio"
    />
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import {
  type SolarEquipmentFacets,
  type SolarEquipmentQuery,
  solarEquipmentNormalize,
} from '~/utils/solarEquipment'

const props = withDefaults(
  defineProps<{
    query: SolarEquipmentQuery
    facets: SolarEquipmentFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: SolarEquipmentQuery]; 'update:open': [value: boolean] }>()

const FIELDS = [
  { name: 'tipo', label: 'Qué buscás', placeholder: 'Todo', help: null },
  {
    name: 'sistema',
    label: 'Tipo de sistema',
    placeholder: 'Todos',
    help: 'Sólo lo tienen los inversores, kits y sistemas cuyo aviso lo dice. Conectado a la red: baja la factura de UTE. Aislado: funciona sin red, con baterías. Híbrido: las dos cosas.',
  },
  { name: 'marca', label: 'Marca', placeholder: 'Todas', help: null },
  { name: 'vende', label: 'Dónde se publica', placeholder: 'Todos', help: null },
] as const

const asText = (value: number | null) => (value == null ? '' : String(value))
const toDraft = (query: SolarEquipmentQuery) => ({
  q: query.q as string | null,
  tipo: multiFilterList(query.tipo),
  sistema: multiFilterList(query.sistema),
  marca: multiFilterList(query.marca),
  vende: multiFilterList(query.vende),
  precioMinUsd: asText(query.precioMinUsd),
  precioMaxUsd: asText(query.precioMaxUsd),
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
    solarEquipmentNormalize({
      ...draft,
      // `clearable` deja el texto en null.
      q: draft.q ?? '',
      tipo: draft.tipo.join(','),
      sistema: draft.sistema.join(','),
      marca: draft.marca.join(','),
      vende: draft.vende.join(','),
      orden: props.query.orden,
    })
  )
}
</script>
