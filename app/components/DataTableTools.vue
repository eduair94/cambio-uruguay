<template>
  <div class="cu-data-tools">
    <div class="cu-data-tools__bar d-print-none">
      <VTextField
        v-model="query"
        class="cu-data-tools__search"
        density="compact"
        hide-details
        clearable
        prepend-inner-icon="mdi-magnify"
        :placeholder="t('search')"
        :aria-label="label ? t('searchIn', { table: label }) : t('search')"
        autocomplete="off"
      />

      <div v-if="filterColumns.length || sortColumns.length" class="cu-data-tools__actions">
        <VMenu
          v-if="filterColumns.length"
          :close-on-content-click="false"
          :offset="8"
          max-width="340"
        >
          <template #activator="{ props: menu }">
            <VBtn
              v-bind="menu"
              variant="outlined"
              prepend-icon="mdi-filter-variant"
              :color="pickedCount ? 'primary' : undefined"
              data-testid="table-tools-filters"
            >
              {{ pickedCount ? t('filtersOn', { n: pickedCount }) : t('filters') }}
            </VBtn>
          </template>
          <VList class="cu-data-tools__menu" density="comfortable">
            <template v-for="column in filterColumns" :key="column.index">
              <VListSubheader>{{ column.label }}</VListSubheader>
              <div class="cu-data-tools__options">
                <VChipGroup
                  :model-value="picked[column.index]"
                  selected-class="text-primary"
                  column
                  filter
                  @update:model-value="pick(column.index, $event)"
                >
                  <VChip
                    v-for="option in column.options"
                    :key="option"
                    :value="option"
                    size="small"
                    variant="outlined"
                  >
                    {{ option }}
                  </VChip>
                </VChipGroup>
              </div>
            </template>
          </VList>
        </VMenu>

        <!-- Con el encabezado en pantalla se ordena con un clic en él. Apilada (menos de 960 px)
             no hay encabezado: el menú es la manera. -->
        <VMenu v-if="sortColumns.length" :offset="8">
          <template #activator="{ props: menu }">
            <VBtn
              v-bind="menu"
              class="d-md-none"
              variant="outlined"
              prepend-icon="mdi-sort"
              :color="sorted ? 'primary' : undefined"
              data-testid="table-tools-sort"
            >
              {{ t('sort') }}
            </VBtn>
          </template>
          <VList density="comfortable" :aria-label="t('sortBy')">
            <VListItem
              v-for="column in sortColumns"
              :key="column.index"
              :active="sorted?.key === keyOf(column.index)"
              :append-icon="sortIcon(column.index)"
              :title="column.label"
              @click="toggleSort(column.index)"
            />
            <VDivider v-if="sorted" />
            <VListItem v-if="sorted" :title="t('unsorted')" @click="sortBy = []" />
          </VList>
        </VMenu>
      </div>
    </div>

    <VDataTableServer
      v-bind="$attrs"
      v-model:sort-by="sortBy"
      :headers="tableHeaders"
      :items="shownItems"
      :items-length="shownItems.length"
      :items-per-page="-1"
      :item-value="identify"
      :no-data-text="t('none')"
      hide-default-footer
    >
      <template v-for="name in tableSlots" :key="name" #[name]="scope">
        <slot :name="name" v-bind="scope ?? {}" />
      </template>
    </VDataTableServer>

    <!-- Sólo cuando hay algo filtrado: es la respuesta a lo que el lector acaba de escribir o
         elegir, así que puede ocupar un renglón propio. -->
    <p v-if="filtering" class="cu-data-tools__status" role="status">
      {{ shownItems.length === 0 ? t('none') : t('count', { shown: shownItems.length, total }) }}
      <VBtn
        variant="text"
        size="small"
        color="link"
        class="cu-data-tools__clear"
        @click="clearFilters"
      >
        {{ t('clear') }}
      </VBtn>
    </p>
  </div>
</template>

