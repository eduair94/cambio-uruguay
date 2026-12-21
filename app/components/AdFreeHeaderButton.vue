<template>
  <!-- «Quitar anuncios» in the app bar, on every page that may carry ads, for every viewer who gets
       them. The manual units already carry it on their label row (AdSlot → AdFreeLink inline), but
       most of what a phone shows is Auto Ads, placed wherever Google decides — at the top of the
       home, as an anchor at the bottom — and the site cannot put anything next to those. The bar is
       fixed, so this one is on screen whenever an ad is. Icon-only below xl, where the bar has no
       room for a label (the account pill drops its label there too).

       Rendered on the server from config and route alone (`unknown` keeps it, like the manual
       units), so it never pops into the bar after hydration; only a donor sees it leave. A plain
       anchor, not NuxtLink: the router's own click handler would navigate before the sign-in step
       could cancel it (useAdFreeOffer). -->
  <a
    v-if="shown"
    ref="root"
    :href="offerPath"
    class="ad-free-header-btn cu-ads-only"
    :aria-label="label"
    :title="label"
    data-cta="ad-free-header"
    @click.prevent="start('header')"
  >
    <VIcon size="20" aria-hidden="true">mdi-advertisements-off</VIcon>
    <span class="ad-free-header-btn__label d-none d-xl-inline">{{ label }}</span>
  </a>
</template>

<script setup lang="ts">
import { viewerShowsAds } from '~/utils/adFree'
import { promotionParams } from '~/utils/adFreeFunnel'
import { isExtraLocale } from '~/utils/locales'

const { locale } = useI18n()
const track = useTrack()
const viewer = useAdFreeViewer()
const { scriptAllowed } = useAds()
const { offered, offerPath, start } = useAdFreeOffer()

// `scriptAllowed` is the route table (the same gate as the AdSense loader and every manual unit):
// no button on a page that never carries ads.
const shown = computed(() => offered && scriptAllowed.value && viewerShowsAds(viewer.value))

// Inline like AdFreeLink's copy; the machine-translated locales read English.
const label = computed(() => {
  if (locale.value === 'pt') return 'Remover anúncios'
  if (locale.value === 'en' || isExtraLocale(locale.value)) return 'Remove ads'
  return 'Quitar anuncios'
})

// One impression per session: the bar is on every page, so a per-page count would only be noise.
const SESSION_KEY = 'cu_adfree_promo_seen:header'
const root = ref<HTMLElement | null>(null)
watch(root, el => {
  if (!el) return
  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return
    window.sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    // Without storage, report it anyway.
  }
  track('view_promotion', promotionParams('header'))
})
</script>

<style scoped>
.ad-free-header-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 40px;
  height: 40px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  color: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
}

.ad-free-header-btn:hover,
.ad-free-header-btn:focus-visible {
  background-color: rgba(255, 255, 255, 0.08);
}

.ad-free-header-btn:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

/* The app bar is dark in both themes except where the light theme re-tones its borders (see the
   search trigger in layouts/default.vue): follow it. */
.v-theme--light .ad-free-header-btn {
  border-color: rgba(0, 0, 0, 0.18);
}

.v-theme--light .ad-free-header-btn:hover,
.v-theme--light .ad-free-header-btn:focus-visible {
  background-color: rgba(0, 0, 0, 0.06);
}

/* Phones: 36 px. At 360 px wide the bar keeps only a few tens of px of slack next to the search
   icon, the logo at 34vw, the login pill and the language menu (layouts/default.vue). */
@media (max-width: 599.98px) {
  .ad-free-header-btn {
    min-width: 36px;
    height: 36px;
    padding: 0;
  }
}

@media (min-width: 1920px) {
  .ad-free-header-btn {
    padding: 0 12px;
  }
}
</style>
