<!--
  A small table that explains (a fee per case, an office per row): columns and rows as data.

    <FactTable :headers="[{ key: 'age', title: 'Edad' }, { key: 'lasts', title: 'Cuánto dura' }]"
               :items="VALIDITY_BANDS" />

  Same `headers`, `items` and `#item.<key>` slots as `DataTableTools`, which is the one for records
  a reader searches or sorts: moving from one to the other is changing the tag. It carries the
  phone contract by itself (`cu-mobile-cards`, a `data-label` per cell), so no page can forget it.
  The first column names the row and heads its card on a phone; `lead: false` keeps its label there.
-->
<template>
  <VTable class="fact-table cu-mobile-cards">
    <caption v-if="caption" class="d-sr-only">
      {{
        caption
      }}
    </caption>
    <thead>
      <tr>
        <th v-for="header in headers" :key="header.key" scope="col" :class="alignClass(header)">
          {{ header.title }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(item, row) in items" :key="row">
        <td
          v-for="(header, column) in headers"
          :key="header.key"
          :data-label="column === 0 && header.lead !== false ? '' : header.title"
          :class="[alignClass(header), { 'cu-cell-prose': header.prose }]"
        >
          <slot :name="`item.${header.key}`" :item="item" :value="item[header.key]">
            <span :class="{ 'font-weight-medium': column === 0 }">{{
              shown(item[header.key])
            }}</span>
          </slot>
        </td>
      </tr>
    </tbody>
  </VTable>
</template>

<script setup lang="ts" generic="T extends object">
import { glueFigures } from '~/utils/ogCardText'

type Row = T & Record<string, any>

/** A cell without a slot: a sentence keeps its figures whole, an empty field is a dash. */
const shown = (value: unknown) => (typeof value === 'string' ? glueFigures(value) : (value ?? '—'))

export interface FactTableHeader {
  key: string
  title: string
  /** `end` for figures. */
  align?: 'start' | 'end'
  /** The cell always holds a sentence: on a phone it takes a line of its own. */
  prose?: boolean
  /** First column only: `false` when the value needs its label («Edad», «Tramo»). */
  lead?: boolean
}

const props = withDefaults(
  defineProps<{
    headers: readonly FactTableHeader[]
    items: readonly T[]
    /** What the table is, for a screen reader. */
    caption?: string
  }>(),
  { caption: '' }
)

const items = computed(() => props.items as readonly Row[])
const alignClass = (header: FactTableHeader) => (header.align === 'end' ? 'cu-num' : undefined)
</script>

<style scoped>
.fact-table :deep(th) {
  white-space: nowrap;
}
.fact-table :deep(td) {
  vertical-align: top;
}
</style>