<script setup lang="ts" generic="T extends Record<string, any>">
// Búsqueda, filtros y orden para una tabla de REGISTROS que la página tiene como datos.
//
// Es el `VDataTable` de Vuetify con la barra de «The Long Table Has Tools Rule» (DESIGN.md)
// encima: la página le pasa columnas y filas, y dibuja cada celda con el slot de siempre.
//
//   <DataTableTools :headers="headers" :items="rows" label="las comisiones">
//     <template #item.name="{ item }">…</template>
//   </DataTableTools>
//
// - Buscar: cada palabra, en cualquier columna de la fila, sin tildes.
// - Filtros: una columna de texto con 2 a 6 valores que se repiten (utils/tableTools.ts).
// - Orden: clic en el encabezado, que es el de Vuetify; apilada, el menú «Ordenar».
// - En el teléfono y hasta 960 px cada fila se apila sola (`mobileBreakpoint: 'md'`, que es
//   el valor por defecto del sitio): ninguna tabla se desliza de costado.
//
// Buscar, filtrar y ordenar leen lo que la celda DICE, no el dato crudo. Por eso una columna
// cuyo texto en pantalla no es `String(item[key])` (un precio con formato, un nombre armado
// con dos campos) lo declara con `text`, y una cuyo texto no dice su valor («instante»,
// «sin costo») declara el número con `sortValue`. Sin eso, quien busca «1.234» no encuentra la
// fila que muestra «$ 1.234».
//
// Se ordena acá y no dentro de la tabla (por eso es `VDataTableServer`, que no ordena ni
// filtra por su cuenta): lo que no tiene valor va SIEMPRE al final, suba o baje el orden, y
// eso un comparador de Vuetify no lo puede decir porque no sabe la dirección.
import { computed, reactive, ref, useSlots } from 'vue'
import {
  compareTableCells,
  describeTableColumns,
  parseTableValue,
  tableRowMatches,
  type TableCell,
} from '~/utils/tableTools'

/** Una columna: lo de un encabezado de `VDataTable`, más cómo se lee su celda. */
export interface DataTableToolsHeader<Item> {
  title: string
  key: string
  align?: 'start' | 'center' | 'end'
  width?: string | number
  minWidth?: string | number
  maxWidth?: string | number
  nowrap?: boolean
  cellProps?: Record<string, unknown> | ((data: { item: Item }) => Record<string, unknown>)
  headerProps?: Record<string, unknown>
  /** `false` para una columna que no tiene sentido ordenar (una de acciones, una de prosa). */
  sortable?: boolean
  /** `false` para que nunca se ofrezca como filtro aunque sus valores se repitan. */
  filterable?: boolean
  /** El texto que la celda muestra, cuando no es `String(item[key])`. */
  text?: (item: Item) => string | number | null | undefined
  /** El número por el que se ordena, cuando el texto no lo dice. */
  sortValue?: (item: Item) => number | null | undefined
}

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  headers: readonly DataTableToolsHeader<T>[]
  items: readonly T[]
  /** De qué es la tabla, para el lector de pantalla: «las comisiones». */
  label?: string
}>()

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      search: 'Buscar en la tabla',
      searchIn: 'Buscar en {table}',
      filters: 'Filtros',
      filtersOn: 'Filtros · {n}',
      sort: 'Ordenar',
      sortBy: 'Ordenar por',
      unsorted: 'Orden original',
      count: '{shown} de {total} filas',
      none: 'Ninguna fila coincide.',
      clear: 'Ver todas',
    },
    en: {
      search: 'Search the table',
      searchIn: 'Search {table}',
      filters: 'Filters',
      filtersOn: 'Filters · {n}',
      sort: 'Sort',
      sortBy: 'Sort by',
      unsorted: 'Original order',
      count: '{shown} of {total} rows',
      none: 'No row matches.',
      clear: 'Show all',
    },
    pt: {
      search: 'Buscar na tabela',
      searchIn: 'Buscar em {table}',
      filters: 'Filtros',
      filtersOn: 'Filtros · {n}',
      sort: 'Ordenar',
      sortBy: 'Ordenar por',
      unsorted: 'Ordem original',
      count: '{shown} de {total} linhas',
      none: 'Nenhuma linha coincide.',
      clear: 'Ver todas',
    },
  },
})

interface SortItem {
  key: string
  order?: boolean | 'asc' | 'desc'
}

const query = ref('')
const picked = reactive<Record<number, string | undefined>>({})
const sortBy = ref<SortItem[]>([])

