<template>
  <!--
    Un rango de un filtro (año, precio, cilindrada): un título y los dos extremos debajo. Antes
    eran dos campos sueltos de media columna rotulados «Año mín.» y «Año máx.», y a 100 px el
    rótulo se cortaba en «Año m…»: los dos campos decían lo mismo. El título lo dice una vez y
    cada campo sólo su extremo; el grupo es un `fieldset`, así un lector de pantalla anuncia
    «Año, Desde».
  -->
  <fieldset class="dir-range" :data-testid="testid">
    <legend class="dir-range__legend">{{ label }}</legend>
    <div class="dir-range__fields">
      <VTextField
        :model-value="min"
        :label="fromLabel"
        :placeholder="fromExample"
        :persistent-placeholder="!!fromExample"
        :inputmode="inputmode"
        density="comfortable"
        variant="outlined"
        hide-details
        :data-testid="testid ? `${testid}-min` : undefined"
        @update:model-value="value => emit('update:min', value ?? '')"
      />
      <VTextField
        :model-value="max"
        :label="toLabel"
        :placeholder="toExample"
        :persistent-placeholder="!!toExample"
        :inputmode="inputmode"
        density="comfortable"
        variant="outlined"
        hide-details
        :data-testid="testid ? `${testid}-max` : undefined"
        @update:model-value="value => emit('update:max', value ?? '')"
      />
    </div>
  </fieldset>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Qué se acota, con su unidad si hace falta: «Año», «Precio en US$», «Cilindrada (cc)». */
    label: string
    min: string
    max: string
    fromLabel?: string
    toLabel?: string
    /** Un valor de ejemplo para cada extremo, a la vista con el campo vacío: «Ej.: 2015». */
    fromExample?: string
    toExample?: string
    inputmode?: 'numeric' | 'decimal'
    testid?: string
  }>(),
  {
    fromLabel: 'Desde',
    toLabel: 'Hasta',
    fromExample: undefined,
    toExample: undefined,
    inputmode: 'numeric',
    testid: undefined,
  }
)
const emit = defineEmits<{ 'update:min': [value: string]; 'update:max': [value: string] }>()
</script>

<style scoped>
.dir-range {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}
.dir-range__legend {
  /* Rol Label de DESIGN.md: el mismo peso que el título de un grupo plegable de la columna. */
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
  margin-bottom: 6px;
  padding: 0;
}
.dir-range__fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
</style>
