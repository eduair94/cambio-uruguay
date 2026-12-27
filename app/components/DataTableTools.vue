<template>
  <div
    class="cu-data-tools"
    :class="[$attrs.class, { 'cu-data-tools--all': expanded || !collapsible }]"
    :style="$attrs.style"
  >
    <div
      v-if="tools || sortable"
      class="cu-data-tools__bar d-print-none"
      :class="{ 'cu-data-tools__bar--phone': !tools }"
    >
      <VTextField
        v-if="tools"
        v-model="query"
        class="cu-data-tools__search"
        density="compact"
        hide-details
        clearable
        prepend-inner-icon="mdi-magnify"
        :placeholder="noun ? t('searchAmong', { noun }) : t('search')"
        :aria-label="label ? t('searchIn', { table: label }) : t('search')"
        autocomplete="off"
      />

      <template v-if="tools">
        <VMenu
          v-for="column in filterColumns"
          :key="column.index"
          :close-on-content-click="false"
          :offset="8"
          max-width="340"
        >
          <template #activator="{ props: menu }">
            <VBtn
              v-bind="menu"
              class="cu-data-tools__btn text-none d-none d-md-inline-flex"
              :variant="picked[column.index]?.length ? 'tonal' : 'outlined'"
              :color="picked[column.index]?.length ? 'link' : undefined"
              append-icon="mdi-chevron-down"
              data-testid="table-tools-filter"
            >
              {{ column.label }}
              <template v-if="picked[column.index]?.length">
                · {{ picked[column.index]?.length }}
              </template>
            </VBtn>
          </template>
          <VCard min-width="240" border>
            <DataTableFilterOptions
              :label="column.label"
              :options="optionsOf(column)"
              :selected="picked[column.index] ?? []"
              @update:selected="pick(column.index, $event)"
            />
          </VCard>
        </VMenu>
        <span v-if="!filtering" class="cu-data-tools__total d-none d-md-inline">
          {{ total }} {{ nounText }}
        </span>
      </template>

      <VBtn
        v-if="tools && filterColumns.length"
        class="cu-data-tools__btn text-none d-md-none"
        :variant="pickedCount ? 'tonal' : 'outlined'"
        :color="pickedCount ? 'link' : undefined"
        prepend-icon="mdi-filter-variant"
        data-testid="table-tools-filters"
        @click="sheet = 'filter'"
      >
        {{ pickedCount ? t('filtersOn', { n: pickedCount }) : t('filters') }}
      </VBtn>
      <VBtn
        v-if="sortable"
        class="cu-data-tools__btn text-none d-md-none"
        :variant="sorted ? 'tonal' : 'outlined'"
        :color="sorted ? 'link' : undefined"
        prepend-icon="mdi-sort"
        :append-icon="sorted ? (descending ? 'mdi-arrow-down' : 'mdi-arrow-up') : undefined"
        data-testid="table-tools-sort"
        @click="sheet = 'sort'"
      >
        <span class="cu-data-tools__btn-text">{{ sortedTitle || t('sort') }}</span>
      </VBtn>
    </div>

    <!-- Al lado de los controles: es la respuesta a lo que el lector acaba de escribir o elegir. -->
    <div v-if="filtering" class="cu-data-tools__status" role="status">
      <strong>{{ countText(shownItems.length) }}</strong>
      <template v-for="column in filterColumns" :key="column.index">
        <VChip
          v-for="option in picked[column.index] ?? []"
          :key="option"
          size="small"
          color="link"
          variant="tonal"
          closable
          :close-label="t('remove', { option })"
          @click:close="unpick(column.index, option)"
        >
          {{ option }}
        </VChip>
      </template>
    </div>

    <VDataTableServer
      v-bind="tableAttrs"
      v-model:sort-by="sortBy"
      :headers="tableHeaders"
      :items="shownItems"
      :items-length="shownItems.length"
      :items-per-page="-1"
      :item-value="identify"
      :row-props="rowProps"
      hide-default-footer
    >
      <!-- El orden de la tabla apilada está en la barra: Vuetify no dibuja el suyo. -->
      <template #mobile.header />
      <template #no-data>
        <div class="cu-data-tools__empty">
          <strong>{{ filtering ? t('none') : t('empty') }}</strong>
          <template v-if="filtering">
            <span>{{ t('noneHint') }}</span>
            <VBtn variant="tonal" color="link" class="text-none" @click="clearFilters">
              {{ allText(total) }}
            </VBtn>
          </template>
        </div>
      </template>
      <template v-for="name in tableSlots" :key="name" #[name]="scope">
        <slot :name="name" v-bind="scope ?? {}" />
      </template>
    </VDataTableServer>

    <div
      v-if="shownItems.length && (filtering || collapsible)"
      class="cu-data-tools__foot d-print-none"
      :class="{ 'cu-data-tools__foot--phone': !filtering }"
    >
      <span v-if="collapsed" class="d-md-none">{{ countText(PHONE_ROWS, shownItems.length) }}</span>
      <span :class="{ 'd-none d-md-inline': collapsed }">
        {{ filtering ? countText(shownItems.length) : `${shownItems.length} ${nounText}` }}
      </span>
      <VBtn
        v-if="collapsed"
        class="text-none d-md-none"
        variant="tonal"
        color="link"
        data-testid="table-tools-all"
        @click="expanded = true"
      >
        {{ allText(shownItems.length) }}
      </VBtn>
      <VBtn
        v-if="filtering"
        class="text-none"
        :class="{ 'd-none d-md-inline-flex': collapsed }"
        variant="tonal"
        color="link"
        data-testid="table-tools-clear"
        @click="clearFilters"
      >
        {{ allText(total) }}
      </VBtn>
    </div>

    <VBottomSheet v-model="sheetOpen" scrollable :aria-labelledby="sheetTitleId">
      <VCard class="cu-data-tools__sheet">
        <DialogHeader
          :title="sheet === 'filter' ? t('filters') : t('sort')"
          :title-id="sheetTitleId"
          :close-label="t('close')"
          @close="sheet = null"
        />
        <VCardText class="cu-data-tools__sheet-body">
          <template v-if="sheet === 'filter'">
            <section v-for="column in filterColumns" :key="column.index">
              <div class="cu-data-tools__sheet-title">{{ column.label }}</div>
              <DataTableFilterOptions
                :label="column.label"
                :options="optionsOf(column)"
                :selected="picked[column.index] ?? []"
                @update:selected="pick(column.index, $event)"
              />
            </section>
          </template>
          <VRadioGroup
            v-else
            v-model="sortChoice"
            hide-details
            color="primary"
            class="cu-data-tools__sorts"
            :aria-label="t('sort')"
          >
            <VRadio :label="t('asIs')" value="" />
            <VRadio
              v-for="choice in sortChoices"
              :key="choice.value"
              :label="choice.label"
              :value="choice.value"
            />
          </VRadioGroup>
        </VCardText>
        <div class="cu-data-tools__sheet-foot">
          <VBtn
            v-if="sheet === 'filter' && filtering"
            variant="text"
            color="link"
            class="text-none"
            @click="clearFilters"
          >
            {{ t('clear') }}
          </VBtn>
          <VBtn color="primary" variant="flat" class="text-none flex-grow-1" @click="sheet = null">
            {{
              sheet === 'filter' ? t('show', { n: shownItems.length, noun: nounText }) : t('done')
            }}
          </VBtn>
        </div>
      </VCard>
    </VBottomSheet>
  </div>
