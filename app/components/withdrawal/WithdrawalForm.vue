<!--
  The form behind the «Botón de arrepentimiento» (/boton-de-arrepentimiento): only the email used to
  pay is required, and no account. `POST /api/arrepentimiento`, with the bot check of the other open
  forms. Sent, the same place shows the receipt: number, date and time, which also go out by email.
-->
<template>
  <SurfaceCard stretch accent>
    <div v-if="receipt" class="withdrawal" data-testid="withdrawal-receipt">
      <h2 ref="heading" class="cu-block-title withdrawal__done" tabindex="-1">
        <VIcon icon="mdi-check-circle-outline" size="24" color="success" aria-hidden="true" />
        Recibimos tu solicitud de devolución
      </h2>
      <dl class="withdrawal__facts">
        <div>
          <dt>Número</dt>
          <dd class="notranslate" data-testid="withdrawal-reference">{{ receipt.reference }}</dd>
        </div>
        <div>
          <dt>Fecha y hora de Uruguay</dt>
          <dd class="notranslate">
            <time :datetime="receipt.receivedAt">{{ moment }}</time>
          </dd>
        </div>
        <div>
          <dt>Tu correo</dt>
          <dd class="notranslate">{{ sentTo }}</dd>
        </div>
      </dl>
      <p v-if="receipt.copySent">Te mandamos el comprobante por correo.</p>
      <p v-else>
        El comprobante por correo todavía no salió. Guardamos tu solicitud de devolución: anotá el
        número.
      </p>
      <p>Una persona va a revisarla. Si falta un dato, te escribimos a ese correo.</p>
    </div>

    <form
      v-else
      class="withdrawal"
      novalidate
      aria-labelledby="withdrawal-form-title"
      @submit.prevent="send"
      @focusin="prepare"
    >
      <h2 id="withdrawal-form-title" class="cu-block-title">Solicitar la devolución</h2>
      <VTextField
        v-model="draft.email"
        label="Correo que usaste al pagar"
        placeholder="ana@example.com"
        type="email"
        inputmode="email"
        autocomplete="email"
        persistent-placeholder
        persistent-hint
        hint="Ahí te mandamos el comprobante por correo."
        :maxlength="WITHDRAWAL_MAX.email"
        :error-messages="invalid ? ['Escribí un correo válido, como ana@example.com.'] : []"
        hide-details="auto"
        data-testid="withdrawal-email"
      />
      <VTextField
        v-model="draft.payment"
        label="Referencia del pago (opcional)"
        placeholder="Ej.: 98765432101"
        persistent-placeholder
        persistent-hint
        hint="El número de operación de Mercado Pago o PayPal nos ayuda a encontrar tu compra."
        :maxlength="WITHDRAWAL_MAX.payment"
        autocomplete="off"
        hide-details="auto"
        data-testid="withdrawal-payment"
      />
      <VTextarea
        v-model="draft.comment"
        label="Comentario (opcional)"
        placeholder="Ej.: pagué dos veces el mismo plan"
        persistent-placeholder
        persistent-hint
        hint="No hace falta que digas por qué te arrepentiste."
        :maxlength="WITHDRAWAL_MAX.comment"
        rows="2"
        auto-grow
        hide-details="auto"
        data-testid="withdrawal-comment"
      />
      <!-- Only a bot fills it. -->
      <input
        v-model="draft.website"
        type="text"
        name="website"
        tabindex="-1"
        autocomplete="off"
        aria-hidden="true"
        class="cu-honeypot"
      />
      <VAlert v-if="failure" type="error" density="compact" data-testid="withdrawal-error">
        <template v-if="failure === 'rate'">
          Hay demasiadas solicitudes desde tu conexión. Probá más tarde.
          <NuxtLink :to="localePath('/contacto')">También podés escribirnos</NuxtLink>.
        </template>
        <template v-else>
          No pudimos guardar tu solicitud de devolución. Probá de nuevo.
          <NuxtLink :to="localePath('/contacto')">También podés escribirnos</NuxtLink>.
        </template>
      </VAlert>
      <div class="withdrawal__send">
        <VBtn
          type="submit"
          color="primary"
          size="large"
          :loading="sending"
          data-cta="withdrawal_send"
          data-testid="withdrawal-send"
        >
          Enviar la solicitud de devolución
        </VBtn>
        <p class="text-body-2 text-medium-emphasis">
          Usamos estos datos sólo para tu solicitud de devolución.
          <NuxtLink :to="localePath('/privacidad')" class="cu-link">Privacidad</NuxtLink>
        </p>
      </div>
    </form>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { createProofSession, type PowChallenge, type PowSolution } from '~/utils/proofOfWork'
import {
  WITHDRAWAL_API,
  WITHDRAWAL_MAX,
  withdrawalMoment,
  withdrawalRequestOf,
  type WithdrawalReceipt,
} from '~/utils/withdrawal'

const { locale } = useI18n()
const localePath = useLocalePath()
const track = useTrack()

const draft = reactive({ email: '', payment: '', comment: '', website: '' })
useAccountEmail(toRef(draft, 'email'))
/** The email is marked only once it was sent wrong. */
const invalid = ref(false)
const sending = ref(false)
const failure = ref<'rate' | 'other' | null>(null)
const receipt = ref<WithdrawalReceipt | null>(null)
const sentTo = ref('')
const heading = ref<HTMLElement | null>(null)
const moment = computed(() =>
  receipt.value ? withdrawalMoment(receipt.value.receivedAt, dateLocale(locale.value)) : ''
)

const abort = new AbortController()
onBeforeUnmount(() => abort.abort())
const pow = createProofSession(() => $fetch<PowChallenge>('/api/pow/challenge'), abort.signal)
function prepare() {
  if (!sending.value) pow.prepare()
}

async function send() {
  if (sending.value) return
  failure.value = null
  const result = withdrawalRequestOf(draft)
  invalid.value = 'error' in result
  if ('error' in result) return
  sending.value = true
  try {
    const answer = await pow.send((solution: PowSolution) =>
      $fetch<Partial<WithdrawalReceipt>>(WITHDRAWAL_API, {
        method: 'POST',
        body: {
          ...result.request,
          website: draft.website,
          locale: locale.value,
          pow: solution,
        },
      })
    )
    // Without a number nothing was stored (the trap field was full): never say that it was.
    if (!answer.reference || !answer.receivedAt) throw new Error('no reference')
    sentTo.value = result.request.email
    receipt.value = {
      reference: answer.reference,
      receivedAt: answer.receivedAt,
      copySent: answer.copySent === true,
    }
    track('withdrawal_request')
    await nextTick()
    heading.value?.focus()
  } catch (error) {
    pow.reset()
    failure.value = (error as { statusCode?: number })?.statusCode === 429 ? 'rate' : 'other'
  } finally {
    sending.value = false
  }
}

watch(
  () => draft.email,
  () => {
    if (invalid.value) invalid.value = 'error' in withdrawalRequestOf(draft)
  }
)
</script>

<style scoped>
.withdrawal {
  position: relative;
  display: grid;
  gap: 20px;
}
@layer vuetify-overrides.cu-reset {
  .withdrawal :is(p, h2, dl, dd) {
    margin: 0;
  }
}
.withdrawal__send {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
}
.withdrawal__done {
  display: flex;
  align-items: center;
  gap: 8px;
}
.withdrawal__facts {
  display: grid;
  gap: 12px;
}
.withdrawal__facts dt {
  font-size: var(--cu-font-secondary);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.withdrawal__facts dd {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  overflow-wrap: anywhere;
}
</style>