function cellOf(header: DataTableToolsHeader<T>, item: T): TableCell {
  const raw = header.text ? header.text(item) : item[header.key]
  const text = raw === null || raw === undefined ? '' : String(raw).replace(/\s+/g, ' ').trim()
  if (header.sortValue) return { text, value: header.sortValue(item) ?? null }
  // Un número crudo es su propio valor; uno ya escrito («$ 1.234») se lee como lo lee el lector.
  const value = !header.text && typeof raw === 'number' ? raw : parseTableValue(text)
  return { text, value: Number.isFinite(value) ? value : null }
}

const rows = computed(() =>
  props.items.map((item, order) => ({
    item,
    order,
    cells: props.headers.map(header => cellOf(header, item)),
  }))
)

const total = computed(() => rows.value.length)

const columns = computed(() =>
  describeTableColumns(
    props.headers.map(header => header.title),
    rows.value.map(row => row.cells)
  )
)

const filterColumns = computed(() =>
  columns.value.filter(
    column => column.options.length > 0 && props.headers[column.index]?.filterable !== false
  )
)

const sortColumns = computed(() =>
  columns.value.filter(column => column.sortable && props.headers[column.index]?.sortable !== false)
)

/** Los encabezados para Vuetify: sin lo que es sólo nuestro, y ordenables los que lo son. */
const tableHeaders = computed(() =>
  props.headers.map((header, index) => {
    const { text: _text, sortValue: _sortValue, filterable: _filterable, ...rest } = header
    return { ...rest, sortable: sortColumns.value.some(column => column.index === index) }
  })
)

const pickedCount = computed(() => Object.values(picked).filter(Boolean).length)
const filtering = computed(() => query.value?.trim().length > 0 || pickedCount.value > 0)
const sorted = computed(() => sortBy.value[0])

const shownItems = computed(() => {
  let list = rows.value.filter(row => tableRowMatches(row.cells, query.value ?? '', picked))
  const sort = sorted.value
  const index = sort ? props.headers.findIndex(header => header.key === sort.key) : -1
  if (sort && index >= 0) {
    const numeric = columns.value[index]?.numeric ?? false
    const direction = sort.order === 'desc' ? 'desc' : 'asc'
    list = [...list].sort(
      (a, b) =>
        compareTableCells(a.cells[index], b.cells[index], numeric, direction) || a.order - b.order
    )
  }
  return list.map(row => row.item)
})

// Vuetify identifica cada fila por `item-value`; sin un `id` propio, su lugar en la lista
// original sirve y no cambia al ordenar ni al filtrar.
const orderOf = computed(() => new Map(props.items.map((item, order) => [item, order] as const)))
function identify(item: T): number {
  return orderOf.value.get(item) ?? -1
}

function keyOf(index: number): string | undefined {
  return props.headers[index]?.key
}

function pick(index: number, option: string | undefined) {
  picked[index] = option || undefined
}

function toggleSort(index: number) {
  const key = keyOf(index)
  if (!key) return
  const current = sorted.value
  sortBy.value = [{ key, order: current?.key === key && current.order !== 'desc' ? 'desc' : 'asc' }]
}

function sortIcon(index: number): string | undefined {
  const current = sorted.value
  if (!current || current.key !== keyOf(index)) return undefined
  return current.order === 'desc' ? 'mdi-arrow-down' : 'mdi-arrow-up'
}

function clearFilters() {
  query.value = ''
  for (const key of Object.keys(picked)) picked[Number(key)] = undefined
}

// Todo slot que la página escriba va a la tabla tal cual (`item.<key>`, `body.append`, `tfoot`…).
const slots = useSlots()
const tableSlots = computed(() => Object.keys(slots))
</script>

<style scoped>
.cu-data-tools__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  /* La barra es un grupo propio: 8px entre sus controles, 16 hasta la tabla sobre la que actúa. */
  margin-bottom: 16px;
}

.cu-data-tools__actions {
  display: flex;
  gap: 8px;
  min-height: 40px;
}

.cu-data-tools__search {
  flex: 1 1 0;
  min-width: 0;
  max-width: 320px;
}

.cu-data-tools__actions .v-btn {
  flex: 0 0 auto;
  height: 40px;
}

.cu-data-tools__menu {
  padding-bottom: 8px;
}

.cu-data-tools__options {
  padding-inline: 16px;
}

.cu-data-tools__status {
  margin: 12px 0 0;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cu-data-tools__clear {
  margin-inline-start: 8px;
}

@media (max-width: 599.98px) {
  .cu-data-tools__search {
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
