<template>
  <div class="bdt">
    <!-- Los filtros. Viven en la URL (?q=&rubro=&tipo=&emisor=) para que una búsqueda se pueda
         compartir; se escriben con history.replaceState y no con el router, así la página no salta
         al ancla ni corre los hooks de ruta en cada tecla (utils/historyQuery.ts). -->
    <div class="bdt-filters mb-2">
      <VTextField
        v-model="searchInput"
        label="Buscar comercio"
        placeholder="Nombre o qué vende: hamburguesa, farmacia…"
        prepend-inner-icon="mdi-magnify"
        clearable
        hide-details
        class="bdt-search"
      />
      <VSelect
        v-if="mode === 'bank' && rubroItems.length > 1"
        v-model="rubro"
        :items="rubroItems"
        label="Rubro"
        clearable
        hide-details
        class="bdt-select"
      />
      <VSelect
        v-if="mode === 'rubro' && emisorItems.length > 1"
        v-model="emisor"
        :items="emisorItems"
        label="Emisor"
        clearable
        hide-details
        class="bdt-select"
      />
    </div>

    <VChipGroup
      v-model="tipo"
      column
      selected-class="text-primary"
      class="mb-1"
      aria-label="Con qué tarjeta"
    >
      <!-- Vuetify dibuja el chip como un <span> con tabindex y sin rol: sin `role="button"` y
           `aria-pressed` un lector de pantalla no sabe que es un filtro ni cuál está puesto. -->
      <VChip
        v-for="kind in kindChips"
        :key="kind.value"
        :value="kind.value"
        size="small"
        filter
        role="button"
        :aria-pressed="tipo === kind.value"
      >
        {{ kind.label }} ({{ fmt(kind.count) }})
      </VChip>
    </VChipGroup>

    <p class="text-body-2 text-medium-emphasis mb-2" aria-live="polite">{{ countText }}</p>

    <VDataTable
      v-model:page="page"
      v-model:sort-by="sortBy"
      :headers="headers"
      :items="filtered"
      :items-per-page="perPage"
      item-value="brandId"
      must-sort
      hide-default-footer
      class="bdt-table"
      :aria-label="ariaLabel"
    >
      <template #item.name="{ item }">
        <NuxtLink
          v-if="item.pageSlug"
          :to="localePath(`/descuentos-con-tarjeta-uruguay/marca/${item.pageSlug}`)"
          class="bdt-name bdt-link"
        >
          {{ item.name }}
        </NuxtLink>
        <span v-else class="bdt-name">{{ item.name }}</span>
        <span v-if="describe(item)" class="bdt-desc text-medium-emphasis">
          {{ describe(item) }}
        </span>
        <!-- Under 960 px the rows stack: locales, card type and the other issuers fold into this
             line instead of three labelled rows each (a brand took most of a phone screen). -->
        <span class="bdt-meta bdt-narrow-only">{{ metaLine(item) }}</span>
      </template>

      <template #item.discount="{ item }">
        <span v-for="line in discountLines(item)" :key="line" class="bdt-tier">{{ line }}</span>
        <span v-if="restrictions(item)" class="bdt-note text-medium-emphasis">
          {{ restrictions(item) }}
        </span>
      </template>

      <template #item.issuers="{ item }">
        <div class="bdt-chips">
          <VChip
            v-for="issuer in issuersOf(item)"
            :key="issuer.bankId"
            :to="issuer.to || undefined"
            size="small"
            variant="tonal"
          >
            <span class="bdt-dot mr-1" :style="{ background: issuer.color }" aria-hidden="true" />
            {{ issuer.name }}<template v-if="issuer.days">&nbsp;({{ issuer.days }})</template>
          </VChip>
        </div>
      </template>

      <template #item.locations="{ item }">{{
        item.locations ? fmt(item.locations) : '—'
      }}</template>

      <template #item.kinds="{ item }">
        <div class="bdt-chips">
          <VChip
            v-if="kindsOf(item).credit"
            size="small"
            variant="tonal"
            color="primary"
            prepend-icon="mdi-credit-card-outline"
          >
            Crédito
          </VChip>
          <VChip
            v-if="kindsOf(item).debit"
            size="small"
            variant="tonal"
            prepend-icon="mdi-card-bulleted-outline"
          >
            Débito
          </VChip>
        </div>
      </template>

      <template #item.others="{ item }">
        <div v-if="othersOf(item).length" class="bdt-chips">
          <VChip
            v-for="other in othersOf(item)"
            :key="other.bankId"
            :to="other.to || undefined"
            size="small"
            variant="tonal"
          >
            <span class="bdt-dot mr-1" :style="{ background: other.color }" aria-hidden="true" />
            {{ other.name }}
          </VChip>
        </div>
        <span v-else class="text-medium-emphasis">sólo {{ bankName }}</span>
      </template>

      <template #no-data>
        <div class="py-6 text-center">
          <p class="text-body-1 font-weight-bold mb-1">Ningún comercio coincide</p>
          <p class="text-body-2 text-medium-emphasis mb-3">
            Probá con otra palabra o sacá alguno de los filtros.
          </p>
          <VBtn class="text-none" color="primary" variant="tonal" @click="clearFilters">
            Limpiar filtros
          </VBtn>
        </div>
      </template>
    </VDataTable>

    <VPagination
      v-if="pageCount > 1"
      v-model="page"
      :length="pageCount"
      :total-visible="xs ? 1 : 5"
      size="small"
      class="mt-2"
      aria-label="Páginas de comercios"
    />

    <!-- The table shows 25 rows per page, so the server HTML only links the first 25 brands.
         Every brand with its own page keeps a link here (the old list linked them all). -->
    <nav
      v-if="pageCount > 1 && pagedBrandLinks.length"
      class="bdt-all-links mt-5"
      aria-label="Marcas con ficha propia"
    >
      <p class="text-body-2 text-medium-emphasis mb-2">Las marcas con ficha propia:</p>
      <p class="text-body-2 mb-0">
        <template v-for="(row, i) in pagedBrandLinks" :key="row.brandId">
          <NuxtLink :to="localePath(`/descuentos-con-tarjeta-uruguay/marca/${row.pageSlug}`)">{{
            row.name
          }}</NuxtLink
          ><span v-if="i < pagedBrandLinks.length - 1" aria-hidden="true"> · </span>
        </template>
      </p>
    </nav>

    <!-- Los rubros, cada uno hacia la comparativa entre todos los emisores. Antes eran el
         encabezado de cada grupo de la lista; la tabla los volvió un filtro, y estos enlaces
         quedan en el HTML del servidor para que ninguna página de rubro pierda su enlace. -->
    <div v-if="mode === 'bank' && rubroLinks.length" class="mt-5">
      <p class="text-body-2 text-medium-emphasis mb-2">
        Cada rubro, comparado entre todos los emisores:
      </p>
      <div class="d-flex flex-wrap ga-2">
        <VChip v-for="link in rubroLinks" :key="link.to" :to="link.to" size="small" variant="tonal">
          {{ link.label }} ({{ fmt(link.count) }})
        </VChip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VDataTable, VPagination } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import { BANKOS_BANK_BY_ID, dayRestrictionLabel } from '~/utils/bankos'
