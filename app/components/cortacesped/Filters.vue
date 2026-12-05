<template>
  <!-- El mismo panel que autos, motos y computadoras (columna en escritorio, cajón en el celular,
       "Ver N avisos"). Arriba, con lo que se elige una máquina: qué es, con qué anda, cuánto sale y
       cuánto corta. El detalle va en "Más filtros". -->
  <DirectoryFilterPanel
    :mobile="mobile"
    :open="open"
    :total="total"
    @apply="apply"
    @clear="clear"
    @update:open="emit('update:open', $event)"
  >
    <VTextField
      v-model="draft.q"
      label="Buscar en el título"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
    />
    <VSelect
      v-model="draft.tipo"
      :items="kindItems"
      label="Qué buscás"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-tipo"
    />
    <VSelect
      v-model="draft.motor"
      :items="motorItems"
      label="Motor"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-motor"
    />
    <VSelect
      v-model="draft.estado"
      :items="conditionItems"
      label="Estado"
      density="comfortable"
      variant="outlined"
      hide-details
    />
    <VAutocomplete
      v-if="(facets.brands?.length ?? 0) > 0"
      v-model="draft.marca"
      :items="brandItems"
      label="Marca"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-marca"
    />
    <div class="cc-filters__pair">
      <VTextField
        v-model="draft.precioMinUsd"
        label="US$ mín."
        inputmode="numeric"
        density="comfortable"
        variant="outlined"
        hide-details
      />
      <VTextField
        v-model="draft.precioMaxUsd"
        label="US$ máx."
        inputmode="numeric"
        density="comfortable"
        variant="outlined"
        hide-details
        data-testid="filtro-precio"
      />
    </div>
    <VSelect
      v-model="draft.corte"
      :items="cutItems"
      label="Ancho de corte"
      hint="Más ancho, menos pasadas: 46 cm alcanza para un fondo; un tractor corta 90 cm o más"
      persistent-hint
      density="comfortable"
      variant="outlined"
      data-testid="filtro-corte"
    />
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
        <VSelect
          v-if="(facets.engineBrands?.length ?? 0) > 0"
          v-model="draft.motorMarca"
          :items="engineItems"
          label="Marca del motor"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-if="(facets.sources?.length ?? 0) > 1"
          v-model="draft.fuente"
          :items="sourceItems"
          label="Dónde se publica"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-if="(facets.sellers?.length ?? 0) > 0"
          v-model="draft.vendedor"
          :items="sellerItems"
          label="Tienda"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VSelect
          v-if="(facets.departments?.length ?? 0) > 0"
          v-model="draft.departamento"
          :items="departmentItems"
          label="Departamento"
          density="comfortable"
          variant="outlined"
          hide-details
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
import { VAutocomplete } from 'vuetify/components'
import {
  CORTACESPED_CUT_RANGES,
  CORTACESPED_HP_STEPS,
  CORTACESPED_KIND_PLURAL,
  CORTACESPED_KINDS,
  CORTACESPED_MOTOR_LABEL,
  CORTACESPED_MOTORS,
  CORTACESPED_SINCE_STEPS,
  cortacespedNormalizeQuery,
  type CortacespedFacet,
  type CortacespedFacets,
  type CortacespedQuery,
} from '~/utils/cortacesped'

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
const toDraft = (query: CortacespedQuery) => ({
  q: query.q as string | null,
  tipo: query.tipo as string,
  motor: query.motor as string,
  estado: query.estado as string,
  marca: query.marca as string | null,
  precioMinUsd: asText(query.precioMinUsd),
  precioMaxUsd: asText(query.precioMaxUsd),
  corte: query.corte as string,
  hpMin: asText(query.hpMin),
  recolector: query.recolector,
  autopropulsada: query.autopropulsada,
  motorMarca: query.motorMarca,
  fuente: query.fuente as string,
  vendedor: query.vendedor,
  departamento: query.departamento,
  dias: asText(query.dias),
  mulching: query.mulching,
  arranque: query.arranque,
  giroCero: query.giroCero,
  conFoto: query.conFoto,
  descuento: query.descuento,
  envioGratis: query.envioGratis,
})
const draft = reactive(toDraft(props.query))
watch(
  () => props.query,
  next => Object.assign(draft, toDraft(next))
)

const moreCount = computed(
  () =>
    [draft.motorMarca, draft.fuente, draft.vendedor, draft.departamento, draft.dias].filter(Boolean)
      .length +
    [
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
const counted = (rows: CortacespedFacet[] | undefined, value: string, label: string) => {
  const count = rows?.find(row => row.value === value)?.count
  return { title: count != null ? `${label} (${count})` : label, value }
}
const facet = (rows: CortacespedFacet[] | undefined) =>
  (rows ?? []).map(row => ({ title: `${row.label} (${row.count})`, value: row.value }))

const kindItems = computed(() => [
  { title: 'Tractores, cortadoras y robots', value: '' },
  ...CORTACESPED_KINDS.map(kind =>
    counted(props.facets.kinds, kind, CORTACESPED_KIND_PLURAL[kind])
  ),
])
const motorItems = computed(() => [
  { title: 'Cualquier motor', value: '' },
  ...CORTACESPED_MOTORS.map(motor =>
    counted(props.facets.motors, motor, CORTACESPED_MOTOR_LABEL[motor])
  ),
])
const conditionItems = computed(() => [
  { title: 'Nuevas y usadas', value: '' },
  counted(props.facets.conditions, 'nuevo', 'Nuevas'),
  counted(props.facets.conditions, 'usado', 'Usadas'),
])
const brandItems = computed(() => [
  { title: 'Cualquier marca', value: '' },
  ...facet(props.facets.brands),
])
const cutItems = computed(() => [
  { title: 'Cualquier ancho', value: '' },
  ...Object.entries(CORTACESPED_CUT_RANGES).map(([value, range]) =>
    counted(props.facets.cuts, value, range.label)
  ),
])
const hpItems = [
  { title: 'Cualquier potencia', value: '' },
  ...CORTACESPED_HP_STEPS.map(hp => ({ title: `${hp} HP o más`, value: String(hp) })),
]
const engineItems = computed(() => [
  { title: 'Cualquier motor', value: '' },
  ...facet(props.facets.engineBrands),
])
const sourceItems = computed(() => [{ title: 'Todas', value: '' }, ...facet(props.facets.sources)])
const sellerItems = computed(() => [
  { title: 'Cualquier tienda', value: '' },
  ...facet(props.facets.sellers),
])
const departmentItems = computed(() => [
  { title: 'Todo el país', value: '' },
  ...facet(props.facets.departments),
])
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
  emit(
    'apply',
    cortacespedNormalizeQuery({
      ...draft,
      q: draft.q ?? '',
      marca: draft.marca ?? '',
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
.cc-filters__pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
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
