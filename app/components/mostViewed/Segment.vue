<!--
  «Qué se mira más» de un rasgo (marca, barrio, precio): cada valor con su parte de las visitas y, en
  gris, su parte de los avisos. Donde la azul pasa a la gris hay más interés que oferta.
-->
<template>
  <SurfaceCard stretch padding="compact">
    <h3 :id="titleId" class="cu-block-title mv-segment__title">{{ title }}</h3>
    <ul class="cu-list-reset mv-segment__rows" :aria-labelledby="titleId">
      <li v-for="row in rows" :key="row.label">
        <component
          :is="row.query ? NuxtLink : 'span'"
          v-bind="linkOf(row)"
          class="mv-segment__name"
          >{{ row.label }}</component
        >
        <span class="mv-segment__figure">
          <b>{{ percent(row.visitsPct) }}</b> de las visitas
        </span>
        <span class="mv-segment__bar" aria-hidden="true">
          <span class="mv-segment__visits" :style="{ width: width(row.visitsPct) }" />
          <span class="mv-segment__listed" :style="{ width: width(row.listedPct) }" />
        </span>
        <span class="mv-segment__figure cu-ink-soft">
          <span>{{ percent(row.listedPct) }}</span> de los {{ many }}
        </span>
        <span v-if="interestRatio(row)" class="mv-segment__note">{{ interestRatio(row) }}</span>
      </li>
    </ul>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { interestRatio, type MostViewedSegmentRow } from '~/utils/mostViewed'

const props = defineProps<{
  title: string
  rows: readonly MostViewedSegmentRow[]
  /** El directorio: cada valor abre la lista con ese filtro puesto. */
  live: string
  /** Qué se ofrece: «avisos», «modelos». */
  many: string
}>()
const NuxtLink = resolveComponent('NuxtLink')
const localePath = useLocalePath()
const titleId = useId()

const linkOf = (row: MostViewedSegmentRow) =>
  row.query ? { to: { path: localePath(props.live), query: row.query } } : {}
const percent = (value: number) =>
  `${value.toLocaleString('es-UY', { maximumFractionDigits: value < 10 ? 1 : 0 })} %`
const highest = computed(() =>
  Math.max(1, ...props.rows.flatMap(row => [row.visitsPct, row.listedPct]))
)
const width = (value: number) => `${(value / highest.value) * 100}%`
</script>

<style scoped>
.mv-segment__title {
  margin-bottom: var(--cu-space-3);
}
.mv-segment__rows {
  display: grid;
  gap: var(--cu-space-4);
}
.mv-segment__rows > li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px var(--cu-space-3);
  align-items: baseline;
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.mv-segment__name {
  overflow-wrap: anywhere;
  font-weight: 600;
}
a.mv-segment__name {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.mv-segment__figure {
  font-variant-numeric: tabular-nums;
}
.mv-segment__bar,
.mv-segment__note {
  grid-column: 1 / -1;
}
.mv-segment__bar {
  display: grid;
  gap: 2px;
}
.mv-segment__bar > span {
  height: 6px;
  min-width: 2px;
  border-radius: 3px;
}
.mv-segment__visits {
  background: rgb(var(--v-theme-primary));
}
.mv-segment__listed {
  background: rgba(var(--v-theme-on-surface), 0.32);
}
.mv-segment__bar + .mv-segment__figure {
  grid-column: 1 / -1;
}
</style>
