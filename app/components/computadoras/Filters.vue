<template>
  <!-- El mismo panel que autos y motos (columna en escritorio, cajón en el celular, "Ver N avisos"). -->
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
    <!--
      Los filtros de lista aceptan varias opciones a la vez (`DirectoryManySelect`), como
      «Combustible» en autos: quien busca una notebook Lenovo casi siempre mira también las HP.
      Vacío es «cualquiera», y lo dice el texto del campo.
    -->
    <DirectoryManySelect
      v-model="draft.tipo"
      :items="tipoItems"
      label="Qué buscás"
      placeholder="Todas"
      data-testid="filtro-tipo"
    />
    <DirectoryManySelect
      v-if="(facets.brands?.length ?? 0) > 0 || draft.marcaEquipo.length > 0"
      v-model="draft.marcaEquipo"
      :items="equipmentBrandItems"
      label="Marca del equipo"
      placeholder="Cualquier marca"
      data-testid="filtro-marca-equipo"
      @update:model-value="draft.linea = []"
    />
    <!-- La línea sólo con una marca elegida, y sólo las de las marcas APLICADAS: sin marca serían
         cien opciones, y con la marca a medio cambiar mostraría las líneas de la anterior. -->
    <DirectoryManySelect
      v-if="
        draft.marcaEquipo.length > 0 &&
        sameList(draft.marcaEquipo, query.marcaEquipo) &&
        lineItems.length > 0
      "
      v-model="draft.linea"
      :items="lineItems"
      label="Línea"
      placeholder="Cualquier línea"
      data-testid="filtro-linea"
    />
    <DirectoryManySelect
      v-model="draft.marca"
      :items="brandItems"
      label="Marca del procesador"
      placeholder="Cualquier marca"
      @update:model-value="draft.familia = []"
    />
    <DirectoryManySelect
      v-if="(facets.cpuFamilies?.length ?? 0) > 0 || draft.familia.length > 0"
      v-model="draft.familia"
      :items="familyItems"
      label="Familia del procesador"
      placeholder="Cualquier familia"
      data-testid="filtro-familia"
    />
    <VSelect
      v-model="draft.cpuAnio"
      :items="cpuYearItems"
      label="Qué tan nuevo es el procesador"
      hide-details
      density="comfortable"
      variant="outlined"
      data-testid="filtro-cpu-anio"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Qué tan nuevo es el procesador"
          text="El año en que salió su serie: un «i7» sin modelo no tiene año y no entra"
        />
      </template>
    </VSelect>
    <!-- Con buscador: son más de cien modelos, y se la busca por el número («5050»). Vale para
         la placa de una notebook y la de una PC, que el aviso nombra igual. -->
    <DirectoryManySelect
      v-if="(facets.gpuModels?.length ?? 0) > 0 || draft.gpu.length > 0"
      v-model="draft.gpu"
      :items="gpuItems"
      label="Placa de video"
      placeholder="Ej.: RTX 5050"
      search
      data-testid="filtro-placa"
    />
    <!-- Los requisitos los publica cada juego: se pide que lleguen todas las piezas, y un aviso que no
         dice alguna queda afuera. -->
    <DirectoryManySelect
      v-model="draft.juego"
      :items="gameItems"
      :loading="games.pending.value"
      :no-data-text="games.empty.value"
      label="Juegos que corre"
      placeholder="Ej.: Resident Evil 4"
      search
      no-filter
      data-testid="filtro-juego"
      @update:search="games.search.value = $event ?? ''"
      @update:focused="focused => focused && games.start()"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Juegos que corre"
          text="Compara lo que declara el aviso con los requisitos que publica cada juego. Es una estimación: no dice a cuántos cuadros por segundo"
        />
      </template>
    </DirectoryManySelect>
    <VCheckbox
      v-if="draft.juego.length"
      v-model="draft.juegoNivel"
      label="Que llegue a lo recomendado"
      hint="Si un juego no publica requisitos recomendados, vale lo mínimo."
      persistent-hint
      density="compact"
      data-testid="filtro-juego-recomendado"
    />
    <VCheckbox
      v-model="draft.dedicada"
      label="Sólo con placa de video dedicada"
      density="compact"
      hide-details
    />
    <VSelect
      v-model="draft.ramMin"
      :items="ramItems"
      label="RAM mínima"
      density="comfortable"
      variant="outlined"
      hide-details
    />
    <VCheckbox v-model="draft.ssd" label="Sólo con disco SSD" density="compact" hide-details />
    <VCheckbox
      v-model="draft.servidor"
      label="Sirve de servidor en casa"
      density="compact"
      hide-details
      data-testid="filtro-servidor"
    >
      <template #append>
        <DirectoryFieldHelp
          label="Sirve de servidor en casa"
          text="Dice el modelo del procesador, rinde al menos como un i5 de 4.ª generación de escritorio, tiene 8 GB de memoria o más y no declara una falla que la frene"
        />
      </template>
    </VCheckbox>
    <VSelect
      v-model="draft.luzMax"
      :items="powerCostItems"
      label="Gasto de luz prendida 24 horas"
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-luz"
    >
      <template #append-inner>
        <DirectoryFieldHelp
          label="Gasto de luz prendida 24 horas"
          text="Lo estimamos por el tipo de equipo, el procesador, la placa y los discos, con la tarifa residencial de UTE"
        />
      </template>
    </VSelect>
    <DirectoryRangeFields
      v-model:min="draft.precioMinUsd"
      v-model:max="draft.precioMaxUsd"
      label="Precio en US$"
      testid="filtro-precio"
    />
    <!-- Lo que ya no se ofrece no es una oportunidad (composables/useClosedMode.ts). -->
    <VCheckbox
      v-if="!closed"
      v-model="draft.oportunidad"
      label="Sólo oportunidades"
      density="compact"
      hide-details
      data-testid="filtro-oportunidad"
    />
    <VCheckbox
      v-model="draft.debajo"
      label="Pide menos de lo que vale"
      density="compact"
      hide-details
      data-testid="filtro-debajo"
    />
    <!--
      Lo de arriba es con lo que se empieza (qué es, qué tiene adentro, cuánto sale). El resto vive
      acá adentro, sin montar hasta la primera vez que se abre (`:eager="false"`; después queda
      montado, así el panel se cierra con su animación), como en autos y motos: abre solo si ya hay
      alguno puesto, así un filtro vigente nunca queda escondido.
    -->
    <CollapsibleSection v-model:open="moreOpen" class="pc-filters__group" :eager="false">
      <template #title>
        <span data-testid="pc-filters-more">
          Más filtros
          <span v-if="moreCount" class="pc-filters__count">({{ moreCount }})</span>
        </span>
      </template>
      <div class="pc-filters__group-fields">
        <VSelect
          v-if="!closed"
          v-model="draft.evidencia"
          :items="tierItems"
          label="Evidencia de la oportunidad"
          density="comfortable"
          variant="outlined"
          hide-details
          data-testid="filtro-evidencia"
        />
        <DirectoryManySelect
          v-model="draft.ramTipo"
          :items="ramTypeItems"
          label="Tipo de RAM"
          placeholder="Cualquiera"
        />
        <VSelect
          v-model="draft.discoMin"
          :items="diskItems"
          label="Almacenamiento mínimo"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <DirectoryManySelect
          v-model="draft.pantalla"
          :items="screenItems"
          label="Pantalla"
          placeholder="Cualquier tamaño"
        />
        <VSelect
          v-model="draft.vramMin"
          :items="vramItems"
          label="Memoria de la placa de video"
          density="comfortable"
          variant="outlined"
          hide-details
        />
        <DirectoryManySelect
          v-model="draft.estado"
          :items="conditionItems"
          label="Estado declarado"
          placeholder="Cualquiera"
        />
        <VSelect
          v-model="draft.vendedor"
          :items="sellerItems"
          label="Quién vende"
          hide-details
          density="comfortable"
          variant="outlined"
        >
          <template #append-inner>
            <DirectoryFieldHelp
              label="Quién vende"
              text="Sólo lo sabemos en Mercado Libre: un aviso de Facebook no entra en ninguno de los dos"
            />
          </template>
        </VSelect>
        <DirectoryManySelect
          v-model="draft.departamento"
          :items="departmentItems"
          label="Departamento"
          placeholder="Todo el país"
        />
        <VSelect
          v-if="(facets.sources?.length ?? 0) > 1"
          v-model="draft.fuente"
          :items="sourceItems"
          label="Fuente"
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
        <VCheckbox
          v-model="draft.conDatos"
          label="Con al menos tres datos leídos"
          density="compact"
          hide-details
        />
        <VCheckbox v-model="draft.monitor" label="Incluye monitor" density="compact" hide-details />
        <VCheckbox
          v-model="draft.sinFallas"
          label="Sin fallas declaradas"
          density="compact"
          hide-details
        />
        <p class="text-caption text-medium-emphasis mb-0">
          «Sin fallas declaradas» quiere decir que el aviso no dice que algo falle, no que la
          máquina ande. «Con al menos tres datos leídos» deja los avisos que dicen, por ejemplo,
          procesador, RAM y disco. «Pide menos de lo que vale» compara una PC contra lo que salen
          hoy sus mismas piezas (sólo si todas tienen precio), y una notebook contra lo que piden
          por notebooks iguales.
        </p>
      </div>
    </CollapsibleSection>
  </DirectoryFilterPanel>