</template>

<script setup lang="ts" generic="T extends Record<string, any>">
// LA tabla de registros del sitio (DESIGN.md, «Tables» y «The Long Table Has Tools Rule»).
//
// Es el `VDataTable` de Vuetify con marco, barra y pie propios: la página le pasa columnas y filas,
// y dibuja cada celda con el slot de siempre.
//
//   <DataTableTools :headers="headers" :items="rows" noun="comisiones" label="las comisiones">
//     <template #item.name="{ item }">…</template>
//   </DataTableTools>
//
// - Trae su marco de 1 px: no se mete en una `VCard` (dos marcos se ven como una línea doble).
// - Buscar: cada palabra, en cualquier columna de la fila, sin tildes.
// - Filtros: una columna de texto con 2 a 6 valores que se repiten (utils/tableTools.ts). Un menú
//   por columna en escritorio; una hoja inferior en el teléfono.
// - Orden: clic en el encabezado; apilada (menos de 960 px), el botón «Ordenar» de la barra.
// - `:tools="false"` para una tabla corta: sin buscador ni filtros, el mismo marco y la misma fila.
// - Hasta 960 px cada fila es una ficha: el nombre encabeza, la cifra principal va a su lado y los
//   demás datos de a dos (`stackRoles`, que una columna corrige con `stack`). Con más de 12 filas
//   el teléfono abre con 10; el resto está en el HTML y se ve con el botón del pie.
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
import { computed, reactive, ref, useAttrs, useSlots } from 'vue'
// Vuetify se registra a mano (plugins/vuetify.ts) y las tablas de datos no están en esa lista:
// pesan, y sólo las cargan las páginas que tienen una. Cada una la importa donde la usa.
import { VDataTableServer } from 'vuetify/components'
import {
  compareTableCells,
  describeTableColumns,
  isMissingTableCell,
  normalizeTableText,
  parseTableValue,
  stackRoles,
  tableRowMatches,
  type DataTableToolsHeader,
  type TableCell,
  type TableColumn,
} from '~/utils/tableTools'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    headers: readonly DataTableToolsHeader<T>[]
    items: readonly T[]
    /** De qué es la tabla, para el lector de pantalla: «las comisiones». */
    label?: string
    /** Qué es cada fila, en plural y minúscula: «instituciones». Sin esto, «filas». */
    noun?: string
    /** El género de `noun`: «Ver las 14» o «Ver los 14». */
    nounGender?: 'f' | 'm'
    /** `false` en una tabla corta: sin buscador ni filtros. */
    tools?: boolean
    /** El orden con que abre, si no es el de `items`. */
    initialSort?: readonly { key: string; order: 'asc' | 'desc' }[]
  }>(),
  {
    label: undefined,
    noun: undefined,
    nounGender: 'f',
    tools: true,
    initialSort: () => [],
  }
)

