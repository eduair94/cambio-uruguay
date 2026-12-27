<!-- A filter most people want, one tap away: on, it is filled and carries a check. -->
<template>
  <VChip
    tag="button"
    type="button"
    :color="active ? 'primary' : undefined"
    :variant="active ? 'flat' : 'tonal'"
    :prepend-icon="active ? 'mdi-check' : icon"
    :aria-pressed="active"
  >
    <slot />
  </VChip>
</template>

<script setup lang="ts">
defineProps<{ active: boolean; icon: string }>()
</script>
