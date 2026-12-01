<template>
  <div
    ref="root"
    class="cu-table-tools"
    :class="{ 'cu-table-tools--cards': cards, 'cu-table-tools--stack-md': stackMd }"
  >
    <div class="cu-table-tools__bar d-print-none">
      <VTextField
        v-model="query"
        class="cu-table-tools__search"
        density="compact"
        variant="outlined"
        hide-details
        clearable
        prepend-inner-icon="mdi-magnify"
        :placeholder="t('search')"
        :aria-label="label ? t('searchIn', { table: label }) : t('search')"
        autocomplete="off"
      />

      <!-- Reserved from the server: on a phone it is a row of its own under the search, and the
           buttons that arrive on hydration must not push the table down. -->
      <div class="cu-table-tools__actions">
        <VMenu
          v-if="ready && filterColumns.length"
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
          <VList class="cu-table-tools__menu" density="comfortable">
            <template v-for="column in filterColumns" :key="column.index">
              <VListSubheader>{{ column.label }}</VListSubheader>
              <div class="cu-table-tools__options">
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

        <VMenu v-if="ready && sortColumns.length" :offset="8">
          <template #activator="{ props: menu }">
            <VBtn
              v-bind="menu"
              class="cu-table-tools__sort"
              variant="outlined"
              prepend-icon="mdi-sort"
              :color="sortIndex === null ? undefined : 'primary'"
              data-testid="table-tools-sort"
            >
              {{ t('sort') }}
            </VBtn>
          </template>
          <VList density="comfortable" :aria-label="t('sortBy')">
            <VListItem
              v-for="column in sortColumns"
              :key="column.index"
              :active="sortIndex === column.index"
              :append-icon="sortIcon(column.index)"
              :title="column.label"
              @click="sortBy(column.index)"
            />
            <VDivider v-if="sortIndex !== null" />
            <VListItem v-if="sortIndex !== null" :title="t('unsorted')" @click="clearSort" />
          </VList>
        </VMenu>
      </div>
    </div>

    <slot />

    <!-- Only once something is filtered: it is the answer to what the reader just typed or
         picked, so it may take a line of its own. -->
    <p v-if="ready && filtering" class="cu-table-tools__status" role="status">
      {{ shown === 0 ? t('none') : t('count', { shown, total }) }}
      <VBtn
        variant="text"
        size="small"
        color="link"
        class="cu-table-tools__clear"
        @click="clearFilters"
      >
        {{ t('clear') }}
      </VBtn>
    </p>
  </div>
</template>

<script setup lang="ts">
// Búsqueda, filtros y orden para una tabla que ya existe.
//
// Envuelve a la tabla tal como está escrita (`<VTable class="cu-mobile-cards">` o un `<table>`),
// sin pedirle datos ni encabezados: lee las celdas ya dibujadas. Así sirve igual para las tablas
// que salen de un `v-for` y para las escritas a mano, y el modo tarjeta del teléfono no cambia.
//
//   <TableTools label="las comisiones">
//     <VTable class="cu-mobile-cards"> … </VTable>
//   </TableTools>
//
// - Buscar: cada palabra, en cualquier celda de la fila, sin tildes.
// - Filtros: una columna de texto con 2 a 6 valores que se repiten (utils/tableTools.ts).
// - Orden: clic en el encabezado; en el teléfono, donde el modo tarjeta lo oculta, el menú.
//   Una celda cuyo texto no dice su valor lo declara: `<td :data-sort="0">instante</td>`.
//   Una fila que no es un dato (un total) lleva `data-cu-fixed` y queda donde está.
//
// Las filas se reordenan en el DOM, entre los mismos vecinos que tenían: no cambia nada que Vue
// use como ancla, y si Vue vuelve a dibujar la lista se relee y se reaplica. Una fila filtrada
// se oculta con un atributo (`data-cu-out`), que Vue no pisa, y no con una clase.
//
// La barra viaja en el HTML del servidor con el buscador; los botones aparecen al hidratar, al
// lado, sin mover nada de lo que está debajo.
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  compareTableCells,
  describeTableColumns,
  parseTableValue,
  tableRowMatches,
  type TableCell,
  type TableColumn,
} from '~/utils/tableTools'

defineProps<{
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
      sortHint: 'Ordenar por {column}',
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
      sortHint: 'Sort by {column}',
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
      sortHint: 'Ordenar por {column}',
    },
  },
})

interface Row {
  el: HTMLTableRowElement
  cells: TableCell[]
  order: number
}

const root = ref<HTMLElement | null>(null)
const ready = ref(false)
const query = ref('')
const picked = reactive<Record<number, string | undefined>>({})
const sortIndex = ref<number | null>(null)
const sortDirection = ref<'asc' | 'desc'>('asc')
const columns = ref<TableColumn[]>([])
const shown = ref(0)
const total = ref(0)
// The table collapses into cards on a phone and hides its header: sorting needs the menu there.
const cards = ref(false)
// `cu-stack-md` keeps those cards up to 960px (a phone held sideways): the menu stays that far too.
const stackMd = ref(false)