</template>

<script setup lang="ts">
import {
  COMPUTER_CONDITION_LABEL,
  COMPUTER_CPU_YEAR_STEPS,
  COMPUTER_DISK_STEPS,
  COMPUTER_KIND_LABEL,
  COMPUTER_MACHINE_KINDS,
  COMPUTER_MULTI_KEYS,
  COMPUTER_PART_KINDS,
  COMPUTER_POWER_COST_STEPS,
  COMPUTER_RAM_STEPS,
  COMPUTER_RAM_TYPES,
  COMPUTER_SCREEN_SIZES,
  COMPUTER_SELLER_LABEL,
  COMPUTER_SINCE_STEPS,
  COMPUTER_TIER_LABEL,
  COMPUTER_VRAM_STEPS,
  computerGbLabel,
  computerNormalizeQuery,
  computerSlugTitle,
  type ComputerFacet,
  type ComputerFacets,
  type ComputerQuery,
} from '~/utils/computadoras'
import { CAR_DEPARTMENTS } from '~/utils/cars'
import { multiFilterList } from '~/utils/multiFilter'

const props = withDefaults(
  defineProps<{
    query: ComputerQuery
    facets: ComputerFacets
    mobile?: boolean
    open?: boolean
    total?: number | null
  }>(),
  { mobile: false, open: false, total: null }
)
const emit = defineEmits<{ apply: [query: ComputerQuery]; 'update:open': [value: boolean] }>()

