<!--
  The card of one record the reader owns (an alert, an API key): icon, name, status line, a control at
  the end (its switch), the facts and a foot of actions.

  The foot (`#foot`) takes `VBtn variant="text"` with icon and word. On a phone they are equal cells
  divided by a hairline, so none ends up alone in a row; on a wide card they line up on the left.
  Deleting is always the last one and `color="danger-ink"`: wide, it sits apart at the far end.
-->
<template>
  <VCard tag="article" variant="outlined" class="record-card">
    <header class="record-card__top" :class="{ 'record-card__top--plain': !icon }">
      <VIcon v-if="icon" :icon="icon" class="record-card__icon" aria-hidden="true" />
      <component :is="titleTag" class="record-card__title">{{ title }}</component>
      <div v-if="$slots.control" class="record-card__control"><slot name="control" /></div>
      <p v-if="$slots.status" class="record-card__status"><slot name="status" /></p>
    </header>
    <div class="record-card__body"><slot /></div>
    <footer v-if="$slots.foot" class="record-card__foot"><slot name="foot" /></footer>
  </VCard>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ title: string; icon?: string; titleTag?: 'h3' | 'h4' }>(), {
  icon: '',
  titleTag: 'h3',
})
</script>