const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      search: 'Buscar en la tabla',
      searchIn: 'Buscar en {table}',
      searchAmong: 'Buscar {noun}',
      rows: 'filas',
      filters: 'Filtros',
      filtersOn: 'Filtros · {n}',
      sort: 'Ordenar',
      asIs: 'Como viene la tabla',
      ascending: '{column}: menor a mayor',
      descending: '{column}: mayor a menor',
      alphabetical: '{column}: A a Z',
      count: '{shown} de {total} {noun}',
      allF: 'Ver las {n}',
      allM: 'Ver los {n}',
      show: 'Ver {n} {noun}',
      remove: 'Quitar {option}',
      none: 'Nada coincide',
      noneHint: 'Probá con otra palabra o sacá un filtro.',
      empty: 'No hay filas para mostrar',
      clear: 'Limpiar',
      close: 'Cerrar',
      done: 'Listo',
    },
    en: {
      search: 'Search the table',
      searchIn: 'Search {table}',
      searchAmong: 'Search {noun}',
      rows: 'rows',
      filters: 'Filters',
      filtersOn: 'Filters · {n}',
      sort: 'Sort',
      asIs: 'As the table comes',
      ascending: '{column}: low to high',
      descending: '{column}: high to low',
      alphabetical: '{column}: A to Z',
      count: '{shown} of {total} {noun}',
      allF: 'Show all {n}',
      allM: 'Show all {n}',
      show: 'Show {n} {noun}',
      remove: 'Remove {option}',
      none: 'Nothing matches',
      noneHint: 'Try another word or remove a filter.',
      empty: 'No rows to show',
      clear: 'Clear',
      close: 'Close',
      done: 'Done',
    },
    pt: {
      search: 'Buscar na tabela',
      searchIn: 'Buscar em {table}',
      searchAmong: 'Buscar {noun}',
      rows: 'linhas',
      filters: 'Filtros',
      filtersOn: 'Filtros · {n}',
      sort: 'Ordenar',
      asIs: 'Como vem a tabela',
      ascending: '{column}: menor a maior',
      descending: '{column}: maior a menor',
      alphabetical: '{column}: A a Z',
      count: '{shown} de {total} {noun}',
      allF: 'Ver as {n}',
      allM: 'Ver os {n}',
      show: 'Ver {n} {noun}',
      remove: 'Remover {option}',
      none: 'Nada coincide',
      noneHint: 'Tente outra palavra ou remova um filtro.',
      empty: 'Não há linhas para mostrar',
      clear: 'Limpar',
      close: 'Fechar',
      done: 'Pronto',
    },
  },
})

