<!--
  The head of every page of the rental family: the breadcrumb, an optional eyebrow, the H1 and the
  lead. Site audit 2026-12-04: five crumb roots, four pages with none, and H1s from text-h5 to
  text-h3 in three weights across twelve sibling pages.

  Two roots on purpose. The breadcrumb stays a direct child of the page's <VContainer>, so the
  layout's top and gap rules (layouts/default.vue, «The Layout Owns The Top Rule») keep applying;
  the header that follows is a `cu-keep-together` column (critical.css), so a unit Auto Ads inserts
  inside it goes to its end instead of between the title and its lead.
-->
<template>
  <VBreadcrumbs
    :items="items"
    density="compact"
    class="rental-family-crumbs px-0"
    data-testid="rental-family-crumbs"
  />
  <header class="rental-family-header cu-keep-together">
    <p v-if="eyebrow" class="rental-family-header__eyebrow">{{ eyebrow }}</p>
    <h1 class="rental-family-header__title">
      <slot name="title">{{ title }}</slot>
    </h1>
    <div v-if="$slots.default" class="rental-family-header__lead">
      <slot />
    </div>
  </header>
</template>

<script setup lang="ts">
import type { RentalCrumb } from '~/utils/rentalFamily'

const props = withDefaults(
  defineProps<{
    /** The H1 (or use the `title` slot). */
    title?: string
    /** Crumbs after «Inicio / Alquileres en Uruguay»; the last one is this page. */
    trail: readonly RentalCrumb[]
    eyebrow?: string
  }>(),
  { title: '', eyebrow: '' }
)

const items = useRentalFamilyCrumbs(() => props.trail)
</script>

<style scoped>
/* Where the crumbs open the page container, the layout sets these same values (with !important);
   inside a column they would keep Vuetify's padding and the browser's list margin. */
.rental-family-crumbs {
  margin: 0;
  padding-block: 0 8px;
}
.rental-family-header {
  gap: 12px;
  margin-bottom: 24px;
}
.rental-family-header > * {
  margin: 0;
}
/* Eyebrow, Display and Lead roles (DESIGN.md, Hierarchy). */
.rental-family-header__eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  /* Small bold blue text takes the link token, not Action Blue (DESIGN.md, Ink Blue). */
  color: rgb(var(--v-theme-link));
}
.rental-family-header__title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.rental-family-header__lead {
  display: grid;
  gap: 8px;
  max-width: 72ch;
  font-size: 1.075rem;
  line-height: 1.65;
  color: rgba(var(--v-theme-on-surface), var(--v-high-emphasis-opacity));
}
.rental-family-header__lead :deep(p) {
  margin: 0;
}
</style>
