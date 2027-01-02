<template>
  <!-- Los filtros del directorio: la grilla del escritorio y el cajón del celular, escritos una
       vez. Filtran en el acto y sólo avisan qué cambió; el estado es de la página. -->
  <VTextField
    :model-value="state.q"
    label="Buscar"
    placeholder="Nombre, barrio o mueble"
    prepend-inner-icon="mdi-magnify"
    clearable
    hide-details
    @update:model-value="value => emit('update', { q: value ?? '' })"
  />
  <VSelect
    :model-value="state.zona ?? 'todas'"
    :items="zonaItems"
    label="Zona"
    hide-details
    @update:model-value="
      (value: string) =>
        emit('update', { zona: value === 'todas' ? null : (value as ArmadorZone), barrio: null })
    "
  />
  <VAutocomplete
    :model-value="state.barrio"
    :items="barrioItems"
    label="Barrio o localidad"
    clearable
    hide-details
    @update:model-value="
      (value: string | null) =>
        emit('update', { barrio: value || null, ...(value ? { zona: armadorZoneOf(value) } : {}) })
    "
  />
  <VSelect
    :model-value="state.mueble ?? 'todos'"
    :items="muebleItems"
    label="Mueble"
    hide-details
    @update:model-value="
      (value: string) =>
        emit('update', { mueble: value === 'todos' ? null : (value as ArmadorItem) })
    "
  />
  <VSelect
    :model-value="state.fuente ?? 'todas'"
    :items="fuenteItems"
    label="Fuente"
    hide-details
    @update:model-value="
      (value: string) =>
        emit('update', { fuente: value === 'todas' ? null : (value as ArmadorSource) })
    "
  />
  <VCheckbox
    :model-value="state.precio"
    label="Sólo con precio"
    density="comfortable"
    hide-details
    @update:model-value="value => emit('update', { precio: !!value })"
  />
</template>

<script setup lang="ts">
// VAutocomplete no está en el registro global de plugins/vuetify.ts (pesa): se importa donde se usa.
import { VAutocomplete } from '~/pickers/VAutocomplete'
import {
  ARMADOR_ITEMS,
  ARMADOR_SOURCES,
  ARMADOR_ZONES,
  armadorBarrioOptions,
  armadorZoneOf,
  type ArmadoresState,
  type ArmadorItem,
  type ArmadorSource,
  type ArmadorZone,
} from '~/utils/armadores'

const props = defineProps<{
  state: ArmadoresState
  zoneCounts: Record<ArmadorZone, number>
}>()
const emit = defineEmits<{ update: [patch: Partial<ArmadoresState>] }>()

const zonaItems = computed(() => [
  { title: 'Toda la ciudad', value: 'todas' },
  ...ARMADOR_ZONES.map(zone => ({
    title: `${zone.label} (${props.zoneCounts[zone.id]})`,
    value: zone.id as string,
  })),
])
const barrioItems = armadorBarrioOptions().flatMap(group => group.barrios)
const muebleItems = [
  { title: 'Todos los muebles', value: 'todos' },
  ...ARMADOR_ITEMS.map(item => ({ title: item.label, value: item.id as string })),
]
const fuenteItems = [
  { title: 'Todas las fuentes', value: 'todas' },
  ...ARMADOR_SOURCES.map(source => ({ title: source.label, value: source.id as string })),
]
</script>
