<template>
  <!--
    The site's ONE loading state. Before it, 30-odd places wrote "Cargando…" as plain text, each in
    its own way (a <p>, a VAlert, a bare span, an h6). Rules it enforces:
    - always a Vuetify indicator (spinner or skeleton), never words alone;
    - role="status" so a screen reader hears the label once;
    - the box keeps its size while it fades in, so nothing jumps when data arrives;
    - it fades in after a short CSS delay (no JS: it also works as a <ClientOnly> fallback in the
      server HTML), so a fast answer never flashes a spinner.
    tests/unit/loadingStateOnly.test.ts fails a plain-text "Cargando…" anywhere else.
  -->
  <div
    :class="['loading-state', `loading-state--${variant}`, { 'loading-state--on-dark': onDark }]"
    role="status"
    aria-live="polite"
    :style="minHeight ? { minHeight } : undefined"
  >
    <template v-if="variant === 'skeleton'">
      <VSkeletonLoader :type="type" class="loading-state__skeleton" :loading-text="label" />
    </template>
    <template v-else>
      <VProgressCircular
        indeterminate
        :color="onDark ? 'white' : 'primary'"
        :size="variant === 'block' ? 32 : 18"
        :width="variant === 'block' ? 3 : 2"
        aria-hidden="true"
      />
      <span class="loading-state__label">{{ label }}</span>
    </template>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** What is loading, in words: read by screen readers and shown next to the spinner. */
    label: string
    /**
     * inline: small spinner + label on one line (dialogs, cards, status lines).
     * block: centred spinner over a reserved area (a page section waiting for data).
     * skeleton: Vuetify skeleton of the content's shape (lists, cards); the label is only read.
     */
    variant?: 'inline' | 'block' | 'skeleton'
    /** VSkeletonLoader `type` for the skeleton variant. */
    type?: string
    /** Reserved height, so the page does not jump when the data replaces the loader. */
    minHeight?: string
    /** Over a photo, a video or a dark gradient: white spinner and text. */
    onDark?: boolean
  }>(),
  { variant: 'inline', type: 'list-item-two-line@3', minHeight: undefined, onDark: false }
)
</script>

<style scoped>
.loading-state {
  animation: loading-state-in 0.2s ease-out 0.15s both;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.loading-state--on-dark {
  color: rgba(255, 255, 255, 0.92);
}
.loading-state--inline {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
}
.loading-state--block {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 160px;
  padding: 24px 16px;
  text-align: center;
}
.loading-state__label {
  font-size: 0.875rem;
  line-height: 1.4;
}
.loading-state__skeleton {
  background: transparent;
}
@keyframes loading-state-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .loading-state {
    animation: none;
  }
}
</style>
