<!-- Un puesto de lo más visto: el número, el aviso y cuántas personas lo miraron, con una barra contra el primero. -->
<template>
  <DirectoryListingRow
    named
    :title="row.title"
    :price="price"
    :meta="row.facts.join(' · ')"
    :picture="row.image"
    :icon="icon"
    :to="row.path ? localePath(row.path) : undefined"
    :href="row.path ? null : row.url"
    :photo="photo"
    quick-view
    data-testid="most-viewed-row"
    @quick-view="emit('quick-view')"
  >
    <template #start>
      <span class="mv-row__place">{{ place }}</span>
    </template>
    <template v-if="row.closed" #mark>
      <ClosedMark :closed="row.closed" :rubro="rubro" />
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
import type { ClosedRubro } from '~/utils/closedListings'
import {
  changeLabel,
  rowPrice,
  visitsLabel,
  type MostViewedPage,
  type MostViewedRow,
} from '~/utils/mostViewed'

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
    /** Con qué palabra se dice lo que ya no se ofrece: vendido o alquilado. */
    rubro?: ClosedRubro
    /** Cómo se encuadra su foto en el teléfono. */
    photo?: MostViewedPage['photo']
  }>(),
  { before: null, rubro: undefined, photo: 'cover' }
)
/** Un aviso sin ficha propia: se mira acá, en la ficha emergente. */
const emit = defineEmits<{ 'quick-view': [] }>()
const localePath = useLocalePath()
/** De lo que ya no se ofrece se sabe qué pedía, no por cuánto se vendió. */
const price = computed(() => {
  const asked = rowPrice(props.row)
  return props.row.closed && asked ? `Pedía ${asked}` : asked
})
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
  max-width: 420px;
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
/* En el teléfono el puesto va sobre la foto (components/directory/ListingRow.vue), en su propio fondo:
   se lee contra cualquier imagen. */
@media (min-width: 360px) and (max-width: 599px) {
  .listing-row--photo .mv-row__place {
    min-width: 36px;
    margin: 0;
    padding-inline: 8px;
    border-radius: 8px;
    background: rgb(var(--v-theme-surface));
    color: rgb(var(--v-theme-on-surface));
    line-height: 36px;
  }
  .listing-row--photo .mv-row__track {
    max-width: none;
  }
}
</style>
