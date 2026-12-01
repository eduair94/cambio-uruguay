<template>
  <span class="star-glyphs" aria-hidden="true">
    <VIcon
      v-for="(icon, i) in icons"
      :key="i"
      :icon="icon"
      :color="icon === 'mdi-star-outline' ? color : activeColor"
      :size="size"
    />
  </span>
</template>

<script setup lang="ts">
// Read-only stars: five glyphs, nothing to press.
//
// Every rating on the site is a figure to read (Google reviews of a casa de cambio, a lender, a
// courier, a chair), and each one already sits inside a `role="img"` wrapper whose `aria-label`
// says the number. Vuetify's `<VRating readonly>` still renders one button per star with
// `tabindex="-1"` inside that image: axe `nested-interactive`, 39 nodes on /casas-de-cambio and
// /prestamos-uruguay (2026-11-30), and a screen reader can still land on them. This draws the
// same glyphs (Vuetify's own full / half / empty mdi icons, rounded to the nearest half) and
// hides them, so the wrapper's label is the only thing announced.
const props = withDefaults(
  defineProps<{
    value: number
    size?: string | number
    activeColor?: string
    color?: string
  }>(),
  { size: 16, activeColor: undefined, color: undefined }
)

const icons = computed(() => {
  const halves = Math.round(Math.max(0, Math.min(5, props.value || 0)) * 2)
  return Array.from({ length: 5 }, (_, i) => {
    const filled = halves - i * 2
    return filled >= 2 ? 'mdi-star' : filled === 1 ? 'mdi-star-half-full' : 'mdi-star-outline'
  })
})
</script>

<style scoped>
/* In Vuetify's component layer, so a `d-none` / `d-sm-inline-flex` passed by the parent (the chair
   directory hides the five stars on a phone) still wins over this `display`. */
@layer vuetify-components {
  .star-glyphs {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
  }
}
</style>
