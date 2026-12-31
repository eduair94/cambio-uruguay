<!--
  Los filtros de un directorio de negocios, todos de varias opciones, para la fila del escritorio y el cajón
  del celular. `hint` dice abajo del campo qué cuenta ese filtro.
-->
<template>
  <DirectoryManySelect
    v-for="field in shown"
    :key="field.key"
    v-bind="field.hint ? { hint: field.hint, 'persistent-hint': true, 'hide-details': false } : {}"
    :model-value="multiFilterList(filters[field.key])"
    :label="field.label"
    :items="field.items"
    :search="field.items.length > 8"
    :placeholder="
      field.example && field.items.length > 8 && !filters[field.key]
        ? `Por ejemplo, ${field.example}`
        : undefined
    "
    :data-testid="`${testid}-${field.key}`"
    @update:model-value="
      (values: string[] | null) => emit('update', { [field.key]: (values ?? []).join(',') })
    "
  />
</template>

<script setup lang="ts">
import type { DirectoryFilterField, ListOption } from '~/utils/listSearch'
import { multiFilterList } from '~/utils/multiFilter'

const props = defineProps<{
  fields: readonly DirectoryFilterField[]
  filters: Readonly<Record<string, string>>
  facets: Readonly<Record<string, readonly ListOption[]>>
  /** Prefijo del `data-testid` de cada campo. */
  testid: string
}>()
const emit = defineEmits<{ update: [patch: Record<string, string>] }>()

const shown = computed(() =>
  props.fields.map(field => ({
    ...field,
    items: (props.facets[field.key] ?? []).map(({ value, label, count }) => ({
      value,
      label,
      title: `${label} (${count})`,
    })),
  }))
)
</script>
