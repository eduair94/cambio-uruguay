<template>
  <VList
    class="cu-filter-options"
    density="comfortable"
    select-strategy="independent"
    :selected="selected"
    :aria-label="label"
    @update:selected="emit('update:selected', $event as string[])"
  >
    <VListItem v-for="option in options" :key="option.value" :value="option.value" rounded>
      <template #prepend="{ isSelected }">
        <VCheckboxBtn :model-value="isSelected" color="primary" tabindex="-1" aria-hidden="true" />
      </template>
      <VListItemTitle class="cu-filter-options__text">{{ option.value }}</VListItemTitle>
      <template #append>
        <span class="cu-filter-options__count">{{ option.count }}</span>
      </template>
    </VListItem>
  </VList>
</template>

<script setup lang="ts">
// Las opciones de un filtro de `DataTableTools`: las mismas en el menú de escritorio y en la hoja
// del teléfono, cada una con cuántas filas tiene.
defineProps<{
  label: string
  options: readonly { value: string; count: number }[]
  selected: readonly string[]
}>()
const emit = defineEmits<{ 'update:selected': [value: string[]] }>()
</script>

<style scoped>
.cu-filter-options {
  padding: 8px calc(var(--cu-dialog-gutter, 16px) - 8px);
  background: transparent;
}

/* El casillero (40 px con su dibujo de 24) queda en la misma vertical que el título: 8 + 8. */
.cu-filter-options :deep(.v-list-item) {
  padding-inline: 0 8px;
}

.cu-filter-options :deep(.v-list-item__spacer) {
  width: 4px;
}

.cu-filter-options__text {
  font-size: 0.875rem;
  white-space: normal;
}

.cu-filter-options__count {
  padding-inline-start: 16px;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