const slots = useSlots()

interface SortItem {
  key: string
  order?: boolean | 'asc' | 'desc'
}

const query = ref('')
const picked = reactive<Record<number, string[] | undefined>>({})
const sortBy = ref<SortItem[]>(props.initialSort.map(sort => ({ ...sort })))

/** Con más de 12 filas, el teléfono abre con 10: «Ver las 14» por dos fichas más no se justifica. */
const PHONE_ROWS = 10
const PHONE_LIMIT = 12
const expanded = ref(false)

const sheet = ref<'filter' | 'sort' | null>(null)
const sheetTitleId = useId()
const sheetOpen = computed({
  get: () => sheet.value !== null,
  set: open => {
    if (!open) sheet.value = null
  },
})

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

const sortable = computed(() => props.items.length > 3 && sortColumns.value.length > 0)

const roles = computed(() =>
  stackRoles(
    props.headers,
    rows.value.map(row => row.cells),
    columns.value
  )
)

/** Cifras que se comparan de arriba abajo: van a la derecha. Una frase que empieza con un número
 *  («15 puntos cada $ 900») o una fecha escrita no. */
function isFigureColumn(index: number): boolean {
  return (
    index > 0 &&
    !!columns.value[index]?.numeric &&
    rows.value.every(row => (row.cells[index]?.text.length ?? 0) <= 20)
  )
}

/** Una cifra de más de 13 letras («hasta 129,92 %») no entra en tres octavos de la ficha. */
const longLead = computed(() => {
  const lead = roles.value.indexOf('lead')
  return lead >= 0 && rows.value.some(row => (row.cells[lead]?.text.length ?? 0) > 13)
})

/** Los encabezados para Vuetify: sin lo que es sólo nuestro, ordenables los que lo son, las cifras
 *  a la derecha y cada celda con su papel en la ficha apilada. */
const OURS = new Set(['text', 'sortValue', 'filterable', 'stack'])
const tableHeaders = computed(() =>
  props.headers.map((header, index) => ({
    ...Object.fromEntries(Object.entries(header).filter(([name]) => !OURS.has(name))),
    // Sin slot propio, la celda muestra el `text` de la columna, que es lo que se busca y se ordena.
    ...(header.text && !slots[`item.${header.key}`]
      ? { value: (item: T) => header.text!(item) }
      : {}),
    align: header.align ?? (isFigureColumn(index) ? 'end' : 'start'),
    sortable: sortColumns.value.some(column => column.index === index),
    cellProps: (data: { item: T }) => {
      const own = typeof header.cellProps === 'function' ? header.cellProps(data) : header.cellProps
      const role = roles.value[index]
      // «No la publica» en una columna de tasas: dice que falta el dato, no es una cifra más.
      const cell = cellOf(header, data.item)
      const missing =
        role === 'lead' ? cell.value === null : role !== 'title' && isMissingTableCell(cell.text)
      return {
        ...own,
        class: [own?.class, role && `cu-cell-${role}`, { 'cu-cell-none': missing }],
      }
    },
  }))
)

