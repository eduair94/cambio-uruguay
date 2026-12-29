<template>
  <!-- El mismo panel que autos, motos y computadoras (columna en escritorio, cajón en el celular,
       "Ver N avisos"). Arriba, con lo que se elige una máquina: qué es, con qué anda, cuánto sale y
       cuánto corta. El detalle va en "Más filtros". -->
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
      placeholder="RM 248, GR1000, 46 cm"
      persistent-placeholder
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
    />
    <DirectoryManySelect
      v-model="draft.tipo"
      :items="kindItems"
      label="Qué buscás"
      placeholder="Tractores, cortadoras y robots"
      data-testid="filtro-tipo"
    />
    <DirectoryManySelect
      v-model="draft.motor"
      :items="motorItems"
      label="Motor"
      placeholder="Cualquier motor"
      data-testid="filtro-motor"
    />
    <DirectoryManySelect
      v-model="draft.estado"
      :items="conditionItems"
      label="Estado"
      placeholder="Nuevas y usadas"
    />
    <DirectoryManySelect
      v-if="brandItems.length > 0"
      v-model="draft.marca"
      search
      :items="brandItems"
      label="Marca"
      placeholder="Cualquier marca"
      data-testid="filtro-marca"
    />
    <DirectoryRangeFields
      v-model:min="draft.precioMinUsd"
      v-model:max="draft.precioMaxUsd"
      label="Precio en US$"
      testid="filtro-precio"
    />
    <DirectoryManySelect
      v-model="draft.corte"
      :items="cutItems"
      label="Ancho de corte"
      placeholder="Cualquier ancho"
      data-testid="filtro-corte"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Ancho de corte"
          text="Más ancho, menos pasadas: 46 cm alcanza para un fondo; un tractor corta 90 cm o más"
        />
      </template>
    </DirectoryManySelect>
    <VSelect
      v-model="draft.hpMin"
      :items="hpItems"
      label="Potencia mínima"
      density="comfortable"
      variant="outlined"
      hide-details
    />
    <VCheckbox
      v-model="draft.recolector"
      label="Con bolsa recolectora"
      density="compact"
      hide-details
    />
    <VCheckbox
      v-model="draft.autopropulsada"
      label="Autopropulsada (tracción propia)"
      density="compact"
      hide-details
    />
    <!-- Sin montar hasta la primera vez que se abre; abre solo si ya hay alguno puesto, así un
         filtro vigente nunca queda escondido (como en autos, motos y computadoras). -->
    <CollapsibleSection v-model:open="moreOpen" class="cc-filters__group" :eager="false">
      <template #title>
        <span data-testid="cc-filters-more">
          Más filtros
          <span v-if="moreCount" class="cc-filters__count">({{ moreCount }})</span>
        </span>
      </template>
      <div class="cc-filters__group-fields">
        <DirectoryManySelect
          v-if="engineItems.length > 0"
          v-model="draft.motorMarca"
          :items="engineItems"
          label="Marca del motor"
          placeholder="Cualquiera"
        />
        <DirectoryManySelect
          v-if="sourceItems.length > 1"
          v-model="draft.fuente"
          :items="sourceItems"
          label="Dónde se publica"
          placeholder="Todas"
        />
        <DirectoryManySelect
          v-if="sellerItems.length > 0"
          v-model="draft.vendedor"
          search
          :items="sellerItems"
          label="Tienda"
          placeholder="Cualquier tienda"
        />
        <DirectoryManySelect
          v-if="departmentItems.length > 0"
          v-model="draft.departamento"
          :items="departmentItems"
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
        <VCheckbox v-model="draft.mulching" label="Con mulching" density="compact" hide-details />
        <VCheckbox
          v-model="draft.arranque"
          label="Arranque eléctrico"
          density="compact"
          hide-details
        />
        <VCheckbox
          v-model="draft.giroCero"
          label="Giro cero (zero turn)"
          density="compact"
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
          La potencia, el corte y los extras son lo que dice el aviso: una máquina que no lo declara
          no entra en ese filtro, aunque lo tenga.
        </p>
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import {
  CORTACESPED_CONDITION_LABEL,
  CORTACESPED_CUT_RANGES,
  CORTACESPED_HP_STEPS,
  CORTACESPED_KIND_PLURAL,
  CORTACESPED_MOTOR_LABEL,
  CORTACESPED_MULTI_KEYS,
  CORTACESPED_SINCE_STEPS,
  cortacespedNormalizeQuery,
  type CortacespedFacet,
  type CortacespedFacets,
  type CortacespedQuery,
} from '~/utils/cortacesped'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: CortacespedQuery
    facets: CortacespedFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: CortacespedQuery]; 'update:open': [value: boolean] }>()

