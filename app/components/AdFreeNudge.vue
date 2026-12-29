<template>
  <!-- The offer to browse without ads, where the closing ad goes: the moment a reader is looking
       at an ad is the moment "sin anuncios" means something. Only on pages that carry ads, only
       for viewers who get them, and site UI, never styled like the ad next to it. -->
  <aside
    v-if="variant"
    ref="root"
    class="ad-free-nudge"
    :class="`ad-free-nudge--${variant}`"
    aria-label="Navegar sin anuncios"
  >
    <!-- «Socio fundador»: the launch price of the monthly donation, while it takes founders. Every
         number is the server's (GET /api/ad-free/founders, real payments) and the close is a fixed
         date: scarcity and a deadline that are true, an anchor (the normal price, struck), loss
         aversion that is true (the price holds only while the subscription does) and the last
         founder's join time as social proof, shown only when there is one this week. -->
    <template v-if="variant === 'card' && founder?.open">
      <div class="ad-free-nudge__copy">
        <p class="ad-free-nudge__eyebrow">Socio fundador · {{ founderSpotsText(founder) }}</p>
        <p class="ad-free-nudge__title">
          Sin anuncios:
          <s class="ad-free-nudge__was"><span class="d-sr-only">antes </span>{{ founderWas }}</s>
          {{ ' ' }}<span>{{ founderNow }}</span> al mes
        </p>
        <p class="ad-free-nudge__text">
          <template v-if="monthReads >= MONTH_READS_SHOWN">
            Leíste {{ monthReads }} páginas de Cambio Uruguay este mes.
          </template>
          Precio de lanzamiento: queda congelado mientras sigas aportando<template v-if="perDay"
            >, {{ perDay }}</template
          >, y lo cancelás cuando quieras. La oferta {{ founderCloseText(founder.daysLeft) }} (el
          {{ founderCloseDate(founder.endsAt) }}).
        </p>
        <VProgressLinear
          v-if="founder.taken >= FOUNDER_COUNT_SHOWN"
          :model-value="(founder.taken / founder.spots) * 100"
          color="primary"
          height="6"
          rounded
          class="ad-free-nudge__progress"
          :aria-label="`${founder.taken} de ${founder.spots} lugares ocupados`"
        />
        <p v-if="joinedAgo" class="ad-free-nudge__meta">
          El último socio fundador se sumó {{ joinedAgo }}.
        </p>
      </div>
      <div class="ad-free-nudge__actions">
        <VBtn
          color="primary"
          variant="flat"
          class="text-none ad-free-nudge__cta"
          :href="founderUrl"
          @click.prevent="startFounder(slot, { content_path: route.path })"
        >
          Quiero ser socio fundador
        </VBtn>
        <VBtn variant="text" size="small" class="text-none" @click="dismiss">Ahora no</VBtn>
      </div>
    </template>
    <template v-else-if="variant === 'card'">
      <div class="ad-free-nudge__copy">
        <!-- Reciprocity at the moment of value: what the reader already got (this month's pages,
             counted in this browser) before the ask, then one concrete price. -->
        <p class="ad-free-nudge__title">
          <template v-if="monthReads >= MONTH_READS_SHOWN">
            Leíste {{ monthReads }} páginas de Cambio Uruguay este mes
          </template>
          <template v-else>{{ seasonalTitle ?? '¿Preferís leer sin anuncios?' }}</template>
        </p>
        <p class="ad-free-nudge__text">
          El sitio es gratis y se sostiene con los anuncios. Con un pago único, sin suscripción, lo
          leés {{ AD_FREE_MONTHS }} meses sin anuncios en todos tus dispositivos:
          <strong>{{ fromAmount }}</strong
          >. <span>Equivale por mes a:</span> <b>{{ fromMonthly }}</b
          >.
        </p>
      </div>
      <div class="ad-free-nudge__actions">
        <VBtn
          color="primary"
          variant="flat"
          class="text-none ad-free-nudge__cta"
          :href="offerPath"
          @click.prevent="start(slot, { content_path: route.path })"
        >
          <span
            >Quitar anuncios: <b>{{ fromAmount }}</b></span
          >
        </VBtn>
        <VBtn variant="text" size="small" class="text-none" @click="dismiss">Ahora no</VBtn>
      </div>
    </template>
    <a
      v-else-if="founder?.open"
      :href="founderUrl"
      class="ad-free-nudge__link"
      @click.prevent="startFounder(slot, { content_path: route.path })"
    >
      <VIcon size="16">mdi-cancel</VIcon>
      <span
        >Socio fundador, sin anuncios: <b>{{ founderNow }}</b> al mes</span
      >
    </a>
    <a
      v-else
      :href="offerPath"
      class="ad-free-nudge__link"
      @click.prevent="start(slot, { content_path: route.path })"
    >
      <VIcon size="16">mdi-cancel</VIcon>
      Navegá sin anuncios
    </a>
  </aside>
