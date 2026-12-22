<template>
  <section aria-labelledby="donation-support-title">
    <VContainer>
      <div class="donation-card">
        <div class="donation-copy">
          <h2 id="donation-support-title" class="cu-block-title">
            {{ $t('donation.supportProject') }}
          </h2>
          <p>{{ $t('donation.helpMessage') }}</p>
        </div>
        <div class="donation-actions">
          <!-- The one donation that also buys something: twelve months without ads for the account
               (/cuenta/sin-publicidad). The two below stay as plain tips. -->
          <!-- While the «socio fundador» launch takes founders, the Spanish home offers it instead:
               the price and the limit the offer page explains (GET /api/ad-free/founders). -->
          <div v-if="offered && !isDonor" class="donation-row">
            <VBtn
              v-if="founderShown"
              :to="founderUrl"
              color="primary"
              prepend-icon="mdi-star-outline"
              class="donation-link"
              @click="selectFounder"
            >
              Socio fundador: {{ founderPrice }} al mes
            </VBtn>
            <VBtn
              v-else
              :to="localePath('/cuenta/sin-publicidad')"
              color="primary"
              prepend-icon="mdi-cancel"
              class="donation-link"
              @click="selectAdFree"
            >
              {{ removeAdsLabel }}
            </VBtn>
            <span v-if="founderShown" class="donation-note">Incluye navegar sin anuncios.</span>
          </div>
          <div class="donation-row">
            <span v-if="offered && !isDonor" class="donation-note">{{ oneTimeLabel }}</span>
            <VBtn
              href="https://ko-fi.com/cambio_uruguay"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="$t('donation.donatePaypal')"
              variant="outlined"
              color="link"
              class="donation-link"
              @click="trackDonation('paypal')"
            >
              PayPal
            </VBtn>
            <VBtn
              href="https://mpago.la/19j46vX"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="$t('donation.donateMercadoPago')"
              variant="outlined"
              color="link"
              class="donation-link"
              @click="trackDonation('mercadopago')"
            >
              MercadoPago
            </VBtn>
          </div>
        </div>
      </div>
    </VContainer>
  </section>
</template>

<script setup lang="ts">
import { isExtraLocale } from '~/utils/locales'
import { adFreeOffered, founderPromotionParams, promotionParams } from '~/utils/adFreeFunnel'
import { AD_FREE_FOUNDER, formatAdFreeAmount } from '~/utils/adFree'

const localePath = useLocalePath()
const { locale } = useI18n()
// Inline like AccountMenu's copy: one label does not justify a key in every locale file, and the
// machine-translated locales read English.
const removeAdsLabel = computed(() => {
  if (locale.value === 'pt') return 'Remover anúncios'
  if (locale.value === 'en' || isExtraLocale(locale.value)) return 'Remove ads'
  return 'Quitar anuncios'
})
const oneTimeLabel = computed(() => {
  if (locale.value === 'pt') return 'Ou uma doação única:'
  if (locale.value === 'en' || isExtraLocale(locale.value)) return 'Or a one-time donation:'
  return 'O una donación única:'
})

// A donor is not offered what they already have.
const viewer = useAdFreeViewer()
const isDonor = computed(() => viewer.value === 'free')
const offered = adFreeOffered(useRuntimeConfig().public.adFree as any)
const track = useTrack()
const { founderUrl } = useAdFreeOffer()
const { open: founderOpen } = useFounderOffer()
const founderShown = computed(() => founderOpen.value && locale.value === 'es')
const adFreeConfig = useRuntimeConfig().public.adFree as { mercadopago?: boolean } | undefined
const founderPrice = computed(() =>
  adFreeConfig?.mercadopago
    ? formatAdFreeAmount(AD_FREE_FOUNDER.price.UYU, 'UYU')
    : formatAdFreeAmount(AD_FREE_FOUNDER.price.USD, 'USD')
)
function selectFounder() {
  track('select_promotion', founderPromotionParams('donation-card'))
}
function selectAdFree() {
  track('select_promotion', promotionParams('donation-card'))
}

const trackDonation = (platform: string) => {
  if (
    typeof window !== 'undefined' &&
    'gtag' in window &&
    typeof (window as any).gtag === 'function'
  ) {
    ;(window as any).gtag('event', 'donation_click', {
      platform,
      currency: 'USD',
      value: 1,
    })
  }
}
</script>

<style scoped>
/* One of the home's surfaces (the nearby finder, the savings card), on the page's column. It was a
   loose strip under a hairline wider than everything around it, between two tinted bands. */
.donation-card {
  display: grid;
  gap: 16px 40px;
  padding: 24px;
  background: var(--surface, rgb(var(--v-theme-surface)));
  border: 1px solid var(--hairline, var(--cu-panel-stroke));
  border-radius: var(--cu-radius-lg);
}

.donation-copy h2 {
  margin: 0;
  color: var(--ink, rgb(var(--v-theme-on-surface)));
}

.donation-copy p {
  margin: 8px 0 0;
  max-width: 48ch;
  color: var(--ink-soft, var(--cu-ink-soft));
  font-size: var(--cu-font-body);
  line-height: 1.6;
}

.donation-actions {
  display: grid;
  gap: 12px;
}

.donation-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.donation-link {
  min-height: 44px;
}

.donation-note {
  color: var(--ink-soft, var(--cu-ink-soft));
  font-size: var(--cu-font-list);
  line-height: 1.5;
}

@media (min-width: 960px) {
  .donation-card {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding: 32px 40px;
  }
}

/* A phone: the offer and each tip take the whole line, two tips side by side. */
@media (max-width: 599.98px) {
  .donation-note {
    flex-basis: 100%;
  }

  .donation-link {
    flex: 1 1 auto;
  }
}

@media print {
  .donation-card {
    display: none;
  }
}
</style>