const closed = useClosed()

const text = (value: number | null) => (value == null ? '' : String(value))
// Los filtros de selección múltiple (`COMPUTER_MULTI_KEYS`) son listas en el borrador y vuelven a
// ser el texto de la URL al aplicar.
const toDraft = (query: ComputerQuery) => ({
  q: query.q as string | null,
  tipo: multiFilterList(query.tipo),
  marcaEquipo: multiFilterList(query.marcaEquipo),
  linea: multiFilterList(query.linea),
  marca: multiFilterList(query.marca),
  familia: multiFilterList(query.familia),
  cpuAnio: text(query.cpuAnio),
  gpu: multiFilterList(query.gpu),
  juego: multiFilterList(query.juego),
  juegoNivel: query.juegoNivel === 'rec',
  dedicada: query.dedicada,
  ramMin: text(query.ramMin),
  ssd: query.ssd,
  servidor: query.servidor,
  luzMax: text(query.luzMax),
  precioMinUsd: text(query.precioMinUsd),
  precioMaxUsd: text(query.precioMaxUsd),
  oportunidad: query.oportunidad,
  debajo: query.debajo,
  evidencia: query.evidencia as string,
  ramTipo: multiFilterList(query.ramTipo),
  discoMin: text(query.discoMin),
  pantalla: multiFilterList(query.pantalla),
  vramMin: text(query.vramMin),
  estado: multiFilterList(query.estado),
  vendedor: query.vendedor as string,
  departamento: multiFilterList(query.departamento),
  fuente: query.fuente as string,
  dias: text(query.dias),
  conDatos: query.conDatos,
  monitor: query.monitor,
  sinFallas: query.sinFallas,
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

/** `piezas` y `todos` son vistas enteras: elegir una reemplaza lo demás, y elegir un tipo la saca. */
const isWholeView = (tipo: string) => tipo === 'piezas' || tipo === 'todos'
watch(
  () => draft.tipo,
  (next, previous) => {
    const added = next.find(tipo => !previous.includes(tipo))
    if (!added || next.length < 2) return
    if (isWholeView(added)) draft.tipo = [added]
    else if (next.some(isWholeView)) draft.tipo = next.filter(tipo => !isWholeView(tipo))
  }
)

/** La misma selección, se haya elegido en el orden que sea (la URL la guarda en un orden fijo). */
const sameList = (list: readonly string[], applied: string) =>
  [...list].sort().join(',') === multiFilterList(applied).sort().join(',')

const moreCount = computed(
  () =>
    [
      draft.evidencia,
      draft.ramTipo.length,
      draft.discoMin,
      draft.pantalla.length,
      draft.vramMin,
      draft.estado.length,
      draft.vendedor,
      draft.departamento.length,
      draft.fuente,
      draft.dias,
    ].filter(Boolean).length +
    [draft.conDatos, draft.monitor, draft.sinFallas].filter(Boolean).length
)
const moreOpen = ref(moreCount.value > 0)
watch(moreCount, count => {
  if (count > 0) moreOpen.value = true
})

/*
 * Cada opción lleva `title` (lo que se lee en la lista, con su conteo) y `label` (el nombre solo,
 * que es lo que muestra la ficha de lo elegido). Toda faceta se lee con `?? []`: durante una ventana de despliegue el navegador puede tener el JS
 * nuevo y la API contestar el JSON viejo, sin la faceta recién agregada (medido en autos con
 * `bodies`: el panel no abría y no había error).
 */
const facet = (rows: ComputerFacet[] | undefined) =>
  (rows ?? []).map(row => ({
    title: `${row.label} (${row.count})`,
    value: row.value,
    label: row.label,
  }))
const kindCount = (kind: string) => props.facets.kinds?.find(row => row.value === kind)?.count

/** El tipo en dos grupos (computadoras y piezas). Sin nada elegido es la vista por defecto, las
 * computadoras enteras; las piezas tienen su «todas» y «Computadoras y piezas» junta los dos. */
const tipoItems = computed(() => {
  const withCount = (kind: string) => {
    const count = kindCount(kind)
    const label = COMPUTER_KIND_LABEL[kind as keyof typeof COMPUTER_KIND_LABEL] ?? kind
    return { title: count != null ? `${label} (${count})` : label, value: kind, label }
  }
  return [
    ...COMPUTER_MACHINE_KINDS.map(withCount),
    { title: 'Piezas sueltas (todas)', value: 'piezas' },
    ...COMPUTER_PART_KINDS.map(withCount),
    { title: 'Computadoras y piezas', value: 'todos' },
  ]
})
const equipmentBrandItems = computed(() => facet(props.facets.brands))
const lineItems = computed(() => facet(props.facets.lines))
const brandItems = computed(() =>
  props.facets.cpuBrands?.length
    ? facet(props.facets.cpuBrands)
    : [
        { title: 'Intel', value: 'intel' },
        { title: 'AMD', value: 'amd' },
        { title: 'Apple', value: 'apple' },
      ]
)
const familyItems = computed(() => facet(props.facets.cpuFamilies))
const cpuYearItems = [
  { title: 'Cualquiera', value: '' },
  ...[...COMPUTER_CPU_YEAR_STEPS]
    .reverse()
    .map(year => ({ title: `Procesador de ${year} o más nuevo`, value: String(year) })),
]
const gpuItems = computed(() => facet(props.facets.gpuModels))
const games = usePcGames()
/** Los encontrados y los ya elegidos, que si no perderían su nombre al buscar otro. */
const gameItems = computed(() => {
  const chosen = draft.juego.map(slug => ({
    value: slug,
    title:
      games.names.get(slug) ??
      props.facets.games?.find(game => game.value === slug)?.label ??
      computerSlugTitle(slug),
  }))
  const found = games.items.value.filter(game => !draft.juego.includes(game.slug))
  return [...chosen, ...found.map(game => ({ value: game.slug, title: game.name }))]
})
const ramItems = computed(() => [
  { title: 'Cualquier cantidad', value: '' },
  ...COMPUTER_RAM_STEPS.map(step => {
    const count = props.facets.rams?.find(row => row.value === String(step))?.count
    return {
      title: count != null ? `${step} GB o más (${count})` : `${step} GB o más`,
      value: String(step),
    }
  }),
])
const powerCostItems = [
  { title: 'Cualquiera', value: '' },
  ...COMPUTER_POWER_COST_STEPS.map(amount => ({
    title: `Hasta $ ${amount} por día`,
    value: String(amount),
  })),
]
const tierItems = [
  { title: 'Cualquiera', value: '' },
  ...Object.entries(COMPUTER_TIER_LABEL).map(([value, title]) => ({ title, value })),
]
const ramTypeItems = COMPUTER_RAM_TYPES.map(value => ({ title: value.toUpperCase(), value }))
const diskItems = [
  { title: 'Cualquiera', value: '' },
  ...COMPUTER_DISK_STEPS.map(gb => ({ title: `${computerGbLabel(gb)} o más`, value: String(gb) })),
]
const screenItems = Object.entries(COMPUTER_SCREEN_SIZES).map(([value, size]) => ({
  title: size.label,
  value,
}))
const vramItems = [
  { title: 'Cualquiera', value: '' },
  ...COMPUTER_VRAM_STEPS.map(gb => ({ title: `${gb} GB o más`, value: String(gb) })),
]
const conditionItems = Object.entries(COMPUTER_CONDITION_LABEL).map(([value, title]) => ({
  title,
  value,
}))
const sellerItems = [
  { title: 'Tienda o particular', value: '' },
  ...Object.entries(COMPUTER_SELLER_LABEL).map(([value, title]) => ({ title, value })),
]
const departmentItems = computed(() =>
  props.facets.departments?.length
    ? facet(props.facets.departments)
    : CAR_DEPARTMENTS.map(value => ({ title: value, value }))
)
const sourceItems = computed(() => [
  { title: 'Todas las fuentes', value: '' },
  ...facet(props.facets.sources),
])
const sinceItems = [
  { title: 'Cuando sea', value: '' },
  ...COMPUTER_SINCE_STEPS.map(value => ({
    title: value === 1 ? 'Hoy' : `En los últimos ${value} días`,
    value: String(value),
  })),
]

function apply() {
  // `clearable` deja el texto en null y una lista, vacía; los interruptores viajan como "1".
  const lists = Object.fromEntries(COMPUTER_MULTI_KEYS.map(name => [name, draft[name].join(',')]))
  emit(
    'apply',
    computerNormalizeQuery({
      ...draft,
      ...lists,
      q: draft.q ?? '',
      // El procesador exacto llega sólo por enlace (la tabla de componentes) y no tiene control
      // propio: se conserva mientras la marca y la familia no cambien.
      procesador:
        sameList(draft.marca, props.query.marca) && sameList(draft.familia, props.query.familia)
          ? props.query.procesador
          : '',
      // Igual la placa exacta de esa tabla: vale hasta que se elige un modelo en «Placa de video».
      placa: draft.gpu.length ? '' : props.query.placa,
      // El grupo de avisos comparables sólo llega por enlace: el panel busca adentro y su chip lo saca.
      grupo: props.query.grupo,
      juegoNivel: draft.juegoNivel ? 'rec' : '',
      dedicada: draft.dedicada ? '1' : '',
      ssd: draft.ssd ? '1' : '',
      servidor: draft.servidor ? '1' : '',
      sinFallas: draft.sinFallas ? '1' : '',
      debajo: draft.debajo ? '1' : '',
      oportunidad: draft.oportunidad ? '1' : '',
      conDatos: draft.conDatos ? '1' : '',
      monitor: draft.monitor ? '1' : '',
      orden: props.query.orden,
    })
  )
}
function clear() {
  emit('apply', computerNormalizeQuery({ orden: props.query.orden }))
}
</script>

<style scoped>
.pc-filters__group {
  margin-top: 4px;
}
.pc-filters__count {
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-filters__group-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;
}
</style>
