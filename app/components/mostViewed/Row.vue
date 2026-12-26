<!-- Un puesto de lo más visto: el número, el aviso y cuántas personas lo miraron, con una barra contra el primero. -->
<template>
  <DirectoryListingRow
    :title="price ? row.title : facts"
    :price="price || row.title"
    :meta="price ? facts : ''"
    :picture="row.image"
    :icon="icon"
    :to="row.path ? localePath(row.path) : undefined"
    :href="row.path ? null : row.url"
    data-testid="most-viewed-row"
  >
    <template #start>
      <span class="mv-row__place">{{ place }}</span>
    </template>
    <template #extra>
      <span class="mv-row__visits">
        <b>{{ visitsLabel(visits) }}</b>
        <span v-if="change" class="mv-row__change">{{ change }}</span>
      </span>
      <span class="mv-row__track" aria-hidden="true">
        <span :style="{ width: `${Math.max(2, (visits / highest) * 100)}%` }" />
      </span>
    </template>
  </DirectoryListingRow>
</template>

<script setup lang="ts">
import { changeLabel, rowPrice, visitsLabel, type MostViewedRow } from '~/utils/mostViewed'

const props = withDefaults(
  defineProps<{
    row: MostViewedRow
    place: number
    visits: number
    /** Las visitas del primero: su barra es la entera. */
    highest: number
    /** Las del período anterior; null si todavía no se puede comparar. */
    before?: number | null
    icon: string
  }>(),
  { before: null }
)
const localePath = useLocalePath()
const price = computed(() => rowPrice(props.row))
const facts = computed(() => props.row.facts.join(' · '))
const change = computed(() => changeLabel(props.visits, props.before))
</script>

<style scoped>
.mv-row__place {
  min-width: 2ch;
  margin-inline-start: 8px;
  color: var(--cu-ink-soft);
  font-size: var(--cu-font-body);
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  text-align: center;
}
.mv-row__visits {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--cu-space-2);
  font-variant-numeric: tabular-nums;
}
.mv-row__change {
  color: var(--cu-ink-soft);
}
.mv-row__track {
  display: block;
  height: 6px;
  margin-top: 4px;
  border-radius: 3px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.mv-row__track > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: rgb(var(--v-theme-primary));
}
</style>
