<!-- Los filtros del directorio, para la fila del escritorio y el cajón del celular. -->
<template>
  <DirectoryManySelect
    v-for="field in fields"
    :key="field.key"
    :model-value="multiFilterList(filters[field.key])"
    :label="field.label"
    :items="field.items"
    :search="field.items.length > 8"
    :data-testid="`residenciales-${field.key}`"
    @update:model-value="
      (values: string[] | null) => emit('update', { [field.key]: (values ?? []).join(',') })
    "
  />
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import {
  RESIDENCIALES_FILTERS,
  type ResidencialesFacets,
  type ResidencialesFilterKey,
} from '~/utils/residenciales'

const props = defineProps<{
  keys: readonly ResidencialesFilterKey[]
  filters: Record<ResidencialesFilterKey, string>
  facets: ResidencialesFacets
}>()
const emit = defineEmits<{ update: [patch: Partial<Record<ResidencialesFilterKey, string>>] }>()

const fields = computed(() =>
  RESIDENCIALES_FILTERS.filter(({ key }) => props.keys.includes(key)).map(({ key, label }) => ({
    key,
    label,
    items: props.facets[key].map(({ value, label: name, count }) => ({
      value,
      label: name,
      title: `${name} (${count})`,
    })),
  }))
)
</script>
