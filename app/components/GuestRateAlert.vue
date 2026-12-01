<template>
  <div class="guest-alert">
    <VAlert
      v-if="state === 'sent'"
      type="success"
      variant="tonal"
      :title="t('readerFollowUp.sentTitle')"
      role="status"
      data-testid="guest-alert-sent"
    >
      {{ t('readerFollowUp.sent') }}
    </VAlert>
    <form
      v-else
      class="guest-alert__form"
      novalidate
      data-testid="guest-alert-form"
      @focusin="prepare"
      @submit.prevent="submit"
    >
      <div class="guest-alert__rule">
        <VSelect
          v-model="intent"
          :items="intentItems"
          :label="t('readerFollowUp.intentLabel')"
          hide-details
        />
        <VSelect
          v-model="currency"
          :items="CURRENCIES"
          :label="t('readerFollowUp.currencyLabel')"
          hide-details
        />
        <VTextField
          v-model="target"
          type="number"
          inputmode="decimal"
          min="0"
          step="0.01"
          prefix="$"
          :label="
            intent === 'sell' ? t('readerFollowUp.targetSell') : t('readerFollowUp.targetBuy')
          "
          hide-details
          data-testid="guest-alert-target"
          @update:model-value="targetTouched = true"
        />
      </div>
      <div class="guest-alert__send">
        <VTextField
          v-model="email"
          type="email"
          autocomplete="email"
          :label="t('readerFollowUp.emailLabel')"
          prepend-inner-icon="mdi-email-outline"
          :error-messages="errorText ? [errorText] : undefined"
          hide-details="auto"
          data-testid="guest-alert-email"
        />
        <VBtn
          type="submit"
          color="primary"
          prepend-icon="mdi-bell-outline"
          :loading="state === 'sending'"
          data-testid="guest-alert-submit"
        >
          {{ t('readerFollowUp.submit') }}
        </VBtn>
      </div>
      <!-- Campo trampa: fuera de pantalla y fuera del orden de tabulación. Una persona no lo ve;
           el bot que completa todo lo llena y el servidor finge que salió. -->
      <label class="guest-alert__trap" aria-hidden="true">
        {{ t('readerFollowUp.trapLabel') }}
        <input v-model="website" type="text" name="website" tabindex="-1" autocomplete="off" />
      </label>
    </form>
  </div>
</template>

<script setup lang="ts">
import {
  solveChallenge,
  POW_MIN_AGE_MS,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'

// La alerta sin cuenta de la tarjeta del final de la página (ReaderFollowUp). Del lado del servidor:
// server/api/alerts/subscribe.post.ts (guardas) y server/utils/guestAlerts.ts (la regla).
//
// La prueba de trabajo arranca cuando la persona entra al formulario (`focusin`), así que para
// cuando terminó de escribir el correo ya está resuelta y el botón no espera nada.

const CURRENCIES = ['USD', 'EUR', 'BRL', 'ARS'] as const

const { t, locale } = useI18n()
const route = useRoute()
const track = useTrack()

const intent = ref<'sell' | 'buy'>('buy')
const currency = ref<(typeof CURRENCIES)[number]>('USD')
const target = ref<string | number>('')
const targetTouched = ref(false)
const email = ref('')
const website = ref('')
const state = ref<'idle' | 'sending' | 'sent'>('idle')
const errorText = ref('')

const intentItems = computed(() => [
  { title: t('readerFollowUp.intentBuy'), value: 'buy' },
  { title: t('readerFollowUp.intentSell'), value: 'sell' },
])

// El precio de hoy como punto de partida, sólo para el dólar (es el único que trae /api/og-rate) y
// sólo mientras la persona no escribió el suyo.
const usd = ref<{ buy: number | null; sell: number | null } | null>(null)
function suggest() {
  if (targetTouched.value) return
  const rate =
    currency.value === 'USD' ? (intent.value === 'sell' ? usd.value?.buy : usd.value?.sell) : null
  target.value = rate ? Math.round(rate * 100) / 100 : ''
}
watch([intent, currency, usd], suggest)
onMounted(async () => {
  usd.value = await $fetch<{ buy: number | null; sell: number | null }>('/api/og-rate').catch(
    () => null
  )
})

interface Proof {
  solution: Promise<PowSolution | null>
  fetchedAt: number
}
let proof: Proof | null = null
const abort = new AbortController()
onBeforeUnmount(() => abort.abort())

function newProof(): Proof {
  const fetchedAt = Date.now()
  const solution = $fetch<PowChallenge>('/api/pow/challenge')
    .then(challenge => solveChallenge(challenge, abort.signal))
    .catch(() => null)
  return { solution, fetchedAt }
}

function prepare() {
  if (!proof && state.value === 'idle') proof = newProof()
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function post(current: Proof) {
  const pow = await current.solution
  if (!pow) throw Object.assign(new Error('no proof'), { statusMessage: 'bot-check:unsolved' })
  // El servidor rechaza una prueba más nueva que POW_MIN_AGE_MS: con margen por el reloj.
  const wait = current.fetchedAt + POW_MIN_AGE_MS + 300 - Date.now()
  if (wait > 0) await sleep(wait)
  return $fetch('/api/alerts/subscribe', {
    method: 'POST',
    body: {
      email: email.value,
      currency: currency.value,
      intent: intent.value,
      target: Number(target.value),
      locale: locale.value,
      website: website.value,
      pow,
    },
  })
}

const isBotCheck = (error: unknown) =>
  String((error as { statusMessage?: string })?.statusMessage ?? '').startsWith('bot-check')

async function submit() {
  if (state.value !== 'idle') return
  errorText.value = ''
  const price = Number(target.value)
  // La validación de verdad es la del servidor; esto sólo ataja el campo vacío o sin arroba.
  const address = email.value.trim()
  const at = address.indexOf('@')
  const looksLikeEmail = at > 0 && address.indexOf('.', at) > at + 1 && !/\s/.test(address)
  if (!looksLikeEmail || !Number.isFinite(price) || price <= 0) {
    errorText.value = t('readerFollowUp.errorInvalid')
    return
  }
  state.value = 'sending'
  const analytics = { currency: currency.value, intent: intent.value, content_path: route.path }
  track('guest_alert_submit', analytics)
  try {
    // No `prepare()`: ya no está en `idle`, y un envío sin foco previo (autocompletar + Enter)
    // se quedaba sin prueba.
    proof ??= newProof()
    try {
      await post(proof)
    } catch (error) {
      // Una prueba vencida o ya usada (la página quedó abierta) se pide de nuevo, una vez.
      if (!isBotCheck(error)) throw error
      proof = newProof()
      await post(proof)
    }
    state.value = 'sent'
    // Pedido aceptado, no alerta activa: se activa desde el correo.
    track('guest_alert_requested', analytics)
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode
    errorText.value = isBotCheck(error)
      ? t('readerFollowUp.errorCheck')
      : status === 400
        ? t('readerFollowUp.errorInvalid')
        : t('readerFollowUp.errorBusy')
    track('guest_alert_error', { ...analytics, status: status ?? 0 })
    proof = null
    state.value = 'idle'
  }
}
</script>

<style scoped>
.guest-alert__form {
  display: grid;
  gap: 12px;
  margin-top: 16px;
}
.guest-alert__rule {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}
.guest-alert__send {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: start;
}
/* Mismo alto que el campo (48 px, utils/vuetifyDefaults.ts), en la misma línea. */
.guest-alert__send :deep(.v-btn) {
  min-height: 48px;
}
.guest-alert__trap {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
@media (max-width: 599px) {
  .guest-alert__send {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
