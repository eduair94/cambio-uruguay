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

    <DataTableTools :tools="false" :headers="headers" :items="rows" class="ine-alt__table">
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
    </DataTableTools>
  </div>
</template>

<script setup lang="ts">
import { INE_ALTERNATIVES, INE_ALTERNATIVE_TYPES, type IneAlternativeType } from '~/utils/ineMcp'

const type = ref<IneAlternativeType | null>(null)

const headers = [
  { title: 'Proyecto', key: 'name', sortable: false, minWidth: 220 },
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
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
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

.ine-alt__table :deep(.v-data-table__tr--mobile .ine-alt__prose) {
  min-width: 0;
}
</style>