import type { OfferTier } from '~/utils/bankosBrands'
import { bankPageForBankId, categoryPageForCategory } from '~/utils/bankosPages'
import {
  brandDescription,
  countByCategory,
  filterBrandRows,
  hasCredit,
  hasDebit,
  offersFor,
  readKind,
  readText,
  rowsPerPage,
  type BrandTableRow,
  type CardKind,
} from '~/utils/bankosBrandTable'
import { replaceQueryInPlace } from '~/utils/historyQuery'

const props = defineProps<{
  rows: BrandTableRow[]
  tiers: OfferTier[]
  /** `bank`: las marcas de UN emisor (todos los rubros). `rubro`: las de un rubro (todos los emisores). */
  mode: 'bank' | 'rubro'
  /** El emisor de la página (modo `bank`). */
  bankId?: string
  /** La categoría del rubro de la página (modo `rubro`): no se repite en cada fila. */
  category?: string
  /** Una aclaración extra por marca (el tope de Mercado Pago). */
  note?: (row: BrandTableRow) => string
  ariaLabel?: string
}>()

const localePath = useLocalePath()
const route = useRoute()
// On a phone the five page numbers, two ellipses and both arrows (9 buttons, 450px) pushed the
// arrows off a 320px screen and the page scrolled sideways: one number between the arrows there.
const { xs } = useDisplay()

