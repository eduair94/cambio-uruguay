<template>
  <!--
    The results of a directory while a new search loads (a filter, an order, another page).

    The old results stay where they are, dimmed under a contained Vuetify overlay, until the new
    ones replace them: the page does not jump, and the reader sees that something is happening
    wherever they are in the list. Until 2026-12-07 each directory did it its own way: sales swapped
    the cards for four grey blocks of another shape, rentals left the old cards untouched and
    clickable with a 4 px bar far above, autos faded them to half opacity, and computadoras did
    nothing at all.

    - A bar runs along the top edge of the results, and a pill with the spinner and the label
      follows the reader down the list (sticky at the middle of the screen), because a page of
      results is taller than the screen and the reader who asked for page 2 is at the bottom.
    - The overlay blocks clicks and `inert` blocks the keyboard: a click on a card that is about to
      be replaced opens a listing the reader no longer asked for.
    - Everything fades in after 150 ms, so a fast answer never flashes (the same delay as
      `LoadingState`, which draws the pill).
    - With no results yet there is nothing to dim: the page draws `directory/ListingSkeleton`
      instead.
    - Back from a listing (the browser's back, or a link to the same search), the listing the
      reader opened returns to the same height of the screen (`useListReturnAnchor`): the link
      touched inside the results is remembered on the way out, and used only when the list comes
      back through the history (a later visit through the menu starts at the top). Since 2026-12-07 for every
      directory; rentals keeps its own (it also follows the quick view's arrows) and turns this
      one off with `:return-anchor="false"`.
  -->
  <div
    ref="root"
    class="results-loading"
    :class="{ 'results-loading--busy': busy }"
    :aria-busy="busy"
    @click.capture="rememberOpened"
  >
    <div class="results-loading__content" :inert="busy || undefined">
      <slot />
    </div>
    <VProgressLinear
      v-if="busy"
      indeterminate
      color="primary"
      height="3"
      rounded
      class="results-loading__bar"
      aria-hidden="true"
    />
    <VOverlay
      :model-value="busy"
      contained
      persistent
      no-click-animation
      :close-on-back="false"
      scroll-strategy="none"
      :transition="false"
      :z-index="2"
      class="results-loading__overlay"
      content-class="results-loading__float"
    >
      <LoadingState :label="label" class="results-loading__pill" />
    </VOverlay>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    /** A new search is loading while the previous results are on screen. */
    busy: boolean
    /** What is loading, in the directory's words ("Buscando alquileres…"). */
    label: string
    /** Return to the opened listing on the way back (off where the page has its own). */
    returnAnchor?: boolean
  }>(),
  { returnAnchor: true }
)

const root = ref<HTMLElement | null>(null)
const route = useRoute()
/** The search, without the `#`: the same list is the same URL. */
const search = () => route.fullPath.split('#')[0]!
const anchor = props.returnAnchor
  ? useListReturnAnchor({
      id: `results:${route.path}`,
      path: search,
      find: href => root.value?.querySelector<HTMLElement>(`a[href="${CSS.escape(href)}"]`) ?? null,
      historyOnly: true,
    })
  : null

/** A link inside the results, on its way to a listing (or to the quick view that leads to one). */
function rememberOpened(event: MouseEvent) {
  if (!anchor || !(event.target instanceof Element)) return
  const href = event.target.closest('a[href]')?.getAttribute('href')
  if (href && href.startsWith('/') && !href.startsWith('//')) anchor.remember(href)
}
</script>

<style>
/*
 * Not scoped: the overlay's content is rendered by Vuetify, and these names are this component's
 * own. Outside any layer, so they beat Vuetify's (`.v-overlay__content` is `position: absolute`).
 */
.results-loading {
  position: relative;
  /* The overlay's z-index stays inside the results: it never rises over the app bar or a menu. */
  isolation: isolate;
}
.results-loading__overlay {
  --v-overlay-opacity: 0.64;
  border-radius: 12px;
}
/* The page's own background, not black: the old results fade toward the page in both themes.
   `critical.css` paints every scrim black with `!important` (0,2,0), so this one needs (0,3,0). */
.results-loading .results-loading__overlay > .v-overlay__scrim {
  background-color: rgb(var(--v-theme-background)) !important;
}
.results-loading__overlay,
.results-loading__bar {
  animation: results-loading-in 0.2s ease-out 0.15s both;
}
.results-loading__bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 3;
}
.results-loading__overlay > .results-loading__float {
  position: sticky;
  /* The middle of the screen, under the app bar, while the results are scrolled past. */
  top: calc(50vh - 24px);
  align-self: flex-start;
  margin: 96px auto 24px;
}
.results-loading__pill.loading-state {
  min-height: 48px;
  padding: 8px 20px 8px 14px;
  /* Action Blue at a third: on the light veil a grey hairline let the pill sink into the cards. */
  border: 1px solid rgba(var(--v-theme-primary), 0.36);
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-weight: 600;
  /* Quiet Lift, softened for the light theme: the pill floats over the dimmed results. */
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
  animation: none;
}
@keyframes results-loading-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .results-loading__overlay,
  .results-loading__bar {
    animation: none;
  }
}
</style>
