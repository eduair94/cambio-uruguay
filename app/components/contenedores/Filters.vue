<template>
  <!-- El panel de los demás directorios: columna en escritorio (se aplica sola), cajón en el celular
       («Ver N avisos»). Cada lista acepta varias opciones. -->
  <DirectoryFilterPanel
    live
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="emit('apply', contenedorNormalize({ orden: props.query.orden }))"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar en el título"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
      data-testid="contenedor-q"
    />
    <template v-for="field in fields" :key="field.name">
      <DirectoryManySelect
        v-model="draft[field.name]"
        :items="facets[field.name]"
        :label="field.label"
        :placeholder="field.placeholder"
        :data-testid="`contenedor-${field.name}`"
      >
        <template v-if="field.help" #append-inner>
          <DirectoryFieldHelp :label="field.label" :text="field.help" />
        </template>
      </DirectoryManySelect>
      <!-- Lo que más se acota después de qué es: cuánto sale y cuánto mide. -->
      <template v-if="field.name === rangesAfter">
        <DirectoryRangeFields
          v-model:min="draft.precioMinUsd"
          v-model:max="draft.precioMaxUsd"
          label="Precio en dólares"
          testid="contenedor-precio"
        />
        <DirectoryRangeFields
          v-model:min="draft.m2Min"
          v-model:max="draft.m2Max"
          label="Superficie en m²"
          testid="contenedor-m2"
        />
      </template>
    </template>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import {
  CONTENEDOR_LISTS,
  type ContenedorFacets,
  type ContenedorListName,
  type ContenedorQuery,
  type ContenedorScope,
  contenedorNormalize,
} from '~/utils/contenedores'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    scope: ContenedorScope
    query: ContenedorQuery
    facets: ContenedorFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: ContenedorQuery]; 'update:open': [value: boolean] }>()

interface Field {
  name: ContenedorListName
  label: string
  placeholder: string
  help?: string
}
const FIELD: Readonly<Record<ContenedorListName, Omit<Field, 'name'>>> = {
  op: { label: 'Comprar o alquilar', placeholder: 'Las dos' },
  tipo: { label: 'Qué buscás', placeholder: 'Todo' },
  dormitorios: { label: 'Dormitorios', placeholder: 'Cualquiera' },
  tamano: {
    label: 'Tamaño de la caja',
    placeholder: 'Cualquiera',
    help: 'Un contenedor de 20 pies mide unos 6 m de largo y uno de 40, unos 12. Sólo aparecen los avisos que lo dicen.',
  },
  uso: { label: 'Para qué está armado', placeholder: 'Todos' },
  estado: { label: 'Estado', placeholder: 'Todos' },
  incluye: {
    label: 'Tiene que incluir',
    placeholder: 'Nada en especial',
    help: 'Si elegís varias, el aviso tiene que decir todas. Que un aviso no lo diga no quiere decir que no lo tenga: preguntale al vendedor.',
  },
  terreno: { label: 'Terreno', placeholder: 'Cualquiera' },
  departamento: { label: 'Departamento', placeholder: 'Todos' },
  vende: { label: 'Dónde se publica', placeholder: 'Todos' },
}
/** Lo que no aplica a la página no se muestra: una casa no tiene «tipo», una caja no tiene dormitorios. */
const HIDDEN: Readonly<Record<ContenedorScope, readonly ContenedorListName[]>> = {
  casas: ['tipo', 'uso', 'estado'],
  contenedores: ['dormitorios', 'terreno'],
}
const fields = computed<Field[]>(() =>
  CONTENEDOR_LISTS.filter(name => !HIDDEN[props.scope].includes(name)).map(name => ({
    name,
    ...FIELD[name],
  }))
)
const rangesAfter = computed<ContenedorListName>(() =>
  props.scope === 'casas' ? 'dormitorios' : 'tipo'
)

const asText = (value: number | null) => (value == null ? '' : String(value))
const toDraft = (query: ContenedorQuery) => ({
  q: query.q as string | null,
  ...(Object.fromEntries(
    CONTENEDOR_LISTS.map(name => [name, multiFilterList(query[name])])
  ) as Record<ContenedorListName, string[]>),
  precioMinUsd: asText(query.precioMinUsd),
  precioMaxUsd: asText(query.precioMaxUsd),
  m2Min: asText(query.m2Min),
  m2Max: asText(query.m2Max),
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
    contenedorNormalize({
      ...draft,
      // `clearable` deja el texto en null.
      q: draft.q ?? '',
      ...Object.fromEntries(CONTENEDOR_LISTS.map(name => [name, draft[name].join(',')])),
      orden: props.query.orden,
    })
  )
}
</script>
