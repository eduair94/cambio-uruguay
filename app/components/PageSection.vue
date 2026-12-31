<!--
  One section of an editorial page: its h2, an optional line under it and the blocks.

    <PageSection id="costo" title="Cuánto sale" intro="Los importes de la ficha oficial.">
      <FactTable … />
      <p>…</p>
    </PageSection>

  The space between the blocks is the section's (16px): they take no `mt-*` or `mb-*`.
  `free` hands the body over to a component with its own layout: no gap, no margins touched, no
  line height or indent on its text. The heading, the intro and the space around the section stay.

    <PageSection id="calcular" title="Cuánto te toca" free><SeveranceCalculator /></PageSection>

  `id` is the anchor other pages and the search box link to: short, in Spanish, never changed.
-->
<template>
  <section :id="id" class="cu-gap-below">
    <h2 class="cu-section-title" :class="intro || $slots.intro ? 'mb-2' : 'mb-4'">
      <slot name="title">{{ glueFigures(title) }}</slot>
    </h2>
    <p v-if="intro || $slots.intro" class="text-medium-emphasis mb-4">
      <slot name="intro">{{ glueFigures(intro) }}</slot>
    </p>
    <div :class="free ? 'page-free' : 'page-section__body'"><slot /></div>
    <p v-if="note || $slots.note" class="text-body-2 text-medium-emphasis mt-4">
      <slot name="note">{{ glueFigures(note) }}</slot>
    </p>
  </section>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'

withDefaults(
  defineProps<{
    id?: string
    title?: string
    /** What the section answers, in one sentence. The `intro` slot when it carries links. */
    intro?: string
    /** The small print under the blocks. The `note` slot when it carries links. */
    note?: string
    /** The body is a component that lays itself out. */
    free?: boolean
  }>(),
  { id: undefined, title: '', intro: '', note: '', free: false }
)
</script>

<style scoped>
/* 16px between blocks, 24 over a subtitle and 8 under it. The section owns the space, whatever the
   block brings, so two pages cannot disagree. */
.page-section__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-4);
}
.page-section__body > :slotted(*) {
  margin-block: 0;
}
/* A button is as wide as its label, not as the grid. */
.page-section__body > :slotted(.v-btn) {
  justify-self: start;
}
.page-section__body > :slotted(h3),
.page-section__body > :slotted(h4) {
  margin-bottom: calc(-1 * var(--cu-space-2));
}
.page-section__body > :slotted(h3:not(:first-child)),
.page-section__body > :slotted(h4:not(:first-child)) {
  margin-top: var(--cu-space-2);
}
</style>
