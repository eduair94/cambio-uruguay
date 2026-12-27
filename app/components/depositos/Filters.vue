<template>
  <!-- El panel de los demás directorios: columna en escritorio (se aplica sola), cajón en el celular
       («Ver N avisos»). Cada lista acepta varias opciones. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="emit('apply', depositoNormalize({ orden: props.query.orden }))"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar en los avisos"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="deposito-q"
    />
    <template v-for="field in FIELDS" :key="field.name">
      <DirectoryManySelect
        v-if="field.kind === 'list'"
        v-model="draft.lists[field.name]"
        :items="facets[field.name]"
        :label="field.label"
        :placeholder="field.placeholder"
        :data-testid="`deposito-${field.name}`"
      >
        <template v-if="field.help" #append-inner>
          <DirectoryFieldHelp :label="field.label" :text="field.help" />
        </template>
      </DirectoryManySelect>
      <DirectoryRangeFields
        v-else
        v-model:min="draft.ranges[`${field.name}Min`]"
        v-model:max="draft.ranges[`${field.name}Max`]"
        :label="DEPOSITO_RANGES[field.name].label"
        :inputmode="field.name === 'usdm2' || field.name === 'altura' ? 'decimal' : 'numeric'"
        :testid="`deposito-${field.name}`"
      />
    </template>
    <VSelect
      v-model="draft.dias"
      :items="DAYS"
      label="Publicado"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="deposito-dias"
    />
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import {
  DEPOSITO_DAYS,
  DEPOSITO_LISTS,
  DEPOSITO_RANGE_NAMES,
  DEPOSITO_RANGES,
  type DepositoFacets,
  type DepositoListName,
  type DepositoQuery,
  type DepositoRange,
  depositoNormalize,
} from '~/utils/depositos'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: DepositoQuery
    facets: DepositoFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: DepositoQuery]; 'update:open': [value: boolean] }>()

type Field =
  | { kind: 'list'; name: DepositoListName; label: string; placeholder: string; help?: string }
  | { kind: 'range'; name: DepositoRange }
/** En el orden en que se decide: qué, dónde, cuánto mide, cuánto sale y qué tiene que tener. */
const FIELDS: readonly Field[] = [
  { kind: 'list', name: 'tipo', label: 'Qué buscás', placeholder: 'Todo' },
  { kind: 'list', name: 'departamento', label: 'Departamento', placeholder: 'Todos' },
  { kind: 'list', name: 'zona', label: 'Barrio o localidad', placeholder: 'Todos' },
  { kind: 'range', name: 'm2' },
  { kind: 'range', name: 'precio' },
  { kind: 'range', name: 'usdm2' },
  {
    kind: 'list',
    name: 'carga',
    label: 'Carga y trabajo',
    placeholder: 'Nada en especial',
    help: 'Si elegís varias, el aviso tiene que decir todas. Que un aviso no lo diga no quiere decir que no lo tenga: preguntale a quien lo publica.',
  },
  {
    kind: 'list',
    name: 'comodidades',
    label: 'Comodidades y seguridad',
    placeholder: 'Nada en especial',
  },
  { kind: 'range', name: 'altura' },
  { kind: 'list', name: 'condicion', label: 'Condición', placeholder: 'Cualquiera' },
  { kind: 'range', name: 'gastos' },
  { kind: 'list', name: 'fuente', label: 'Dónde se publica', placeholder: 'Todos' },
]
const DAYS = [
  { title: 'Cualquier fecha', value: '' },
  ...DEPOSITO_DAYS.map(days => ({ title: `Últimos ${days} días`, value: days as string })),
]

const asText = (value: number | null) => (value === null ? '' : String(value).replace('.', ','))
const toDraft = (query: DepositoQuery) => ({
  q: query.q as string | null,
  dias: query.dias,
  lists: Object.fromEntries(
    DEPOSITO_LISTS.map(name => [name, multiFilterList(query[name])])
  ) as Record<DepositoListName, string[]>,
  ranges: Object.fromEntries(
    DEPOSITO_RANGE_NAMES.flatMap(name => [
      [`${name}Min`, asText(query[`${name}Min`])],
      [`${name}Max`, asText(query[`${name}Max`])],
    ])
  ) as Record<`${DepositoRange}Min` | `${DepositoRange}Max`, string>,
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
    depositoNormalize({
      ...draft.ranges,
      ...Object.fromEntries(DEPOSITO_LISTS.map(name => [name, draft.lists[name].join(',')])),
      // `clearable` deja el texto en null.
      q: draft.q ?? '',
      dias: draft.dias,
      orden: props.query.orden,
    })
  )
}
</script>