const QUERY_KEYS = ['q', 'rubro', 'tipo', 'emisor'] as const

// ─── Estado de los filtros, sembrado desde la URL (también en el servidor) ────
const searchInput = ref<string | null>(readText(route.query.q))
const search = ref(searchInput.value ?? '')
const rubro = ref<string | null>(readText(route.query.rubro) || null)
const tipo = ref<CardKind | null>(readKind(route.query.tipo))
const emisor = ref<string | null>(readText(route.query.emisor, 40) || null)
const page = ref(1)
const sortBy = ref<{ key: string; order: 'asc' | 'desc' }[]>([{ key: 'locations', order: 'desc' }])

// La búsqueda filtra 566 filas: barato, pero cada tecla repintaba la tabla y reescribía la URL.
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchInput, value => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => (search.value = value ?? ''), 200)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

const categoryLabel = (category: string): string =>
  categoryPageForCategory(category)?.label ?? category

const filtered = computed(() =>
  filterBrandRows(
    props.rows,
    {
      q: search.value,
      rubro: props.mode === 'bank' ? rubro.value : null,
      tipo: tipo.value,
      emisor: props.mode === 'rubro' ? emisor.value : null,
    },
    categoryLabel
  )
)

/** Every brand of this page that has its own page, alphabetical (not just the filtered ones). */
const pagedBrandLinks = computed(() =>
  props.rows.filter(row => row.pageSlug).sort((a, b) => a.name.localeCompare(b.name, 'es'))
)
const perPage = computed(() => rowsPerPage(filtered.value.length))
const pageCount = computed(() =>
  perPage.value < 0 ? 1 : Math.ceil(filtered.value.length / perPage.value)
)

watch([search, rubro, tipo, emisor], () => {
  page.value = 1
  if (!import.meta.client) return
  const query: Record<string, string> = {}
  new URLSearchParams(window.location.search).forEach((value, name) => {
    if (!(QUERY_KEYS as readonly string[]).includes(name)) query[name] = value
  })
  const q = search.value.trim()
  if (q) query.q = q
  if (rubro.value) query.rubro = rubro.value
  if (tipo.value) query.tipo = tipo.value
  if (emisor.value) query.emisor = emisor.value
  replaceQueryInPlace(query)
})

function clearFilters() {
  clearTimeout(searchTimer)
  searchInput.value = ''
  search.value = ''
  rubro.value = null
  tipo.value = null
  emisor.value = null
}

// ─── Opciones de los filtros, con su cuenta ───────────────────────────────────
const categoryCounts = computed(() => countByCategory(props.rows, categoryLabel))

const rubroItems = computed(() =>
  categoryCounts.value.map(c => ({ title: `${c.label} (${fmt(c.count)})`, value: c.category }))
)

const rubroLinks = computed(() =>
  categoryCounts.value.flatMap(c => {
    const catPage = categoryPageForCategory(c.category)
    return catPage
      ? [
          {
            to: localePath(`/descuentos-con-tarjeta-uruguay/rubro/${catPage.slug}`),
            label: catPage.label,
            count: c.count,
          },
        ]
      : []
  })
)