const asText = (value: number | null) => (value == null ? '' : String(value))
// Los filtros de selección múltiple (`CORTACESPED_MULTI_KEYS`) son listas en el borrador y vuelven a
// la consulta como un texto con comas (`apply`).
const toDraft = (query: CortacespedQuery) => ({
  q: query.q as string | null,
  tipo: multiFilterList(query.tipo),
  motor: multiFilterList(query.motor),
  estado: multiFilterList(query.estado),
  marca: multiFilterList(query.marca),
  precioMinUsd: asText(query.precioMinUsd),
  precioMaxUsd: asText(query.precioMaxUsd),
  corte: multiFilterList(query.corte),
  hpMin: asText(query.hpMin),
  recolector: query.recolector,
  autopropulsada: query.autopropulsada,
  motorMarca: multiFilterList(query.motorMarca),
  fuente: multiFilterList(query.fuente),
  vendedor: multiFilterList(query.vendedor),
  departamento: multiFilterList(query.departamento),
  dias: asText(query.dias),
  mulching: query.mulching,
  arranque: query.arranque,
  giroCero: query.giroCero,
  conFoto: query.conFoto,
  descuento: query.descuento,
  envioGratis: query.envioGratis,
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
  () =>
    [draft.motorMarca, draft.fuente, draft.vendedor, draft.departamento].filter(list => list.length)
      .length +
    [
      draft.dias,
      draft.mulching,
      draft.arranque,
      draft.giroCero,
      draft.conFoto,
      draft.descuento,
      draft.envioGratis,
    ].filter(Boolean).length
)
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

/*
 * Toda faceta se lee con `?? []`: en una ventana de despliegue el navegador puede tener el JS nuevo
 * y la API contestar el JSON viejo, sin la faceta recién agregada.
 */
interface Item {
  title: string
  value: string
  label: string
}
const plain = (labels: Readonly<Record<string, string>>): Item[] =>
  Object.entries(labels).map(([value, label]) => ({ title: label, value, label }))
/** Una lista cerrada, siempre entera, con el conteo de cada opción cuando lo hay. */
const counted = (rows: CortacespedFacet[] | undefined, known: Item[]) =>
  known.map(item => {
    const count = rows?.find(row => row.value === item.value)?.count
    return count == null ? item : { ...item, title: `${item.label} (${count})` }
  })
/** Las opciones que trae la búsqueda, más lo elegido que ya no tenga avisos. */
const found = (rows: CortacespedFacet[] | undefined, chosen: readonly string[]): Item[] => [
  ...(rows ?? []).map(({ value, label, count }) => ({
    title: `${label} (${count})`,
    value,
    label,
  })),
  ...chosen
    .filter(value => !rows?.some(row => row.value === value))
    .map(value => ({ title: value, value, label: value })),
]

const kindItems = computed(() => counted(props.facets.kinds, plain(CORTACESPED_KIND_PLURAL)))
const motorItems = computed(() => counted(props.facets.motors, plain(CORTACESPED_MOTOR_LABEL)))
const conditionItems = computed(() =>
  counted(props.facets.conditions, plain(CORTACESPED_CONDITION_LABEL))
)
const brandItems = computed(() => found(props.facets.brands, draft.marca))
const cutItems = computed(() =>
  counted(
    props.facets.cuts,
    Object.entries(CORTACESPED_CUT_RANGES).map(([value, { label }]) => ({
      title: label,
      value,
      label,
    }))
  )
)
const hpItems = [
  { title: 'Cualquier potencia', value: '' },
  ...CORTACESPED_HP_STEPS.map(hp => ({ title: `${hp} HP o más`, value: String(hp) })),
]
const engineItems = computed(() => found(props.facets.engineBrands, draft.motorMarca))
const sourceItems = computed(() => found(props.facets.sources, draft.fuente))
const sellerItems = computed(() => found(props.facets.sellers, draft.vendedor))
const departmentItems = computed(() => found(props.facets.departments, draft.departamento))
const sinceItems = [
  { title: 'Cuando sea', value: '' },
  ...CORTACESPED_SINCE_STEPS.map(value => ({
    title: value === 1 ? 'Hoy' : `En los últimos ${value} días`,
    value: String(value),
  })),
]

function apply() {
  // `clearable` deja el texto en null; los interruptores viajan como "1".
  const on = (value: boolean) => (value ? '1' : '')
  const lists = Object.fromEntries(
    CORTACESPED_MULTI_KEYS.map(name => [name, draft[name].join(',')])
  )
  emit(
    'apply',
    cortacespedNormalizeQuery({
      ...draft,
      ...lists,
      q: draft.q ?? '',
      recolector: on(draft.recolector),
      autopropulsada: on(draft.autopropulsada),
      mulching: on(draft.mulching),
      arranque: on(draft.arranque),
      giroCero: on(draft.giroCero),
      conFoto: on(draft.conFoto),
      descuento: on(draft.descuento),
      envioGratis: on(draft.envioGratis),
      orden: props.query.orden,
    })
  )
}
function clear() {
  emit('apply', cortacespedNormalizeQuery({ orden: props.query.orden }))
}
</script>

<style scoped>
.cc-filters__group {
  margin-top: 4px;
}
.cc-filters__count {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.cc-filters__group-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;
}
</style>
