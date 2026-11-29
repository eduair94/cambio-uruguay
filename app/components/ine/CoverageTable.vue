<template>
  <div class="ine-dt">
    <div class="ine-dt__tools">
      <VTextField
        v-model="search"
        class="ine-dt__search"
        label="Buscar una estadística"
        placeholder="inflación, alquileres, UI…"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="compact"
        hide-details
        clearable
      />
      <VChipGroup
        v-model="theme"
        class="ine-dt__chips"
        selected-class="ine-dt__chip--on"
        aria-label="Filtrar por tema"
      >
        <VChip v-for="t in INE_THEMES" :key="t" :value="t" size="small" variant="outlined" filter>
          {{ t }}
        </VChip>
      </VChipGroup>
    </div>
    <p class="ine-dt__count" aria-live="polite">
      {{ rows.length }} {{ rows.length === 1 ? 'operación' : 'operaciones' }} · {{ tableCount }}
      {{ tableCount === 1 ? 'tabla legible' : 'tablas legibles' }}
    </p>

    <VDataTable
      :headers="headers"
      :items="rows"
      :mobile="smAndDown"
      :items-per-page="10"
      :items-per-page-options="perPageOptions"
      item-value="code"
      density="comfortable"
      class="ine-dt__table"
      hover
    >
      <template #item.name="{ item }">
        <span class="ine-dt__name">{{ item.name }}</span>
        <span class="ine-dt__code">{{ item.code }}</span>
      </template>
      <template #item.theme="{ item }">
        <span class="ine-dt__muted">{{ item.theme }}</span>
      </template>
      <template #item.toYear="{ item }">{{ item.from }} – {{ item.to }}</template>
      <template #no-data>
        <p class="ine-dt__empty">
          Ninguna operación coincide. Probá con otra palabra
          <template v-if="theme">o sacá el filtro «{{ theme }}»</template>.
        </p>
      </template>
    </VDataTable>
  </div>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VDataTable } from 'vuetify/components'
import { INE_COVERAGE, INE_THEMES, type IneTheme } from '~/utils/ineMcp'

const { smAndDown } = useDisplay()
const search = ref<string | null>('')
const theme = ref<IneTheme | null>(null)

const headers = [
  { title: 'Operación', key: 'name', sortable: true },
  { title: 'Tema', key: 'theme', sortable: true },
  { title: 'Período', key: 'toYear', sortable: true },
  { title: 'Tablas', key: 'tables', sortable: true, align: 'end' as const },
]
const perPageOptions = [
  { value: 10, title: '10' },
  { value: 25, title: '25' },
  { value: -1, title: 'Todas' },
]

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Filtered here, not by VDataTable's search: accents and the code count, and the count above reads the same list. */
const rows = computed(() => {
  const q = fold(search.value ?? '').trim()
  return INE_COVERAGE.filter(
    op =>
      (!theme.value || op.theme === theme.value) &&
      (!q || fold(`${op.name} ${op.code} ${op.theme}`).includes(q))
  )
})
const tableCount = computed(() => rows.value.reduce((n, op) => n + op.tables, 0))
</script>

<style scoped>
.ine-dt__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 8px;
}

.ine-dt__search {
  flex: 1 1 260px;
  max-width: 340px;
}

.ine-dt__chips {
  flex: 1 1 auto;
  min-width: 0;
}

/* On a phone the six themes scroll sideways instead of stacking into a wall of chips. */
@media (max-width: 599px) {
  .ine-dt__search {
    max-width: none;
  }
  .ine-dt__chips :deep(.v-slide-group__content) {
    flex-wrap: nowrap;
  }
}

.ine-dt__count {
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
  margin: 8px 0;
  font-variant-numeric: tabular-nums;
}

.ine-dt__table {
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: 12px;
  overflow: hidden;
  font-variant-numeric: tabular-nums;
  background: rgb(var(--v-theme-surface));
}

.ine-dt__table :deep(th) {
  font-size: 0.75rem !important;
  font-weight: 700 !important;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6) !important;
  white-space: nowrap;
}

.ine-dt__table :deep(td) {
  vertical-align: top;
  padding-top: 12px !important;
  padding-bottom: 12px !important;
}

.ine-dt__name {
  font-weight: 600;
}

.ine-dt__code {
  display: inline-block;
  margin-left: 8px;
  font-size: 0.75rem;
  font-weight: 700;
  color: rgb(var(--v-theme-link));
  white-space: nowrap;
}

.ine-dt__muted {
  color: rgba(var(--v-theme-on-surface), 0.76);
}

.ine-dt__empty {
  margin: 0;
  padding: 16px 0;
  color: rgba(var(--v-theme-on-surface), 0.76);
}

/* Mobile rows: Vuetify's card mode, with the label column narrow so the value keeps the width. */
.ine-dt__table :deep(.v-data-table__tr--mobile > td) {
  padding-top: 4px !important;
  padding-bottom: 4px !important;
}

.ine-dt__table :deep(.v-data-table__tr--mobile) {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.ine-dt__table :deep(.v-data-table__tr--mobile > td:first-child) {
  padding-top: 12px !important;
}

.ine-dt__table :deep(.v-data-table__tr--mobile > td:last-child) {
  padding-bottom: 12px !important;
}
/* Mobile card labels at the Label step, so the value leads. */
.ine-dt__table :deep(.v-data-table__tr--mobile .v-data-table__td-title) {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
</style>
