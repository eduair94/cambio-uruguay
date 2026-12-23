<!--
  A row of something the reader did before and can go back to (a recent search, a conversation): the
  whole text opens it, and its own controls close the line. The text is never cut: two of them cut at
  the same word read the same. `current` marks the one on screen.
-->
<template>
  <li class="history-row" :class="{ 'history-row--current': current }">
    <VBtn
      variant="text"
      class="history-row__open"
      :aria-label="openLabel"
      :aria-current="current ? 'true' : undefined"
      :disabled="disabled"
      :data-testid="testid"
      @click="emit('open')"
    >
      <span class="history-row__text">
        <span class="history-row__label">{{ label }}</span>
        <span class="history-row__meta"><slot name="meta" /></span>
      </span>
    </VBtn>
    <slot name="actions" />
    <RemoveBtn
      class="history-row__remove"
      :label="removeLabel"
      :disabled="disabled"
      :data-testid="`${testid}-remove`"
      @click="emit('remove')"
    />
  </li>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    /** What the row does, for a screen reader: «Volver a la búsqueda …». */
    openLabel: string
    removeLabel: string
    testid: string
    current?: boolean
    disabled?: boolean
  }>(),
  { current: false, disabled: false }
)
const emit = defineEmits<{ open: []; remove: [] }>()
</script>

<style scoped>
.history-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.history-row:last-child {
  border-bottom: 0;
}
/* The text starts on the vertical of the popup's title, and the box pokes out 8px of it: with
   `cu-btn-flush` (16px) the box touched the edge of the popup. */
.history-row__open {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  height: auto;
  min-height: 56px;
  margin-inline-start: -8px;
  padding: 8px;
  text-align: start;
  text-transform: none;
  letter-spacing: normal;
}
.history-row__open :deep(.v-btn__content) {
  flex: 1 1 auto;
  justify-content: flex-start;
  min-width: 0;
  white-space: normal;
}
.history-row__text {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.history-row__label {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.history-row--current .history-row__label {
  color: var(--cu-primary-ink);
}
.history-row__meta {
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-variant-numeric: tabular-nums;
}
/* 44px of touch; the trash can sits under the popup's cross. */
.history-row__remove {
  margin-inline-end: -10px;
}
</style>
