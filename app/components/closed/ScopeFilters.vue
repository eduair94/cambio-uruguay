<!--
  Los filtros que sólo tiene una página de lo que ya no se ofrece: qué pasó, cuándo y cuántos días
  estuvo publicado. Van arriba de los del directorio, dentro de su mismo panel
  (components/directory/FilterPanel.vue). En la columna se aplican solos; en el cajón del teléfono, con
  «Ver N avisos», junto con los demás.
-->
<template>
  <div v-if="closed" class="closed-scope" data-testid="closed-scope">
    <DirectoryManySelect
      :model-value="multiFilterList(closed.draft.value.cierre)"
      :items="options.cierre"
      label="Qué pasó"
      placeholder="Todo"
      data-testid="filtro-cierre"
      @update:model-value="value => set({ cierre: listOf(value, CLOSED_ESTADOS) })"
    />
    <DirectoryManySelect
      :model-value="multiFilterList(closed.draft.value.demora)"
      :items="options.demora"
      label="Días publicado"
      placeholder="Cualquiera"
      data-testid="filtro-demora"
      @update:model-value="value => set({ demora: listOf(value, CLOSED_TOOKS) })"
    />
    <VSelect
      :model-value="closed.draft.value.cerrado || null"
      :items="options.cerrado"
      label="Cuándo dejó de ofrecerse"
      :placeholder="`Últimos ${CLOSED_WINDOW_DAYS} días`"
      persistent-placeholder
      clearable
      density="comfortable"
      variant="outlined"
      hide-details
      data-testid="filtro-cerrado"
      @update:model-value="value => set({ cerrado: (value ?? '') as ClosedAgo })"
    />
  </div>
</template>

<script setup lang="ts">
import { CLOSED_ESTADOS, CLOSED_WINDOW_DAYS } from '~/utils/closedListings'
import { CLOSED_TOOKS, closedChoices, type ClosedAgo, type ClosedScope } from '~/utils/closedScope'
import { multiFilterList, multiFilterOf } from '~/utils/multiFilter'

const props = defineProps<{
  /** Cada cambio busca en el acto; sin esto queda elegido hasta que se confirme el panel. */
  live: boolean
}>()
const closed = useClosed()
const options = computed(() => {
  const choices = (key: 'cierre' | 'cerrado' | 'demora') =>
    closed ? closedChoices(key, closed.facets.value, closed.draft.value, closed.rubro) : []
  return { cierre: choices('cierre'), demora: choices('demora'), cerrado: choices('cerrado') }
})
/** `clearable` deja el campo en null. */
const listOf = (value: unknown, allowed: readonly string[]) => multiFilterOf(value ?? [], allowed)
function set(change: Partial<ClosedScope>) {
  if (!closed) return
  if (props.live) closed.apply(change)
  else closed.draft.value = { ...closed.draft.value, ...change }
}
</script>

<style scoped>
.closed-scope {
  display: grid;
  gap: var(--cu-space-3);
  /* Arriba, el lugar del rótulo del primer campo: sube sobre su borde y la columna lo recortaba. */
  padding-block: var(--cu-space-1) var(--cu-space-3);
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