const pickedCount = computed(() =>
  Object.values(picked).reduce((sum, options) => sum + (options?.length ?? 0), 0)
)
const filtering = computed(() => !!query.value?.trim() || pickedCount.value > 0)
const sorted = computed(() => sortBy.value[0])
const descending = computed(() => sorted.value?.order === 'desc')
const sortedTitle = computed(
  () => props.headers.find(header => header.key === sorted.value?.key)?.title
)

/** Lo que ofrece la hoja «Ordenar»: las cifras en los dos sentidos, los textos de la A a la Z. */
const sortChoices = computed(() =>
  sortColumns.value.flatMap(column => {
    const key = props.headers[column.index]!.key
    const named = { column: column.label }
    return column.numeric
      ? [
          { value: `asc:${key}`, label: t('ascending', named) },
          { value: `desc:${key}`, label: t('descending', named) },
        ]
      : [{ value: `asc:${key}`, label: t('alphabetical', named) }]
  })
)
const sortChoice = computed({
  get: () => (sorted.value ? `${descending.value ? 'desc' : 'asc'}:${sorted.value.key}` : ''),
  set: choice => {
    const at = (choice ?? '').indexOf(':')
    sortBy.value =
      at < 0
        ? []
        : [{ key: choice.slice(at + 1), order: choice.startsWith('desc') ? 'desc' : 'asc' }]
  },
})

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

const collapsible = computed(() => shownItems.value.length > PHONE_LIMIT)
const collapsed = computed(() => collapsible.value && !expanded.value)

const nounText = computed(() => props.noun ?? t('rows'))
function countText(shown: number, of = total.value): string {
  return t('count', { shown, total: of, noun: nounText.value })
}
function allText(n: number): string {
  return t(props.nounGender === 'm' ? 'allM' : 'allF', { n })
}

/** Las opciones de un filtro con cuántas filas tiene cada una, en la tabla entera. */
function optionsOf(column: TableColumn): { value: string; count: number }[] {
  return column.options.map(value => {
    const id = normalizeTableText(value)
    return {
      value,
      count: rows.value.filter(
        row => normalizeTableText(row.cells[column.index]?.text ?? '') === id
      ).length,
    }
  })
}

// Vuetify identifica cada fila por `item-value`; sin un `id` propio, su lugar en la lista
// original sirve y no cambia al ordenar ni al filtrar.
const orderOf = computed(() => new Map(props.items.map((item, order) => [item, order] as const)))
function identify(item: T): number {
  return orderOf.value.get(item) ?? -1
}

function pick(index: number, options: string[]) {
  picked[index] = options.length ? [...options] : undefined
}

function unpick(index: number, option: string) {
  pick(
    index,
    (picked[index] ?? []).filter(other => other !== option)
  )
}

function clearFilters() {
  query.value = ''
  for (const key of Object.keys(picked)) picked[Number(key)] = undefined
}

// Todo slot que la página escriba va a la tabla tal cual (`item.<key>`, `body.append`, `tfoot`…).
const tableSlots = computed(() => Object.keys(slots).filter(name => name !== 'no-data'))

// `class` y `style` van a la raíz, que es el elemento que lleva el atributo de estilo con alcance
// de la página: así `.mi-tabla :deep(td)` de un `<style scoped>` encuentra las celdas. Lo demás
// (`density`, `row-props`, `hover`…) va a la tabla.
const attrs = useAttrs()
const tableAttrs = computed(() =>
  Object.fromEntries(
    Object.entries(attrs).filter(
      ([name]) => !['class', 'style', 'row-props', 'rowProps'].includes(name)
    )
  )
)

/** Las clases de la ficha apilada, sumadas a lo que la página le ponga a la fila. */
type RowProps =
  Record<string, unknown> | ((data: { item: T; index: number }) => Record<string, unknown>)
function rowProps(data: { item: T; index: number }): Record<string, unknown> {
  const given = (attrs['row-props'] ?? attrs.rowProps) as RowProps | undefined
  const own = typeof given === 'function' ? given(data) : given
  return {
    ...own,
    class: [
      own?.class,
      'cu-record',
      {
        'cu-record--lead': roles.value.includes('lead'),
        'cu-record--half': longLead.value,
        'cu-record--more': data.index >= PHONE_ROWS,
      },
    ],
  }
}
</script>

