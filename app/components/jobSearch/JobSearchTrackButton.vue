<!-- «Ya me anoté»: adds what the reader applied to to «Tu búsqueda» (this browser only). -->
<template>
  <VBtn
    :variant="tracked ? 'tonal' : 'text'"
    :color="tracked ? 'success' : 'link'"
    :prepend-icon="tracked ? 'mdi-check' : 'mdi-plus'"
    :disabled="!ready"
    :aria-pressed="tracked"
    :aria-label="`${tracked ? doneLabel : label}: ${name}`"
    @click="tracked ? remove(id) : add({ id, name, href })"
  >
    {{ tracked ? doneLabel : label }}
  </VBtn>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{ id: string; name: string; href: string; label?: string; doneLabel?: string }>(),
  { label: 'Ya lo mandé', doneLabel: 'Mandado' }
)
const { ready, has, add, remove } = useJobTracker()
const tracked = computed(() => has(props.id))
</script>
