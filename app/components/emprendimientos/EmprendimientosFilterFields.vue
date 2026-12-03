<template>
  <!-- Los filtros del directorio, escritos una vez para la fila del escritorio (filtra en el acto)
       y el cajón del celular (junta los cambios y navega una vez). El rubro va primero. -->
  <VSelect
    :model-value="filters.rubro"
    :items="rubroItems"
    label="Rubro"
    hide-details
    data-testid="emp-filtro-rubro"
    @update:model-value="value => emit('update', { rubro: value ?? null })"
  />
  <VSelect
    :model-value="filters.depto"
    :items="deptoItems"
    label="Departamento"
    hide-details
    @update:model-value="value => emit('update', { depto: value ?? null })"
  />
  <VCheckbox
    :model-value="filters.solo"
    :label="`Sólo Instagram (${facets.soloInstagram})`"
    density="comfortable"
    hide-details
    @update:model-value="value => emit('update', { solo: !!value })"
  />
  <VCheckbox
    :model-value="filters.raros"
    :label="`Poco comunes (${facets.raros})`"
    density="comfortable"
    hide-details
    @update:model-value="value => emit('update', { raros: !!value })"
  />
</template>

<script setup lang="ts">
import {
  EMPRENDIMIENTO_DEPARTAMENTOS,
  emprendimientoRubrosConCuentas,
  type EmprendimientoFacets,
  type EmprendimientosFilters,
} from '~/utils/emprendimientos'

const props = defineProps<{
  filters: EmprendimientosFilters
  facets: EmprendimientoFacets
}>()
const emit = defineEmits<{ update: [patch: Partial<EmprendimientosFilters>] }>()

const rubroItems = computed(() => [
  { title: 'Todos los rubros', value: null },
  ...emprendimientoRubrosConCuentas(props.facets, props.filters.rubro).map(r => ({
    title: `${r.label} (${r.n})`,
    value: r.slug,
  })),
])
const deptoItems = computed(() => [
  { title: 'Todo el país', value: null },
  ...EMPRENDIMIENTO_DEPARTAMENTOS.filter(
    d => (props.facets.departamentos[d.slug] ?? 0) > 0 || d.slug === props.filters.depto
  ).map(d => ({
    title: `${d.label} (${props.facets.departamentos[d.slug] ?? 0})`,
    value: d.slug,
  })),
])
</script>
