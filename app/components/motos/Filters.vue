<template>
  <!-- El mismo panel que autos (columna en escritorio, cajón en el celular, "Ver N avisos"). -->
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
      label="Buscar en el título"
      density="comfortable"
      variant="outlined"
      hide-details
      clearable
    />
    <DirectoryManySelect
      v-model="draft.marca"
      search
      :items="brandItems"
      label="Marca"
      placeholder="Todas las marcas"
      data-testid="filtro-marca"
    />
    <DirectoryManySelect
      v-if="modelItems.length > 0"
      v-model="draft.modelo"
      search
      :items="modelItems"
      label="Modelo"
      placeholder="Escribí el modelo"
      data-testid="filtro-modelo"
    />
    <DirectoryManySelect
      v-model="draft.tipo"
      :items="typeItems"
      label="Tipo"
      placeholder="Cualquier tipo"
      data-testid="filtro-tipo"
    />
    <DirectoryManySelect
      v-model="draft.cilindrada"
      :items="bandItems"
      label="Cilindrada"
      placeholder="Cualquier cilindrada"
      data-testid="filtro-cilindrada"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Cilindrada"
          text="De la ficha o el título del aviso, o estimada con los demás avisos del mismo modelo"
        />
      </template>
    </DirectoryManySelect>
    <DirectoryRangeFields
      v-model:min="draft.ccMin"
      v-model:max="draft.ccMax"
      label="Cilindrada (cc)"
    />
    <DirectoryRangeFields v-model:min="draft.anioDesde" v-model:max="draft.anioHasta" label="Año" />
    <DirectoryRangeFields
      v-model:min="draft.precioMinUsd"
      v-model:max="draft.precioMaxUsd"
      label="Precio en US$"
      testid="filtro-precio"
    />
    <DirectoryAdvertFactsFields
      v-model:dice="draft.dice"
      v-model:entrega="draft.entregaMax"
      :claims="MOTO_ADVERT_CLAIMS"
      :counts="claimCounts"
    />
    <VTextField
      v-model="draft.kmMax"
      label="Km máximo"
      inputmode="numeric"
      density="comfortable"
      variant="outlined"
      hide-details
    />
    <!--
      Lo de arriba es con lo que se empieza (qué moto, de qué cilindrada, de qué año, a qué precio).
      El resto vive en este plegable, cerrado y sin montar hasta la primera vez que se abre
      (`:eager="false"`), como en autos: abre solo si ya hay alguno puesto, así un filtro vigente
      nunca queda escondido.
    -->
    <CollapsibleSection v-model:open="moreOpen" class="moto-filters__group" :eager="false">
      <template #title>
        <span data-testid="moto-filters-more">
          Más filtros
          <span v-if="moreCount" class="moto-filters__count">({{ moreCount }})</span>
        </span>
      </template>
      <div class="moto-filters__group-fields">
        <DirectoryManySelect
          v-model="draft.departamento"
          :items="departmentItems"
          label="Departamento"
          placeholder="Todo el país"
        />
        <DirectoryManySelect
          v-model="draft.combustible"
          :items="fuelItems"
          label="Motor"
          placeholder="Cualquier motor"
        />
        <DirectoryManySelect
          v-model="draft.vendedor"
          :items="sellerItems"
          label="Vende"
          placeholder="Agencia o particular"
        />
        <DirectoryManySelect
          v-model="draft.color"
          :items="colorItems"
          label="Color"
          placeholder="Cualquier color"
        />
        <DirectoryManySelect
          v-if="sourceItems.length > 1 || draft.fuente.length"
          v-model="draft.fuente"
          :items="sourceItems"
          label="Fuente"
          placeholder="Todas las fuentes"
        />
        <VSelect
          v-model="draft.dias"
          :items="sinceItems"
          label="Publicada"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <VCheckbox v-model="draft.bajo" label="Bajó de precio" density="compact" hide-details />
        <VCheckbox
          v-model="draft.sinRiesgo"
          label="Sin deuda ni choque declarados"
          density="compact"
          hide-details
        />
        <VCheckbox v-model="draft.unicoDueno" label="Único dueño" density="compact" hide-details />
        <p class="text-caption text-medium-emphasis mb-0">
          Color y único dueño salen de la ficha y del texto del aviso; uno que no los declara no
          aparece cuando filtrás por ellos. «Sin deuda ni choque declarados» quiere decir que el
          vendedor no lo menciona, no que la moto esté libre.
        </p>
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { MOTO_ADVERT_CLAIMS } from '~/utils/advertFacts'
import {
  MOTO_COLORS,
  MOTO_COLOR_LABEL,
  MOTO_DISPLACEMENT_BUCKETS,
  MOTO_FUEL_LABEL,
  MOTO_MULTI_KEYS,
  MOTO_SELLER_LABEL,
  MOTO_SINCE_STEPS,
  MOTO_TYPE_LABEL,
  motoNormalizeQuery,
  type MotoFacet,
  type MotoFacets,
  type MotoQuery,
} from '~/utils/motos'
import { CAR_DEPARTMENTS } from '~/utils/cars'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: MotoQuery
    facets: MotoFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: MotoQuery]; 'update:open': [value: boolean] }>()