let rows: Row[] = []
let heads: HTMLTableCellElement[] = []
let canSort = false
let observer: MutationObserver | null = null
let watched: Element | null = null
let pending = 0
// The order each row had before anyone sorted: what "original order" goes back to.
const firstSeen = new WeakMap<HTMLTableRowElement, number>()
let seen = 0

const filterColumns = computed(() => columns.value.filter(column => column.options.length))
const sortColumns = computed(() =>
  canSort ? columns.value.filter(column => column.sortable && column.label) : []
)
const pickedCount = computed(() => Object.values(picked).filter(Boolean).length)
const filtering = computed(() => pickedCount.value > 0 || !!query.value?.trim())

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()

function read() {
  const table = root.value?.querySelector('table') ?? null
  // Watch the table, not the bar: typing in the search must not look like a new table. Until
  // there is one (a block that renders late), watch for it.
  watched = table ?? root.value
  if (!table) {
    rows = []
    columns.value = []
    return
  }
  cards.value = !!table.closest('.cu-mobile-cards')
  stackMd.value = !!table.closest('.cu-stack-md')
  const body = [...table.tBodies].flatMap(section => [...section.rows])
  const data = body.filter(row => !row.hasAttribute('data-cu-fixed'))
  // A merged cell means a row is not one record: searching still works, sorting would lie.
  canSort =
    data.length === body.length &&
    !data.some(row => [...row.cells].some(cell => cell.colSpan > 1 || cell.rowSpan > 1))
  rows = data.map(el => {
    if (!firstSeen.has(el)) firstSeen.set(el, seen++)
    return {
      el,
      order: firstSeen.get(el)!,
      cells: [...el.cells].map(cell => {
        const visible = text(cell)
        const declared = cell.dataset.sort
        return {
          text: visible,
          value: declared === undefined ? parseTableValue(visible) : Number(declared),
        }
      }),
    }
  })
  const headRow = table.tHead ? [...table.tHead.rows].at(-1) : undefined
  heads = headRow ? [...headRow.cells] : []
  const labels = heads.length
    ? heads.map(text)
    : [...(data[0]?.cells ?? [])].map(cell => cell.dataset.label ?? '')
  columns.value = describeTableColumns(
    labels,
    rows.map(row => row.cells)
  )
  // A filter whose option is gone, or a sort on a column that no longer sorts, stops applying.
  for (const index of Object.keys(picked).map(Number)) {
    if (!columns.value[index]?.options.includes(picked[index] ?? '')) picked[index] = undefined
  }
  if (sortIndex.value !== null && !columns.value[sortIndex.value]?.sortable) sortIndex.value = null
}

/** Put each row where the sorted list wants it, using only the places rows already occupy. */
function reorder(ordered: Row[]) {
  const sections = new Map<Element, Row[]>()
  for (const row of ordered) {
    const section = row.el.parentElement
    if (!section) continue
    if (!sections.has(section)) sections.set(section, [])
    sections.get(section)!.push(row)
  }
  for (const [section, wanted] of sections) {
    const mine = new Set(wanted.map(row => row.el))
    const current = [...section.children].filter(el => mine.has(el as HTMLTableRowElement))
    if (current.every((el, i) => el === wanted[i]!.el)) continue
    const places = current.map(el => {
      const mark = document.createComment('')
      el.before(mark)
      return mark
    })
    wanted.forEach((row, i) => places[i]!.replaceWith(row.el))
  }
}

function apply() {
  if (!root.value) return
  const index = sortIndex.value
  const column = index === null ? undefined : columns.value[index]
  const ordered = [...rows].sort((a, b) => {
    const byColumn =
      index !== null && column
        ? compareTableCells(a.cells[index], b.cells[index], column.numeric, sortDirection.value)
        : 0
    return byColumn || a.order - b.order
  })
  let visible = 0
  observer?.disconnect()
  if (canSort) reorder(ordered)
  for (const row of rows) {
    const match = tableRowMatches(row.cells, query.value ?? '', picked)
    row.el.toggleAttribute('data-cu-out', !match)
    if (match) visible++
  }
  heads.forEach((head, i) => {
    const sortable = canSort && !!columns.value[i]?.sortable
    head.toggleAttribute('data-cu-sort', sortable)
    if (!sortable) {
      head.removeAttribute('aria-sort')
      head.removeAttribute('tabindex')
      return
    }
    head.tabIndex = 0
    head.title = t('sortHint', { column: columns.value[i]!.label })
    head.setAttribute(
      'aria-sort',
      index === i ? (sortDirection.value === 'asc' ? 'ascending' : 'descending') : 'none'
    )
  })
  shown.value = visible
  total.value = rows.length
  watchTable()
}