const emisorItems = computed(() => {
  const counts = new Map<string, number>()
  for (const row of props.rows) {
    for (const offer of row.offers) counts.set(offer.bankId, (counts.get(offer.bankId) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({
      title: `${BANKOS_BANK_BY_ID[id]?.name ?? id} (${fmt(count)})`,
      value: id,
    }))
})

/** Cuántas marcas quedan con cada tarjeta, con los OTROS filtros puestos. */
const kindChips = computed(() => {
  const base = filterBrandRows(
    props.rows,
    {
      q: search.value,
      rubro: props.mode === 'bank' ? rubro.value : null,
      emisor: props.mode === 'rubro' ? emisor.value : null,
    },
    categoryLabel
  )
  const count = (kind: CardKind) =>
    filterBrandRows(base, { tipo: kind, emisor: props.mode === 'rubro' ? emisor.value : null })
      .length
  return [
    { value: 'credito' as const, label: 'Crédito', count: count('credito') },
    { value: 'debito' as const, label: 'Débito', count: count('debito') },
    { value: 'ambos' as const, label: 'Crédito y débito', count: count('ambos') },
  ]
})

const countText = computed(() => {
  const total = props.rows.length
  const shown = filtered.value.length
  const noun = (n: number) => (n === 1 ? 'comercio' : 'comercios')
  if (!shown) return `Ninguno de los ${fmt(total)} ${noun(total)} coincide.`
  const base =
    shown === total ? `${fmt(total)} ${noun(total)}` : `${fmt(shown)} de ${fmt(total)} comercios`
  if (perPage.value < 0) return `${base}.`
  const from = (page.value - 1) * perPage.value + 1
  const to = Math.min(shown, page.value * perPage.value)
  return `${base} · mostrando ${fmt(from)}–${fmt(to)}.`
})

// ─── Columnas ─────────────────────────────────────────────────────────────────
const hasOthers = computed(() => props.rows.some(row => row.otherBankIds?.length))

const headers = computed(() => {
  const name = {
    title: 'Comercio',
    key: 'name',
    sortable: true,
    cellProps: { class: 'cu-cell-title' },
  }
  // Kept as columns (the mobile sort menu lists sortable columns), hidden by CSS under 960 px,
  // where metaLine() says the same in one line.
  const locations = {
    title: 'Locales',
    key: 'locations',
    sortable: true,
    align: 'end' as const,
    cellProps: { class: 'bdt-wide-only' },
  }
  const kinds = {
    title: 'Tarjeta',
    key: 'kinds',
    sortable: false,
    cellProps: { class: 'bdt-wide-only' },
  }
  if (props.mode === 'rubro') {
    return [
      name,
      { title: 'Emisores', key: 'issuers', sortable: false, cellProps: { class: 'cu-cell-prose' } },
      locations,
      kinds,
    ]
  }
  return [
    name,
    { title: 'Descuento', key: 'discount', sortable: false, cellProps: { class: 'cu-cell-prose' } },
    locations,
    kinds,
    ...(hasOthers.value
      ? [
          {
            title: 'También con',
            key: 'others',
            sortable: false,
            cellProps: { class: 'cu-cell-prose bdt-wide-only' },
          },
        ]
      : []),
  ]
})

// ─── Celdas ───────────────────────────────────────────────────────────────────
const bankName = computed(() => BANKOS_BANK_BY_ID[props.bankId ?? '']?.name ?? 'este emisor')

function describe(row: BrandTableRow): string {
  // En la página de un emisor el rubro va al frente de la línea (no hay columna de rubro); en la
  // de un rubro ya lo dice el título de la página.
  return brandDescription(row, categoryLabel, props.mode === 'rubro' ? props.category : null)
}

function tierText(index: number): string {
  return index >= 0 ? (props.tiers[index]?.text ?? '') : ''
}

/** El texto del emisor, sin tocar: crédito primero y débito si dice otra cosa. */
function discountLines(row: BrandTableRow): string[] {
  const offer = offersFor(row, props.bankId)[0]
  if (!offer) return []
  const credit = tierText(offer.credit)
  const debit = tierText(offer.debit)
  const lines: string[] = []
  if (credit) lines.push(credit)
  if (debit && debit !== credit) lines.push(credit ? `Con débito: ${debit}` : debit)
  return lines
}

function restrictions(row: BrandTableRow): string {
  const days = offersFor(row, props.bankId).find(offer => offer.days?.length)?.days ?? null
  return [dayRestrictionLabel(days), props.note?.(row) ?? ''].filter(Boolean).join(' · ')
}

function bankLink(bankId: string): string {
  const bankPage = bankPageForBankId(bankId)
  return bankPage ? localePath(`/descuentos-con-tarjeta-uruguay/${bankPage.slug}`) : ''
}

/**
 * Los emisores de la marca, cada uno con SU restricción de días: colgar "solo lunes" de la marca
 * entera se lo atribuiría a los otros emisores.
 */
function issuersOf(row: BrandTableRow) {
  return row.offers.map(offer => ({
    bankId: offer.bankId,
    name: BANKOS_BANK_BY_ID[offer.bankId]?.name ?? offer.bankId,
    color: BANKOS_BANK_BY_ID[offer.bankId]?.color ?? 'currentColor',
    days: dayRestrictionLabel(offer.days ?? null),
    to: bankLink(offer.bankId),
  }))
}

function kindsOf(row: BrandTableRow) {
  const offers = offersFor(row, props.mode === 'bank' ? props.bankId : emisor.value)
  return { credit: hasCredit(offers), debit: hasDebit(offers) }
}

/** "45 locales · Crédito y débito · También con BBVA, OCA", for the stacked rows. */
function metaLine(row: BrandTableRow): string {
  // Una marca que la fuente publica sin dirección no tiene «0 locales»: no se sabe dónde está.
  const parts = row.locations
    ? [`${fmt(row.locations)} ${row.locations === 1 ? 'local' : 'locales'}`]
    : ['Sin local en el mapa']
  const kinds = kindsOf(row)
  const kind =
    kinds.credit && kinds.debit
      ? 'Crédito y débito'
      : kinds.credit
        ? 'Crédito'
        : kinds.debit
          ? 'Débito'
          : ''
  if (kind) parts.push(kind)
  if (props.mode === 'bank') {
    const others = othersOf(row).map(o => o.name)
    if (others.length) parts.push(`También con ${others.join(', ')}`)
  }
  return parts.join(' · ')
}

function othersOf(row: BrandTableRow) {
  return (row.otherBankIds ?? [])
    .filter(id => id !== props.bankId)
    .map(id => ({
      bankId: id,
      name: BANKOS_BANK_BY_ID[id]?.name ?? id,
      color: BANKOS_BANK_BY_ID[id]?.color ?? 'currentColor',
      to: bankLink(id),
    }))
}

function fmt(n: number): string {
  return new Intl.NumberFormat('es-UY').format(n)
}
</script>

<style scoped>
.bdt-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.bdt-search {
  flex: 1 1 240px;
}
.bdt-select {
  flex: 1 1 200px;
  max-width: 320px;
}
@media (max-width: 599.98px) {
  .bdt-select {
    max-width: none;
  }
}
.bdt-name {
  display: block;
  font-weight: 600;
}
/* Qué es el comercio, en dos renglones como mucho: sin esto, con el nombre solo, no se sabe si
   el descuento sirve. */
.bdt-meta {
  display: block;
  margin-top: 4px;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.bdt-narrow-only {
  display: none;
}
@media (max-width: 959.98px) {
  .bdt-narrow-only {
    display: block;
  }
  .bdt-table :deep(.bdt-wide-only) {
    display: none !important;
  }
  /* The sort is required (must-sort): a clear button there only empties the field. */
  .bdt-table :deep(.v-data-table-headers--mobile .v-field__clearable) {
    display: none;
  }
}
.bdt-desc {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  font-size: var(--cu-font-meta);
  line-height: 1.4;
  font-weight: 400;
}
.bdt-tier {
  display: block;
  line-height: 1.4;
}
.bdt-tier + .bdt-tier {
  margin-top: 4px;
}
.bdt-note {
  display: block;
  font-size: 0.75rem;
  margin-top: 4px;
}
.bdt-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-block: 4px;
}
.bdt-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 auto;
}
/* Token de link y no primary: en tema oscuro primary no llega a AA sobre la tarjeta. */
.bdt-link {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.bdt-link:hover,
.bdt-link:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}
</style>