</template>

<script setup lang="ts">
import {
  AD_FREE_AMOUNTS,
  AD_FREE_FOUNDER,
  AD_FREE_MONTHLY_PRICE,
  AD_FREE_MONTHS,
  formatAdFreeAmount,
  viewerLoadsAdsense,
} from '~/utils/adFree'
import {
  MONTH_READS_KEY,
  MONTH_READS_SHOWN,
  NUDGE_DISMISS_KEY,
  NUDGE_PAGEVIEWS_KEY,
  bumpMonthReads,
  FOUNDER_COUNT_SHOWN,
  founderCloseDate,
  founderCloseText,
  founderPromotionParams,
  founderSpotsText,
  joinedAgoText,
  monthlyEquivalent,
  NUDGE_SESSION_KEY,
  adFreeOffered,
  nudgeVariant,
  promotionParams,
  seasonalNudgeTitle,
  type AdFreeSlot,
} from '~/utils/adFreeFunnel'
import { observeFirstImpression } from '~/utils/newsletterFunnel'

const route = useRoute()
const track = useTrack()
const viewer = useAdFreeViewer()
const { scriptAllowed } = useAds()
const configured = (useRuntimeConfig().public.adFree ?? {}) as {
  mercadopago?: boolean
  paypal?: boolean
}

const { offerPath, start, founderUrl, startFounder } = useAdFreeOffer()
const { offer: founder } = useFounderOffer()
// The Lector plan's price in the first medium offered: the smallest suggestion.
const lector = computed(() => {
  const limits = configured.mercadopago ? AD_FREE_AMOUNTS.mercadopago : AD_FREE_AMOUNTS.paypal
  return { amount: limits.suggested[0]!, currency: limits.currency }
})
const fromAmount = computed(() => formatAdFreeAmount(lector.value.amount, lector.value.currency))
const fromMonthly = computed(() => monthlyEquivalent(lector.value.amount, lector.value.currency))
// The founder price against the normal monthly price, in the same currency as the card.
const founderWas = computed(() =>
  formatAdFreeAmount(AD_FREE_MONTHLY_PRICE.lector[lector.value.currency], lector.value.currency)
)
const founderNow = computed(() =>
  formatAdFreeAmount(AD_FREE_FOUNDER.price[lector.value.currency], lector.value.currency)
)
// «menos de $ 1 por día», only where it is true and reads well: pesos.
const perDay = computed(() =>
  lector.value.currency === 'UYU' && AD_FREE_FOUNDER.price.UYU < 30 ? 'menos de $ 1 por día' : null
)
const joinedAgo = computed(() => joinedAgoText(founder.value?.lastJoinedAt ?? null, Date.now()))
const monthReads = ref(0)
// Set on mount with the card (client only): the turn-of-the-year title, or null.
const seasonalTitle = ref<string | null>(null)

const decided = ref<'card' | 'link' | null>(null)
const dismissed = ref(false)
// Nothing for a donor, a page without ads, or a site with no payment medium configured.
const eligible = computed(
  () => scriptAllowed.value && viewerLoadsAdsense(viewer.value) && adFreeOffered(configured)
)
const variant = computed(() => (!eligible.value || dismissed.value ? null : decided.value))
const slot = computed<AdFreeSlot>(() =>
  variant.value === 'card' ? 'content-end' : 'content-end-link'
)

