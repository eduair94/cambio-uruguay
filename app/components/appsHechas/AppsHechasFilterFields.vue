<!-- Los filtros de una de las dos listas, para la fila del escritorio y el cajón del celular. -->
<template>
  <DirectoryManySelect
    v-for="filter in fields"
    :key="filter.key"
    :model-value="multiFilterList(filters[filter.key])"
    :label="filter.label"
    :items="filter.items"
    :data-testid="`ah-filtro-${filter.key}`"
    @update:model-value="
      (values: string[] | null) => emit('update', { [filter.key]: (values ?? []).join(',') })
    "
  />
</template>

<script setup lang="ts">
import {
  APPS_HECHAS_FILTERS,
  type AppsHechasFilters,
  type AppsHechasResponse,
  type AppsHechasScope,
  appsHechasFilterItems,
} from '~/utils/appsHechasDirectory'
import { multiFilterList } from '~/utils/multiFilter'

const props = defineProps<{
  scope: AppsHechasScope
  filters: AppsHechasFilters
  facets: AppsHechasResponse['facets']
}>()
const emit = defineEmits<{ update: [patch: Partial<AppsHechasFilters>] }>()

const fields = computed(() =>
  APPS_HECHAS_FILTERS[props.scope].map(({ key, label, options }) => ({
    key,
    label,
    items: appsHechasFilterItems(options, props.facets[key], props.filters[key]),
  }))
)
</script>
