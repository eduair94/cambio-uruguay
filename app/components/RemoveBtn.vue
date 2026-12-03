<!--
  The trash can of a row or of a card's corner: 44px of touch and the red of deleting (DESIGN.md,
  «Deleting»). `label` says what it deletes. A card with a foot deletes from the foot, with the word.
-->
<template>
  <VBtn
    icon="mdi-trash-can-outline"
    variant="text"
    color="danger-ink"
    class="cu-remove"
    :aria-label="label"
    :title="label"
  />
</template>

<script setup lang="ts">
defineProps<{ label: string }>()
</script>
