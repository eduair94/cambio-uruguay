<template>
  <!-- The offer to browse without ads as a quiet, persistent entry (a donation widget, the footer).
       Nothing for a donor or while no payment medium is configured; GA4 sees it as a promotion. -->
  <span
    v-if="shown"
    ref="root"
    class="ad-free-link cu-ads-only"
    :class="[`ad-free-link--${variant}`, { 'ad-free-link--lead': $slots.lead }]"
  >
    <!-- Why to look at it, hidden with it for a donor: the converter's «you just saved $ X». -->
    <span v-if="$slots.lead" class="ad-free-link__lead"><slot name="lead" /></span>
    <VBtn
      v-if="variant === 'button'"
      :href="offerPath"
      variant="flat"
      color="primary"
      size="small"
      prepend-icon="mdi-cancel"
      class="text-none ad-free-link__btn"
      @click.prevent="start(placement)"
    >
      {{ label }}
    </VBtn>
    <!-- Inside an ad's label row: plain small text, no icon, and a 24px target that does not make
         the row taller (the unit's reserved height is the anti-CLS measure).
         Plain anchors, not NuxtLink: the router's own click handler would navigate before the
         sign-in step could cancel it (useAdFreeOffer). Before hydration they still work as links. -->
    <a
      v-else-if="variant === 'inline'"
      :href="offerPath"
      class="ad-free-link__inline"
      @click.prevent="start(placement)"
    >
      {{ label }}
    </a>
    <a v-else :href="offerPath" class="ad-free-link__a" @click.prevent="start(placement)">
      <VIcon size="18" aria-hidden="true">mdi-cancel</VIcon>
      {{ label }}
    </a>
  </span>
</template>

<script setup lang="ts">
import { viewerShowsAds } from '~/utils/adFree'
import { promotionParams, type AdFreeSlot } from '~/utils/adFreeFunnel'
import { isExtraLocale } from '~/utils/locales'
import { observeFirstImpression } from '~/utils/newsletterFunnel'

const props = withDefaults(
  defineProps<{ placement: AdFreeSlot; variant?: 'button' | 'link' | 'inline' }>(),
  {
    variant: 'link',
  }
)

const { locale } = useI18n()
const track = useTrack()
const viewer = useAdFreeViewer()
// Signed out, the sign-in popup comes first and the offer follows by itself (useAdFreeOffer).
const { offered, offerPath, start } = useAdFreeOffer()
// `unknown` (SSR, hydration) keeps it: hiding it for everyone until the answer would move the page.
const shown = computed(() => offered && viewerShowsAds(viewer.value))

// Inline like AccountMenu's copy; the machine-translated locales read English.
// Next to an ad the action is the ad itself: «Quitar anuncios»; elsewhere, what you get.
const label = computed(() => {
  const english = locale.value === 'en' || isExtraLocale(locale.value)
  if (props.variant === 'inline') {
    if (locale.value === 'pt') return 'Remover anúncios'
    return english ? 'Remove ads' : 'Quitar anuncios'
  }
  if (locale.value === 'pt') return 'Navegar sem anúncios'
  return english ? 'Browse without ads' : 'Navegá sin anuncios'
})

const root = ref<HTMLElement | null>(null)
let stop: (() => void) | null = null
const sessionKey = computed(() => `cu_adfree_promo_seen:${props.placement}`)

function onVisible() {
  // One impression per slot and session: the footer is on every page.
  try {
    if (window.sessionStorage.getItem(sessionKey.value)) return
    window.sessionStorage.setItem(sessionKey.value, '1')
  } catch {
    // Without storage, report it anyway.
  }
  track('view_promotion', promotionParams(props.placement))
}

watch(root, el => {
  stop?.()
  stop = el ? observeFirstImpression(el, onVisible) : null
})
onBeforeUnmount(() => stop?.())
</script>

<style scoped>
.ad-free-link--lead {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  column-gap: 8px;
  text-align: center;
}

.ad-free-link__a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  color: inherit;
  font-size: 0.875rem;
  text-underline-offset: 3px;
}

.ad-free-link__a:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}

.ad-free-link__btn {
  font-weight: 700;
}

/* Inherits the ad label's size, case and ink; the padding/negative margin pair gives a 24px tap
   target (WCAG 2.2 target size) without growing the label row. */
.ad-free-link__inline {
  display: inline-block;
  padding: 6px 4px;
  margin: -6px -4px;
  color: inherit;
  font-weight: 600;
  text-decoration: var(--cu-link-line);
}

.ad-free-link__inline:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 0;
}
</style>
