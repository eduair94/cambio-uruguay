<!--
  The one thing the reader must not miss, in a tinted card: what people get wrong, the order that
  saves money, the figure they came for. Under the head or in its section, one or two per page.

    <KeyNote icon="mdi-cash-off" label="El orden que te ahorra la plata">
      Pedí primero la consulta con el médico general…
    </KeyNote>

  `label` is a short tag over the text; `title` is the point itself, said as a sentence. More than
  one paragraph, or a list, goes in the `block` slot. `tone="warning"` when ignoring it costs money
  or is illegal. A passing remark is a `VAlert`, and an invitation to another page is `.cu-callout`.
-->
<template>
  <VCard variant="flat" class="key-note pa-5 pa-md-6" :class="`key-note--${tone}`">
    <div class="d-flex align-start">
      <VIcon :icon="icon" :color="tone" class="mr-3 mt-1" aria-hidden="true" />
      <div class="key-note__body">
        <p v-if="label" class="key-note__label cu-eyebrow mb-0">{{ label }}</p>
        <p v-if="title" class="key-note__title mb-0">{{ title }}</p>
        <slot name="block">
          <p><slot /></p>
        </slot>
      </div>
    </div>
  </VCard>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Why it matters, in a few words. */
    label?: string
    /** The point as a sentence, in bold. */
    title?: string
    icon?: string
    tone?: 'primary' | 'warning' | 'info' | 'success' | 'error'
  }>(),
  { label: '', title: '', icon: 'mdi-lightbulb-on-outline', tone: 'primary' }
)
</script>

<style scoped>
.key-note {
  --key-note-tone: var(--v-theme-primary);
  --key-note-ink: var(--cu-primary-ink);
  border-radius: var(--cu-radius-lg);
  background: rgba(var(--key-note-tone), 0.07);
  border: 1px solid rgba(var(--key-note-tone), 0.3);
}
.key-note--warning {
  --key-note-tone: var(--v-theme-warning);
  --key-note-ink: var(--cu-warning-ink);
}
.key-note--info {
  --key-note-tone: var(--v-theme-info);
  --key-note-ink: var(--cu-info-ink);
}
.key-note--success {
  --key-note-tone: var(--v-theme-success);
  --key-note-ink: var(--cu-success-ink);
}
.key-note--error {
  --key-note-tone: var(--v-theme-error);
  --key-note-ink: var(--cu-error-ink);
}
.key-note__label {
  color: var(--key-note-ink);
}
.key-note__body {
  display: grid;
  gap: 8px;
  min-width: 0;
  max-width: var(--cu-measure);
  line-height: 1.7;
}
.key-note__title {
  font-weight: 700;
  line-height: 1.4;
}
/* The gap spaces the block; a margin of the text's own would add to it. */
.key-note__body > :slotted(*) {
  margin-block: 0;
}
</style>
