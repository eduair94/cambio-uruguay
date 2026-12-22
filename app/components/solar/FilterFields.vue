<template>
  <!-- Los filtros del directorio, escritos una vez: la grilla del escritorio y el cajón del celular.
       Filtran en el acto y sólo avisan qué cambió; el estado es de la página. Cada lista acepta
       varias opciones («Canelones o Montevideo») y entre un filtro y otro se cumplen todos. -->
  <VTextField
    :model-value="state.q"
    label="Buscar"
    placeholder="Empresa, marca o lugar"
    prepend-inner-icon="mdi-magnify"
    density="comfortable"
    variant="outlined"
    clearable
    hide-details
    data-testid="solar-q"
    @update:model-value="value => emit('update', { q: value ?? '' })"
  />
  <DirectoryManySelect
    v-for="field in FIELDS"
    :key="field.name"
    :model-value="multiFilterList(state[field.name])"
    :items="facets[field.name]"
    :label="field.label"
    :placeholder="field.placeholder"
    :search="field.name === 'departamento'"
    :data-testid="`solar-${field.name}`"
    @update:model-value="(value: string[]) => emit('update', { [field.name]: value.join(',') })"
  >
    <template v-if="field.help" #append-inner>
      <DirectoryFieldHelp :label="field.label" :text="field.help" />
    </template>
  </DirectoryManySelect>
  <VCheckbox
    :model-value="state.precios"
    label="Publica precios"
    density="comfortable"
    hide-details
    data-testid="solar-precios"
    @update:model-value="value => emit('update', { precios: !!value })"
  />
  <VCheckbox
    :model-value="state.financiacion"
    label="Anuncia financiación"
    density="comfortable"
    hide-details
    data-testid="solar-financiacion"
    @update:model-value="value => emit('update', { financiacion: !!value })"
  />
</template>

<script setup lang="ts">
import { multiFilterList } from '~/utils/multiFilter'
import { type SolarState, solarFacetCounts } from '~/utils/solarDirectory'

defineProps<{ state: SolarState }>()
const emit = defineEmits<{ update: [patch: Partial<SolarState>] }>()

const facets = solarFacetCounts()
const FIELDS = [
  {
    name: 'departamento',
    label: 'Departamento',
    placeholder: 'Todo el país',
    help: 'Salen las que tienen la base ahí, dicen trabajar ahí o en todo el país, o muestran obras hechas ahí.',
  },
  {
    name: 'hace',
    label: 'Qué hace',
    placeholder: 'Todo',
    help: 'Lo que la empresa menciona en su sitio. Si no lo menciona, puede hacerlo igual: preguntale.',
  },
  { name: 'para', label: 'Para quién', placeholder: 'Todos', help: null },
  { name: 'tipo', label: 'Tipo de empresa', placeholder: 'Todas', help: null },
] as const
</script>
