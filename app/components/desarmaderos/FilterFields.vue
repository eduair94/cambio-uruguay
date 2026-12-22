<template>
  <!-- Los filtros del directorio, escritos una vez: la grilla del escritorio y el cajón del celular.
       Filtran en el acto y sólo avisan qué cambió; el estado es de la página. -->
  <VTextField
    :model-value="state.q"
    label="Buscar"
    placeholder="Nombre, barrio o localidad"
    prepend-inner-icon="mdi-magnify"
    density="comfortable"
    variant="outlined"
    clearable
    hide-details
    data-testid="desarmaderos-q"
    @update:model-value="value => emit('update', { q: value ?? '' })"
  />
  <DirectoryManySelect
    :model-value="multiFilterList(state.departamento)"
    :items="facets.departamento"
    label="Departamento"
    placeholder="Todo el país"
    search
    data-testid="desarmaderos-departamento"
    @update:model-value="(value: string[]) => emit('update', { departamento: value.join(',') })"
  />
  <DirectoryManySelect
    :model-value="multiFilterList(state.tipo)"
    :items="facets.tipo"
    label="Tipo"
    placeholder="Todos"
    data-testid="desarmaderos-tipo"
    @update:model-value="(value: string[]) => emit('update', { tipo: value.join(',') })"
  >
    <template #append-inner>
      <DirectoryFieldHelp
        label="Tipo"
        text="Sale del nombre del negocio. «Autopartes» también puede vender piezas nuevas: preguntá antes de ir."
      />
    </template>
  </DirectoryManySelect>
</template>

<script setup lang="ts">
import {
  type DesarmaderoEntry,
  type DesarmaderosState,
  desarmaderosFacets,
} from '~/utils/desarmaderos'
import { multiFilterList } from '~/utils/multiFilter'

const props = defineProps<{ state: DesarmaderosState; entries: readonly DesarmaderoEntry[] }>()
const emit = defineEmits<{ update: [patch: Partial<DesarmaderosState>] }>()
const facets = computed(() => desarmaderosFacets(props.entries))
</script>
