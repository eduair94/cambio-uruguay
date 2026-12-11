<template>
  <form class="newsletter-signup" novalidate @submit.prevent="submit">
    <VTextField
      v-model="email"
      :label="$t('newsletter.emailLabel')"
      :placeholder="$t('newsletter.emailPlaceholder')"
      type="email"
      autocomplete="email"
      variant="outlined"
      density="comfortable"
      prepend-inner-icon="mdi-email-outline"
      :disabled="state === 'submitting' || state === 'sent'"
      :error-messages="state === 'error' ? $t('newsletter.error') : undefined"
      hide-details="auto"
      data-testid="newsletter-email"
    />

    <!-- Honeypot: hidden from humans, bots tend to fill it. -->
    <input
      v-model="website"
      type="text"
      name="website"
      tabindex="-1"
      autocomplete="off"
      aria-hidden="true"
      class="cu-honeypot"
    />

    <!-- Promotions are a separate permission (utils/marketingConsent.ts): its own box, unticked,
         and its label is word for word the text stored as agreed. Not offered where that text has
         no translation. -->
    <VCheckbox
      v-if="marketingText"
      v-model="marketing"
      density="compact"
      hide-details
      class="newsletter-signup__marketing mt-2"
      :disabled="state === 'submitting' || state === 'sent'"
      data-testid="newsletter-marketing"
    >
      <template #label>
        <span class="text-body-2">{{ marketingText }}</span>
      </template>
    </VCheckbox>
    <VBtn
      type="submit"
      color="primary"
      :loading="state === 'submitting'"
      :disabled="state === 'sent'"
      block
      class="mt-3"
      data-testid="newsletter-submit"
    >
      {{ $t('newsletter.subscribe') }}
    </VBtn>

    <VAlert v-if="state === 'sent'" type="success" variant="tonal" density="compact" class="mt-3">
      {{ $t('newsletter.sent') }}
    </VAlert>

    <p class="text-caption text-medium-emphasis mt-3 mb-0">{{ $t('newsletter.consent') }}</p>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { runNewsletterSubmit } from '~/utils/newsletterFunnel'
import { MARKETING_CONSENT_TEXT, type MarketingLang } from '~/utils/marketingConsent'

// Emitted once the subscribe request succeeds, so a host (the end-of-article
// capture card) can stop asking. The form stays the single implementation of
// subscribing — honeypot, GA4 key event and all.
const emit = defineEmits<{ subscribed: [] }>()

const { locale } = useI18n()
const route = useRoute()
const track = useTrack()
const email = ref('')
const website = ref('') // honeypot
const marketing = ref(false)
const marketingText = computed(() =>
  ['es', 'en', 'pt'].includes(locale.value)
    ? MARKETING_CONSENT_TEXT[locale.value as MarketingLang]
    : ''
)
const state = ref<'idle' | 'submitting' | 'sent' | 'error'>('idle')

// Los tres momentos van separados porque un éxito sin denominador no es una tasa:
// hasta ahora sólo salía `newsletter_signup`, así que 40 altas podían ser 40 de 45
// o 40 de 4.000, y nadie podía decir si un cambio en la tarjeta había servido.
// `runNewsletterSubmit` fija el orden: intención antes del pedido, resultado
// después de que resuelve.
async function submit(): Promise<void> {
  if (state.value === 'submitting' || state.value === 'sent') return
  state.value = 'submitting'
  // Capture the page at submission, even if navigation happens during the request.
  // Only these two fields reach analytics; the email/honeypot stay in the API body.
  const analytics = { content_path: route.path, locale: locale.value }
  state.value = await runNewsletterSubmit({
    post: () =>
      $fetch('/api/newsletter/subscribe', {
        method: 'POST',
        body: {
          email: email.value,
          locale: locale.value,
          website: website.value,
          ...(marketing.value && marketingText.value ? { marketing: true, path: route.path } : {}),
        },
      }),
    onSubmit: () => track('newsletter_submit', analytics),
    // Keep the existing GA4 key-event name: this counts an accepted API request,
    // not a new or confirmed subscriber (confirmation happens by email).
    // `content_path` identifies the form's page without reusing traffic-source
    // fields or sending the email to Analytics.
    onSuccess: () => track('newsletter_signup', analytics),
    onError: () => track('newsletter_error', analytics),
  })
  if (state.value === 'sent') {
    // Also remember requests from the standalone signup page, not just the capture card.
    try {
      localStorage.setItem('cu_nl_done', '1')
    } catch {
      /* Storage is optional. */
    }
    emit('subscribed')
  }
}
</script>
