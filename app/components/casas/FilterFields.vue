<template>
  <!-- Los dos filtros de la comparativa. Se dibujan en dos lugares (la fila del escritorio y el
       cajón del celular) y se escriben una sola vez. Filtran en el acto: la lista entera ya está
       en el navegador, así que el botón del cajón sólo lo cierra. -->
  <VSelect
    :model-value="dept"
    :items="deptOptions"
    :label="c.deptFilterLabel"
    hide-details
    clearable
    data-testid="casas-dept"
    @update:model-value="value => emit('update:dept', value || null)"
  />
  <!-- `mandatory` is load-bearing: without it, re-clicking the active button emits undefined and
       every row filters out, leaving a blank list with no explanation. -->
  <VBtnToggle
    v-if="!locked"
    :model-value="category"
    mandatory
    color="primary"
    class="casas-cat-toggle cu-btn-grid"
    :aria-label="c.typeNavTitle"
    @update:model-value="value => emit('update:category', value ?? 'all')"
  >
    <VBtn value="all">{{ c.categoryAll }}</VBtn>
    <VBtn value="casa">{{ c.categoryCasa }}</VBtn>
    <VBtn value="banco" data-testid="casas-cat-banco">{{ c.categoryBanco }}</VBtn>
    <VBtn value="fintech">{{ c.categoryFintech }}</VBtn>
  </VBtnToggle>
</template>

<script setup lang="ts">
import type { CasaCategory, CasasContent } from '~/utils/casasDirectory'

defineProps<{
  /** Los textos de la página, ya en el idioma de la ruta. */
  c: CasasContent
  category: 'all' | CasaCategory
  dept: string | null
  deptOptions: string[]
  /** En /casas-de-cambio/bancos y las otras dos, el tipo ya lo fija la ruta. */
  locked: boolean
}>()
const emit = defineEmits<{
  'update:category': [value: 'all' | CasaCategory]
  'update:dept': [value: string | null]
}>()
</script>

<style scoped>
/* 7rem keeps two options per row at 390px rather than stacking a secondary filter four rows deep;
   the rest of the look is `cu-btn-grid` (legacy-vuetify.css). */
.casas-cat-toggle {
  --cu-btn-grid-min: 7rem;
}
</style>
