<template>
  <div class="ine-alt">
    <VChipGroup v-model="type" class="ine-alt__chips" aria-label="Filtrar por tipo">
      <VChip
        v-for="t in INE_ALTERNATIVE_TYPES"
        :key="t"
        :value="t"
        size="small"
        variant="outlined"
        filter
      >
        {{ t }} <span class="ine-alt__n">{{ countOf(t) }}</span>
      </VChip>
    </VChipGroup>

    <VDataTable
      :headers="headers"
      :items="rows"
      :mobile="smAndDown"
      :items-per-page="-1"
      item-value="url"
      density="comfortable"
      class="ine-alt__table"
      hide-default-footer
    >
      <template #item.name="{ item }">
        <a :href="item.url" target="_blank" rel="noopener" class="ine-alt__link">{{ item.name }}</a>
        <span class="ine-alt__kind">{{ item.kind }}</span>
      </template>
      <template #item.covers="{ item }">
        <span class="ine-alt__prose">{{ item.covers }}</span>
      </template>
      <template #item.strength="{ item }">
        <span class="ine-alt__prose">{{ item.strength }}</span>
      </template>
      <template #item.limit="{ item }">
        <span class="ine-alt__prose ine-alt__prose--muted">{{ item.limit }}</span>
      </template>
    </VDataTable>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VDataTable } from 'vuetify/components'
import { INE_ALTERNATIVES, INE_ALTERNATIVE_TYPES, type IneAlternativeType } from '~/utils/ineMcp'

const { smAndDown } = useDisplay()
const type = ref<IneAlternativeType | null>(null)

const headers = [
  { title: 'Proyecto', key: 'name', sortable: false },
  { title: 'Qué cubre de Uruguay', key: 'covers', sortable: false },
  { title: 'Dónde es mejor', key: 'strength', sortable: false },
  { title: 'Qué le falta', key: 'limit', sortable: false },
]

const rows = computed(() =>
  type.value ? INE_ALTERNATIVES.filter(a => a.type === type.value) : [...INE_ALTERNATIVES]
)
const countOf = (t: IneAlternativeType) => INE_ALTERNATIVES.filter(a => a.type === t).length
</script>

<style scoped>
.ine-alt__chips {
  margin-bottom: 8px;
}

@media (max-width: 599px) {
  .ine-alt__chips :deep(.v-slide-group__content) {
    flex-wrap: nowrap;
  }
}

.ine-alt__n {
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
}

.ine-alt__table {
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.ine-alt__table :deep(th) {
  font-size: 0.75rem !important;
  font-weight: 700 !important;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6) !important;
  white-space: nowrap;
}

/* The Table Row Is Not One Line Rule: three-line cells need room and a shared top line. */
.ine-alt__table :deep(td) {
  vertical-align: top;
  padding-top: 16px !important;
  padding-bottom: 16px !important;
}

.ine-alt__table :deep(td:first-child) {
  min-width: 200px;
}

.ine-alt__link {
  font-weight: 700;
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
  overflow-wrap: anywhere;
}

.ine-alt__kind {
  display: block;
  margin-top: 4px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.ine-alt__prose {
  display: block;
  font-size: 0.875rem;
  line-height: 1.45;
  min-width: 160px;
}

.ine-alt__prose--muted {
  color: rgba(var(--v-theme-on-surface), 0.76);
}

/* Mobile cards: each project becomes a block, its name first and full width. */
.ine-alt__table :deep(.v-data-table__tr--mobile) {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.ine-alt__table :deep(.v-data-table__tr--mobile > td) {
  padding-top: 8px !important;
  padding-bottom: 8px !important;
  min-width: 0 !important;
}

/* Long prose does not fit beside its label: label above, text below, both left-aligned. */
.ine-alt__table :deep(.v-data-table__tr--mobile > td) {
  display: grid !important;
  /* Vuetify's mobile cell is a two-column grid (label | value); prose needs one column. */
  grid-template-columns: minmax(0, 1fr) !important;
  gap: 4px;
  height: auto !important;
}

.ine-alt__table :deep(.v-data-table__tr--mobile .v-data-table__td-value) {
  text-align: left;
}

.ine-alt__table :deep(.v-data-table__tr--mobile .ine-alt__prose) {
  min-width: 0;
}

.ine-alt__table :deep(.v-data-table__tr--mobile > td:first-child) {
  padding-top: 16px !important;
}

.ine-alt__table :deep(.v-data-table__tr--mobile > td:last-child) {
  padding-bottom: 16px !important;
}
/* Mobile card labels at the Label step, so the value leads. */
.ine-alt__table :deep(.v-data-table__tr--mobile .v-data-table__td-title) {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
</style>