function storage(kind: 'local' | 'session'): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

const root = ref<HTMLElement | null>(null)
let stop: (() => void) | null = null

function onVisible() {
  const session = storage('session')
  if (variant.value === 'card') session?.setItem(NUDGE_SESSION_KEY, '1')
  // The quiet link is reported once per session: one impression per page would only add noise.
  if (variant.value === 'link') {
    if (session?.getItem(`${NUDGE_SESSION_KEY}:link`) === '1') return
    session?.setItem(`${NUDGE_SESSION_KEY}:link`, '1')
  }
  const params = founder.value?.open
    ? founderPromotionParams(slot.value)
    : promotionParams(slot.value)
  track('view_promotion', { ...params, content_path: route.path })
}

function dismiss() {
  dismissed.value = true
  try {
    storage('local')?.setItem(NUDGE_DISMISS_KEY, String(Date.now()))
  } catch {
    // The refusal still holds for this page.
  }
  track('ad_free_nudge_dismiss', { content_path: route.path })
}

// Decided once per page, when the viewer turns out to get ads on it (right after hydration, or a
// few seconds later for a signed-in visitor the server had to answer about).
function decide() {
  // One page with ads seen in this browser, by a viewer who gets ads: donors and pages without
  // ads do not count toward the card.
  const local = storage('local')
  let pageViews = 1
  try {
    pageViews = Math.min(9999, (Number(local?.getItem(NUDGE_PAGEVIEWS_KEY)) || 0) + 1)
    local?.setItem(NUDGE_PAGEVIEWS_KEY, String(pageViews))
    const month = bumpMonthReads(local?.getItem(MONTH_READS_KEY) ?? null, new Date())
    local?.setItem(MONTH_READS_KEY, month.raw)
    monthReads.value = month.count
  } catch {
    // Without storage every page is a first page: the quiet link only.
  }
  seasonalTitle.value = seasonalNudgeTitle(Date.now())
  const dismissedAt = Number(local?.getItem(NUDGE_DISMISS_KEY)) || null
  decided.value = nudgeVariant({
    pageViews,
    dismissedAt,
    cardShownThisSession: storage('session')?.getItem(NUDGE_SESSION_KEY) === '1',
    now: Date.now(),
  })
}

onMounted(() => {
  const stopWatching = watch(
    eligible,
    ok => {
      if (!ok || decided.value) return
      decide()
      queueMicrotask(() => stopWatching())
    },
    { immediate: true }
  )
})

watch(root, el => {
  stop?.()
  stop = el ? observeFirstImpression(el, onVisible) : null
})
onBeforeUnmount(() => stop?.())
</script>

<style scoped>
.ad-free-nudge--card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  padding: 16px 20px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.ad-free-nudge__copy {
  flex: 1 1 320px;
  min-width: 0;
}

.ad-free-nudge__title {
  margin: 0 0 4px;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

.ad-free-nudge__eyebrow {
  margin: 0 0 2px;
  color: var(--cu-primary-ink);
  font-size: var(--cu-font-meta);
  font-weight: 700;
  letter-spacing: 0.02em;
}

.ad-free-nudge__was {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-weight: 400;
}

.ad-free-nudge__progress {
  max-width: 320px;
  margin-top: 10px;
}

.ad-free-nudge__meta {
  margin: 6px 0 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.875rem;
}

.ad-free-nudge__text {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.5;
}

.ad-free-nudge__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.ad-free-nudge__cta {
  min-height: 44px;
  font-weight: 700;
}

/* The link keeps its 44px of touch; the 12 above and below its line of text come out of the gap, so
   what the eye measures to the ad and to the footer is the same air as between any two blocks. */
.ad-free-nudge--link {
  display: flex;
  justify-content: flex-end;
  margin-block: -12px;
}

.ad-free-nudge__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 4px;
  color: rgb(var(--v-theme-link));
  font-size: 0.875rem;
  text-underline-offset: 3px;
}

.ad-free-nudge__link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}

@media print {
  .ad-free-nudge {
    display: none;
  }
}
</style>
