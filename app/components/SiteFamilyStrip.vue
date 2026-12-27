<!--
  SiteFamilyStrip — "Uruguay a la vista": one line on top of the page that says this site is one of
  four and takes the reader to the other three. Same words, order and symbol on the four sites; the
  type and the colours are each site's own (utils/siteFamily.ts).

  The layout draws it twice and the CSS shows one: under the site bar on a wide screen (`top`), and
  before the footer on a phone (`bottom`), where the first screen belongs to the page (the owner's
  2026-12-22 complaint, tests/e2e/rentals-filter-experience.spec.ts). In document flow and in the
  server's HTML, so it moves nothing. Proper names only, so it is never translated.
-->
<template>
  <nav
    v-if="showsFamilyStrip(route.path)"
    class="site-family"
    :class="`site-family--${place}`"
    :aria-label="FAMILY_NAME"
    translate="no"
    data-notranslate
  >
    <ul class="site-family__list cu-list-reset">
      <li class="site-family__name">
        <NuxtLink :to="localePath(FAMILY_PAGE)" class="site-family__item" data-cta="family_page">
          <!-- Half a sun over the horizon. -->
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M2 18h20M6 18a6 6 0 0 1 12 0M12 5v3M4 9l2 2M20 9l-2 2" />
          </svg>
          {{ FAMILY_NAME }}
        </NuxtLink>
      </li>
      <li v-for="site in FAMILY_SITES" :key="site.id">
        <span
          v-if="site.id === 'cambio'"
          class="site-family__item site-family__item--current"
          aria-current="true"
          >{{ site.name }}</span
        >
        <a v-else :href="site.href" class="site-family__item" :data-cta="`family_${site.id}`">{{
          site.name
        }}</a>
      </li>
    </ul>
  </nav>
</template>

<script setup lang="ts">
import { FAMILY_NAME, FAMILY_PAGE, FAMILY_SITES, showsFamilyStrip } from '~/utils/siteFamily'

defineProps<{ place: 'top' | 'bottom' }>()

const route = useRoute()
const localePath = useLocalePath()
</script>

<style scoped>
.site-family {
  background: rgb(var(--v-theme-surface));
  border-block: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.site-family--top {
  border-top: 0;
}

/* The same width where the site bar turns into the phone's (Vuetify `smAndDown`). */
@media (max-width: 959.98px) {
  .site-family--top {
    display: none;
  }
}

@media (min-width: 960px) {
  .site-family--bottom {
    display: none;
  }
}

.site-family__list {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  max-width: 1280px;
  margin-inline: auto;
  padding-inline: 12px;
  column-gap: 8px;
}

.site-family__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  color: rgb(var(--v-theme-on-surface));
  font-size: 0.75rem;
  line-height: 1.4;
  text-decoration: none;
  white-space: nowrap;
}

a.site-family__item:hover {
  color: var(--cu-primary-ink);
}

.site-family__name .site-family__item {
  font-weight: 700;
}

/* On a phone the five do not fit in one row: the name takes its own, and the four sites the next. */
@media (max-width: 599.98px) {
  .site-family__name {
    flex-basis: 100%;
  }
}

/* The site you are on: a mark besides the colour. A bar of its own: as an inset shadow it left a
   hairline beside the name when the screen scales by 125 or 150 %. */
.site-family__item--current {
  position: relative;
}

.site-family__item--current::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 3px;
  background: rgb(var(--v-theme-primary));
}

svg {
  flex: none;
  fill: none;
  stroke: currentcolor;
  stroke-width: 2;
  stroke-linecap: round;
}

@media (min-width: 600px) {
  .site-family__list {
    justify-content: flex-start;
    padding-inline: 28px;
    column-gap: 24px;
  }

  .site-family__item {
    font-size: 0.8rem;
  }
}

@media print {
  .site-family {
    display: none;
  }
}
</style>
