<template>
  <!-- The panel every directory uses: a column on a desktop, a drawer with «Ver N avisos» on the
       phone and over the full-screen map. On top, what a land is chosen by; the detail is below. -->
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
      label="Buscar"
      placeholder="Balneario, calle o palabra"
      persistent-placeholder
      v-bind="FIELD"
      maxlength="100"
      clearable
      data-testid="land-q"
    />
    <VCheckbox
      v-if="!deals"
      v-model="draft.oportunidades"
      label="Sólo oportunidades"
      density="compact"
      hide-details
      data-testid="land-deals-only"
    />
    <DirectoryManySelect
      v-if="deals || draft.oportunidades"
      v-model="draft.motivo"
      :items="menu('motivo')"
      label="Por qué es una oportunidad"
      placeholder="Cualquier motivo"
    />
    <DirectoryManySelect
      v-model="draft.departamento"
      :items="menu('departamento')"
      label="Departamento"
      placeholder="Todo el país"
      data-testid="land-department"
    />
    <DirectoryManySelect
      v-model="draft.zona"
      search
      :items="landZoneMenu(draft.zona, draft.departamento, facets)"
      label="Balneario, barrio o localidad"
      placeholder="Cualquiera"
      data-testid="land-zone"
    />
    <DirectoryManySelect
      v-model="draft.tipo"
      :items="menu('tipo')"
      label="Tipo"
      placeholder="Terrenos, chacras y campos"
    />
    <DirectoryRangeFields
      v-model:min="draft.preciomin"
      v-model:max="draft.preciomax"
      label="Precio en US$"
      testid="land-price"
    />
    <VTextField
      v-model="draft.entregamax"
      label="Entrega hasta, en US$"
      placeholder="Ej.: 10.000"
      persistent-placeholder
      inputmode="numeric"
      v-bind="FIELD"
      data-testid="land-entry"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Entrega hasta"
          text="Lo que hay que pagar de entrada: la cifra del aviso, o la parte del precio que no financia. Si el aviso no da ninguna, no aparece"
        />
      </template>
    </VTextField>
    <DirectoryRangeFields
      v-model:min="draft.supmin"
      v-model:max="draft.supmax"
      :label="draft.hectares ? 'Superficie en hectáreas' : 'Superficie en m²'"
      inputmode="decimal"
      testid="land-surface"
    />
    <VSelect v-model="draft.mar" :items="SEA" label="Cerca del mar" v-bind="FIELD" />
    <DirectoryManySelect
      v-model="draft.tiene"
      :items="menu('tiene')"
      label="Que tenga"
      placeholder="Cualquier cosa"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Que tenga"
          text="Todo lo que elijas a la vez, y sólo lo que el aviso dice: un lote con luz que no la nombra no aparece"
        />
      </template>
    </DirectoryManySelect>
    <!-- Not mounted until it is opened; open from the start when one of its filters is in place. -->
    <CollapsibleSection v-model:open="moreOpen" class="land-filters__more" :eager="false">
      <template #title>
        <span data-testid="land-filters-more">
          Más filtros <span v-if="moreCount" class="land-filters__count">({{ moreCount }})</span>
        </span>
      </template>
      <div class="land-filters__fields">
        <VSelect
          v-model="draft.debajo"
          :items="GAPS"
          label="Contra terrenos parecidos"
          v-bind="FIELD"
        />
        <VCheckbox
          v-if="deals || draft.oportunidades"
          v-model="draft.firmes"
          label="Comparación firme"
          density="compact"
          hide-details
        />
        <DirectoryRangeFields
          v-model:min="draft.m2min"
          v-model:max="draft.m2max"
          label="US$ por m²"
          inputmode="decimal"
        />
        <DecimalField v-model="draft.frente" label="Frente mínimo en metros" v-bind="FIELD" />
        <DirectoryManySelect
          v-model="draft.suelo"
          :items="menu('suelo')"
          label="Categoría del suelo"
          placeholder="Cualquiera"
        >
          <template #append-inner>
            <DirectoryFieldHelp
              label="Categoría del suelo"
              text="La del plan de la intendencia en el punto del aviso; sin punto, la que nombra el aviso. En suelo rural no se puede lotear en chico"
            />
          </template>
        </DirectoryManySelect>
        <VCheckbox v-model="draft.seco" label="Fuera de zona inundable" v-bind="CHECK">
          <template #append>
            <DirectoryFieldHelp
              label="Fuera de zona inundable"
              text="Según el mapa de DINAGUA, y sólo los avisos que publican su punto: de los demás no se puede saber. El mapa no cubre todo el país"
            />
          </template>
        </VCheckbox>
        <VCheckbox v-model="draft.libre" label="Sin construcciones" v-bind="CHECK" />
        <VCheckbox v-model="draft.bajo" label="Bajó de precio" v-bind="CHECK" />
        <VCheckbox v-model="draft.fotos" label="Con fotos" v-bind="CHECK" />
        <VSelect v-model="draft.dias" :items="DAYS" label="Publicado" v-bind="FIELD" />
        <DirectoryManySelect
          v-model="draft.vende"
          :items="menu('vende')"
          label="Quién vende"
          placeholder="Cualquiera"
        />
        <DirectoryManySelect
          v-model="draft.inmobiliaria"
          search
          :items="menu('inmobiliaria')"
          label="Inmobiliaria"
          placeholder="Cualquiera"
        />
        <DirectoryManySelect
          v-model="draft.fuente"
          :items="menu('fuente')"
          label="Portal"
          placeholder="Todos"
        />
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import { formatDecimalInput, parseDecimalInput } from '~/utils/decimalInput'
import {
  LAND_DAYS,
  LAND_GAPS,
  LAND_SEA,
  landNormalizeQuery,
  type LandFacets,
  type LandQuery,
} from '~/utils/land'
import {
  landDaysLabel,
  landInHectares,
  landMenu,
  landMetres,
  landZoneIn,
  landZoneMenu,
  type LandMenuKey,
} from '~/utils/landFilters'
import { LAND_HECTARE, landNumber as formatNumber } from '~/utils/landText'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: LandQuery
    facets: LandFacets
    /** The opportunities page: asking for them is the page, not a filter. */
    deals?: boolean
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { deals: false, mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: LandQuery]; 'update:open': [value: boolean] }>()