<style scoped>
/* El marco es de este componente: 1 px, 12 px de radio y 16 px de borde a contenido en todo lo que
   dibuja (barra, celdas, ficha y pie). Ninguna página le pone otro. */
.cu-data-tools {
  overflow: clip;
  border: var(--cu-table-rule);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.cu-data-tools__bar,
.cu-data-tools__status,
.cu-data-tools__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 16px;
}

.cu-data-tools__bar,
.cu-data-tools__status {
  border-bottom: var(--cu-table-rule);
}

.cu-data-tools__search {
  flex: 1 1 0;
  min-width: 0;
  max-width: 360px;
}

.cu-data-tools__search :deep(.v-field) {
  --v-input-control-height: 44px;
  background: rgb(var(--v-theme-background));
}

.cu-data-tools__search :deep(.v-field__input) {
  min-height: 44px;
  padding-block: 8px;
}

.cu-data-tools__btn {
  flex: 0 0 auto;
  height: 44px;
  letter-spacing: normal;
}

.cu-data-tools__btn.v-btn--variant-outlined {
  border-color: rgba(var(--v-border-color), var(--v-border-opacity));
}

.cu-data-tools__total {
  margin-inline-start: auto;
  color: var(--cu-table-muted);
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}

.cu-data-tools__status {
  padding-block: 12px;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}

.cu-data-tools__status strong {
  margin-inline-end: 4px;
  font-weight: 600;
}

.cu-data-tools__foot {
  justify-content: space-between;
  min-height: 64px;
  padding-block: 12px;
  border-top: var(--cu-table-rule);
  background: var(--cu-table-band);
  color: var(--cu-table-muted);
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}

.cu-data-tools__foot .v-btn {
  height: 40px;
}

.cu-data-tools__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-block: 32px;
  font-size: 0.875rem;
  line-height: 1.5;
}

.cu-data-tools__empty span {
  color: var(--cu-table-muted);
}

.cu-data-tools__empty .v-btn {
  margin-top: 8px;
}

/* El encabezado apilado de Vuetify queda vacío: el orden está en la barra. */
.cu-data-tools :deep(thead > tr:has(> .v-data-table-headers--mobile)) {
  display: none;
}

/* El margen de `DialogHeader`: título, casilleros y botones en la misma vertical. */
.cu-data-tools__sheet {
  --cu-dialog-gutter: 20px;
}

.cu-data-tools__sheet-foot {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cu-data-tools__sheet .cu-data-tools__sheet-body {
  padding: 8px 0;
}

.cu-data-tools__sheet-title {
  padding: 8px var(--cu-dialog-gutter, 16px) 0;
  color: var(--cu-table-muted);
  font-size: 0.8rem;
  font-weight: 700;
}

.cu-data-tools__sorts {
  padding-inline: calc(var(--cu-dialog-gutter, 16px) - 8px);
}

.cu-data-tools__sorts :deep(.v-selection-control) {
  min-height: 44px;
}

.cu-data-tools__sheet-foot {
  padding: 12px var(--cu-dialog-gutter, 16px) calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: var(--cu-table-rule);
}

.cu-data-tools__sheet-foot .v-btn {
  height: 44px;
}

@media (min-width: 960px) {
  .cu-data-tools__bar--phone,
  .cu-data-tools__foot--phone {
    display: none;
  }
}

@media (max-width: 959.98px) {
  .cu-data-tools:not(.cu-data-tools--all) :deep(.cu-record--more) {
    display: none;
  }

  .cu-data-tools__search {
    flex-basis: 100%;
    max-width: none;
  }

  .cu-data-tools__bar .cu-data-tools__btn {
    flex: 1 1 0;
    min-width: 0;
  }

  .cu-data-tools__btn :deep(.v-btn__content) {
    min-width: 0;
  }

  .cu-data-tools__btn-text {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