function watchTable() {
  if (!watched || !observer) return
  observer.observe(watched, { childList: true, subtree: true, characterData: true })
}

// Vue drew the table again (new rows, another tab of data): read it and apply the same choices.
function refresh() {
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(() => {
    read()
    apply()
  })
}

function sortBy(index: number) {
  if (sortIndex.value === index) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortIndex.value = index
    // A figure is usually sorted to find the lowest; so is a name.
    sortDirection.value = 'asc'
  }
  apply()
}

function clearSort() {
  sortIndex.value = null
  apply()
}

function sortIcon(index: number) {
  if (sortIndex.value !== index) return undefined
  return sortDirection.value === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down'
}

function pick(index: number, option: unknown) {
  picked[index] = typeof option === 'string' ? option : undefined
  apply()
}

function clearFilters() {
  query.value = ''
  for (const index of Object.keys(picked).map(Number)) picked[index] = undefined
  apply()
}

function headOf(event: Event): number {
  const head = (event.target as Element | null)?.closest?.('th[data-cu-sort]')
  return head ? heads.indexOf(head as HTMLTableCellElement) : -1
}

function onClick(event: MouseEvent) {
  // A link or a button inside the header keeps its own click.
  if ((event.target as Element | null)?.closest?.('a, button, input, select')) return
  const index = headOf(event)
  if (index >= 0) sortBy(index)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  if ((event.target as Element | null)?.tagName !== 'TH') return
  const index = headOf(event)
  if (index < 0) return
  event.preventDefault()
  sortBy(index)
}

watch(query, apply)

onMounted(() => {
  observer = new MutationObserver(refresh)
  root.value?.addEventListener('click', onClick)
  root.value?.addEventListener('keydown', onKeydown)
  read()
  apply()
  ready.value = true
})

onBeforeUnmount(() => {
  cancelAnimationFrame(pending)
  observer?.disconnect()
  observer = null
  root.value?.removeEventListener('click', onClick)
  root.value?.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.cu-table-tools__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  /* The bar is a group of its own: 8px between its controls, 16 to the table it acts on. */
  margin-bottom: 16px;
}

.cu-table-tools__actions {
  display: flex;
  gap: 8px;
  min-height: 40px;
}

.cu-table-tools__search {
  flex: 1 1 0;
  min-width: 0;
  max-width: 320px;
}

.cu-table-tools__actions .v-btn {
  flex: 0 0 auto;
  height: 40px;
}

.cu-table-tools__menu {
  padding-bottom: 8px;
}

.cu-table-tools__options {
  padding-inline: 16px;
}

.cu-table-tools__status {
  margin: 12px 0 0;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cu-table-tools__clear {
  margin-inline-start: 8px;
}

/* The table is the slot's: its rows and headers are reached from here. */
.cu-table-tools :deep(tr[data-cu-out]) {
  display: none !important;
}

.cu-table-tools :deep(th[data-cu-sort]) {
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}

/* The arrow is drawn, not typed: a glyph in the header would be read aloud and would change
   the text the column is described by. Quiet until the column is the sorted one. */
.cu-table-tools :deep(th[data-cu-sort])::after {
  content: '';
  display: inline-block;
  width: 0.5em;
  height: 0.5em;
  margin-inline-start: 6px;
  border-inline-end: 2px solid currentColor;
  border-block-end: 2px solid currentColor;
  opacity: 0;
  transform: translateY(-2px) rotate(45deg);
  transition: opacity 0.14s cubic-bezier(0.2, 0, 0, 1);
}

.cu-table-tools :deep(th[data-cu-sort]:hover)::after,
.cu-table-tools :deep(th[data-cu-sort]:focus-visible)::after {
  opacity: 0.4;
}

.cu-table-tools :deep(th[aria-sort='ascending'])::after {
  opacity: 1;
  color: rgb(var(--v-theme-link));
  transform: translateY(2px) rotate(-135deg);
}

.cu-table-tools :deep(th[aria-sort='descending'])::after {
  opacity: 1;
  color: rgb(var(--v-theme-link));
}

/* In the card mode of the phone the header is hidden, so the menu is the way to sort; with the
   header on screen the menu would be a second control for the same thing. A `cu-stack-md` table
   stays in cards up to 960px, so its menu stays until the header comes back. */
@media (min-width: 600px) {
  .cu-table-tools--cards:not(.cu-table-tools--stack-md) .cu-table-tools__sort {
    display: none;
  }
}

@media (min-width: 960px) {
  .cu-table-tools--stack-md .cu-table-tools__sort {
    display: none;
  }
}

@media (max-width: 599.98px) {
  .cu-table-tools__search {
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