// Los filtros de selección múltiple (`MOTO_MULTI_KEYS`) son listas en el borrador y vuelven a la
// consulta como un texto con comas (`apply`).
const text = (value: number | null) => (value == null ? '' : String(value))
const toDraft = (query: MotoQuery) => ({
  q: query.q as string | null,
  marca: multiFilterList(query.marca),
  modelo: multiFilterList(query.modelo),
  tipo: multiFilterList(query.tipo),
  cilindrada: multiFilterList(query.cilindrada),
  ccMin: text(query.ccMin),
  ccMax: text(query.ccMax),
  anioDesde: text(query.anioDesde),
  anioHasta: text(query.anioHasta),
  precioMinUsd: text(query.precioMinUsd),
  precioMaxUsd: text(query.precioMaxUsd),
  kmMax: text(query.kmMax),
  dice: multiFilterList(query.dice),
  entregaMax: text(query.entregaMax),
  departamento: multiFilterList(query.departamento),
  combustible: multiFilterList(query.combustible),
  vendedor: multiFilterList(query.vendedor),
  color: multiFilterList(query.color),
  dias: text(query.dias),
  bajo: query.bajo,
  sinRiesgo: query.sinRiesgo,
  unicoDueno: query.unicoDueno,
  fuente: multiFilterList(query.fuente),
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
// Un modelo de una marca que ya no está elegida dejaría la búsqueda en cero.
watch(
  () => draft.marca,
  brands => {
    if (!brands.length) return
    const kept = draft.modelo.filter(model => brands.some(brand => model.startsWith(`${brand}-`)))
    if (kept.length < draft.modelo.length) draft.modelo = kept
  }
)

const moreCount = computed(
  () =>
    [draft.departamento, draft.combustible, draft.vendedor, draft.color, draft.fuente].filter(
      list => list.length
    ).length + [draft.dias, draft.bajo, draft.sinRiesgo, draft.unicoDueno].filter(Boolean).length
)
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

/*
 * Toda faceta se lee con `?? []`: durante una ventana de despliegue el navegador puede tener el JS
 * nuevo y la API contestar el JSON viejo, sin la faceta recién agregada (medido en autos con
 * `bodies`: el panel no abría y no había error).
 */
interface Item {
  title: string
  value: string
  label: string
}
const plain = (labels: Readonly<Record<string, string>>): Item[] =>
  Object.entries(labels).map(([value, label]) => ({ title: label, value, label }))
/** Las opciones con su conteo, o las de siempre sin él. Lo elegido sigue en la lista aunque los demás
 * filtros lo hayan dejado sin avisos: si no, su ficha mostraría el valor crudo. */
function options(rows: MotoFacet[] | undefined, chosen: readonly string[], known: Item[] = []) {
  const items: Item[] = rows?.length
    ? rows.map(({ value, label, count }) => ({ title: `${label} (${count})`, value, label }))
    : [...known]
  for (const value of chosen) {
    if (items.some(item => item.value === value)) continue
    const label = known.find(item => item.value === value)?.label ?? value
    items.push({ title: label, value, label })
  }
  return items
}

const brandItems = computed(() => options(props.facets.brands, draft.marca))
const modelItems = computed(() => options(props.facets.models, draft.modelo))
const typeItems = computed(() => options(props.facets.types, draft.tipo, plain(MOTO_TYPE_LABEL)))
const bandItems = computed(() =>
  options(
    props.facets.bands,
    draft.cilindrada,
    MOTO_DISPLACEMENT_BUCKETS.map(({ id, label }) => ({ title: label, value: id, label }))
  )
)
const departmentItems = computed(() =>
  options(
    props.facets.departments,
    draft.departamento,
    CAR_DEPARTMENTS.map(value => ({ title: value, value, label: value }))
  )
)
const fuelItems = plain(MOTO_FUEL_LABEL)
const sellerItems = plain(MOTO_SELLER_LABEL)
const colorItems = computed(() =>
  options(
    props.facets.colors,
    draft.color,
    MOTO_COLORS.map(value => {
      const label = MOTO_COLOR_LABEL[value] ?? value
      return { title: label, value, label }
    })
  )
)
const claimCounts = computed(() =>
  (props.facets.claims ?? []).map(({ value, count }) => ({ slug: value, count }))
)
const sourceItems = computed(() => options(props.facets.sources, draft.fuente))
const sinceItems = [
  { title: 'Cuando sea', value: '' },
  ...MOTO_SINCE_STEPS.map(value => ({
    title: value === 1 ? 'Hoy' : `En los últimos ${value} días`,
    value: String(value),
  })),
]

function apply() {
  // `clearable` deja el texto en null; los interruptores viajan como "1".
  const lists = Object.fromEntries(MOTO_MULTI_KEYS.map(name => [name, draft[name].join(',')]))
  emit(
    'apply',
    motoNormalizeQuery({
      ...draft,
      ...lists,
      q: draft.q ?? '',
      bajo: draft.bajo ? '1' : '',
      sinRiesgo: draft.sinRiesgo ? '1' : '',
      unicoDueno: draft.unicoDueno ? '1' : '',
      sort: props.query.sort,
    })
  )
}
function clear() {
  emit('apply', motoNormalizeQuery({ sort: props.query.sort }))
}
</script>

<style scoped>
.moto-filters__group {
  margin-top: 4px;
}
.moto-filters__count {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.moto-filters__group-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;
}
</style>