const FIELD = { density: 'comfortable', variant: 'outlined', hideDetails: true } as const
const CHECK = { density: 'compact', hideDetails: true } as const
const SEA = [
  { title: 'Cualquier distancia', value: '' },
  ...LAND_SEA.map(({ id, label }) => ({ title: label, value: id as string })),
]
const GAPS = [
  { title: 'Cualquier precio', value: 0 },
  ...LAND_GAPS.map(gap => ({
    title: `Pide al menos ${formatNumber(gap)} % menos`,
    value: gap as number,
  })),
]
const DAYS = [
  { title: 'Cuando sea', value: '' },
  ...LAND_DAYS.map(days => ({ title: landDaysLabel(Number(days)), value: days as string })),
]

/** Amounts are typed as people write them («150.000», «1,5») and read when they are applied. */
const typed = (value: number | null) => formatDecimalInput(value, true)
const amount = (value: string) => parseDecimalInput(value, true)
const surface = (value: number | null, hectares: boolean) =>
  typed(value !== null && hectares ? value / LAND_HECTARE : value)
const metres = (value: string, hectares: boolean) => landMetres(amount(value), hectares)

function toDraft(query: LandQuery) {
  const tipo = multiFilterList(query.tipo)
  const hectares = landInHectares(tipo)
  return {
    q: query.q as string | null,
    oportunidades: query.oportunidades,
    motivo: multiFilterList(query.motivo),
    firmes: query.firmes,
    departamento: multiFilterList(query.departamento),
    zona: multiFilterList(query.zona),
    tipo,
    preciomin: typed(query.preciomin),
    preciomax: typed(query.preciomax),
    entregamax: typed(query.entregamax),
    /** The unit the two surface fields are written in. */
    hectares,
    supmin: surface(query.supmin, hectares),
    supmax: surface(query.supmax, hectares),
    mar: query.mar,
    tiene: multiFilterList(query.tiene),
    debajo: query.debajo ?? 0,
    m2min: typed(query.m2min),
    m2max: typed(query.m2max),
    frente: query.frente,
    suelo: multiFilterList(query.suelo),
    seco: query.seco,
    libre: query.libre,
    bajo: query.bajo,
    fotos: query.fotos,
    dias: query.dias,
    vende: multiFilterList(query.vende),
    inmobiliaria: multiFilterList(query.inmobiliaria),
    fuente: multiFilterList(query.fuente),
  }
}
const draft = reactive(toDraft(props.query))
// The column applies each change by itself; the drawer waits for «Ver N avisos».
const live = useLiveFilters(
  () => draft,
  apply,
  () => !props.mobile
)
function sync() {
  Object.assign(draft, toDraft(props.query))
  live.synced()
}
watch(() => props.query, sync)
// What was picked in a drawer closed without applying is not the search on screen.
watch(
  () => props.open,
  open => {
    if (open) sync()
  }
)
// A figure keeps meaning the same surface when its unit changes with the kind picked.
watch(
  () => landInHectares(draft.tipo),
  hectares => {
    if (hectares === draft.hectares) return
    draft.supmin = surface(metres(draft.supmin, draft.hectares), hectares)
    draft.supmax = surface(metres(draft.supmax, draft.hectares), hectares)
    draft.hectares = hectares
  }
)
// A place of a department that is no longer picked would leave the search with nothing.
watch(
  () => draft.departamento,
  departments => {
    if (departments.length) draft.zona = draft.zona.filter(zone => landZoneIn(zone, departments))
  }
)
watch(
  () => draft.oportunidades,
  on => {
    if (!on) Object.assign(draft, { motivo: [], firmes: false })
  }
)

const menu = (key: Exclude<LandMenuKey, 'zona'>) => landMenu(key, draft[key], props.facets)
const moreCount = computed(
  () =>
    [draft.suelo, draft.vende, draft.inmobiliaria, draft.fuente].filter(list => list.length)
      .length +
    [
      draft.debajo,
      draft.firmes,
      draft.m2min || draft.m2max,
      draft.frente,
      draft.seco,
      draft.libre,
      draft.bajo,
      draft.fotos,
      draft.dias,
    ].filter(Boolean).length
)
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

function apply() {
  const { hectares, ...filters } = draft
  emit(
    'apply',
    landNormalizeQuery({
      ...filters,
      q: draft.q ?? '',
      preciomin: amount(draft.preciomin),
      preciomax: amount(draft.preciomax),
      entregamax: amount(draft.entregamax),
      supmin: metres(draft.supmin, hectares),
      supmax: metres(draft.supmax, hectares),
      m2min: amount(draft.m2min),
      m2max: amount(draft.m2max),
      claves: props.query.claves,
      orden: props.query.orden,
      vista: props.query.vista,
    })
  )
}
function clear() {
  const { orden, vista } = props.query
  emit('apply', landNormalizeQuery({ orden, vista }))
}
</script>

<style scoped>
.land-filters__more {
  margin-top: 4px;
}
.land-filters__count {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.land-filters__fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;
}
</style>
