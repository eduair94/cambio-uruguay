<!--
  «Avisarme de descuentos nuevos» de /descuentos-con-tarjeta-uruguay: el botón y su diálogo.

  Hasta el 2026-12-01 era un botón que sólo veía quien ya tenía sesión, mandaba sólo push y guardaba
  la preferencia de rebote en la sincronización de tarjetas, que se tragaba los errores: podía decir
  «Avisos activados» sin haber guardado nada. Tres meses en producción: 26 cuentas con tarjetas
  guardadas y cero suscriptos. Ahora lo ve todo el mundo, ofrece correo y notificación por separado
  (cada canal es un consentimiento distinto) y cada cambio muestra lo que el servidor GUARDÓ, o el
  motivo por el que no.
-->
<template>
  <div class="discount-alerts">
    <!-- One variant and full width in both states: switching outlined→tonal and a shorter label
         made the button change size under the finger (owner, 2026-12-01). -->
    <VBtn
      :id="triggerId"
      :prepend-icon="active ? 'mdi-bell-check' : 'mdi-bell-outline'"
      variant="outlined"
      :color="active ? 'primary' : undefined"
      size="large"
      block
      class="text-none"
      data-cta="bankos-alerts-open"
      @click="open = true"
    >
      {{ active ? 'Avisos activados' : 'Avisos de descuentos nuevos' }}
    </VBtn>
    <p v-if="active && activeLabel" class="text-caption text-medium-emphasis mt-1 mb-0">
      {{ activeLabel }}
    </p>

    <VDialog
      v-model="open"
      max-width="520"
      scrollable
      :close-on-back="false"
      :aria-labelledby="headingId"
      @after-enter="heading?.focus({ preventScroll: true })"
      @after-leave="restoreFocus"
    >
      <VCard>
        <DialogHeader
          ref="heading"
          title="Avisos de descuentos nuevos"
          :title-id="headingId"
          close-label="Cerrar"
          @close="open = false"
        />
        <VCardText>
          <p class="mb-4">
            Una vez por día revisamos el catálogo. Si aparece un descuento nuevo para alguna de tus
            tarjetas, si cambia uno que ya estaba o si vuelve uno que se había ido, te avisamos con
            el nombre del comercio y el descuento.
          </p>
          <p v-if="cardNames" class="mb-4" data-testid="bankos-alerts-cards">
            Para {{ cardNames }}.
          </p>

          <VAlert v-if="!cardCount" type="info" class="mb-4">
            Primero marcá tus tarjetas en la lista de arriba: el aviso es sólo para los bancos que
            tenés.
          </VAlert>

          <template v-if="!auth.user">
            <!-- Sin cuenta: correo con doble confirmación (server/api/bankos-alerts/subscribe.post.ts).
                 Antes la única salida era crear una cuenta, y casi nadie lo hacía. -->
            <VAlert
              v-if="guestState === 'sent'"
              type="success"
              variant="tonal"
              title="Revisá tu correo"
              class="mb-4"
              data-testid="bankos-guest-sent"
            >
              Te mandamos un enlace a {{ guestSentTo }}. Los avisos se activan cuando lo abrís; si
              no llega en unos minutos, mirá en correo no deseado.
            </VAlert>
            <form
              v-else
              class="discount-alerts__guest"
              novalidate
              @focusin="prepareProof"
              @submit.prevent="submitGuest"
            >
              <VTextField
                v-model="guestEmail"
                type="email"
                autocomplete="email"
                label="Tu correo"
                prepend-inner-icon="mdi-email-outline"
                :disabled="!cardCount"
                :error-messages="guestError ? [guestError] : undefined"
                hide-details="auto"
                data-testid="bankos-guest-email"
              />
              <p
                v-if="guestSuggestion"
                class="text-body-2 mb-0"
                aria-live="polite"
                data-testid="bankos-guest-email-suggestion"
              >
                ¿Quisiste decir <strong>{{ guestSuggestion }}</strong
                >?
                <VBtn
                  variant="text"
                  size="small"
                  color="primary"
                  class="ms-1"
                  @click="useSuggestion"
                >
                  Usar esa
                </VBtn>
              </p>
              <VSelect
                v-model="guestDepartments"
                :items="departmentOptions"
                label="Departamentos"
                hint="Sin elegir: todo Uruguay"
                persistent-hint
                multiple
                chips
                closable-chips
                :disabled="!cardCount"
              />
              <VBtn
                type="submit"
                color="primary"
                prepend-icon="mdi-bell-outline"
                :loading="guestState === 'sending'"
                :disabled="!cardCount"
                data-cta="bankos-alerts-guest"
              >
                Avisarme por correo
              </VBtn>
              <!-- Campo trampa: fuera de pantalla y del orden de tabulación. -->
              <label class="discount-alerts__trap" aria-hidden="true">
                No completar
                <input
                  v-model="guestWebsite"
                  type="text"
                  name="website"
                  tabindex="-1"
                  autocomplete="off"
                />
              </label>
            </form>
            <p class="text-body-2 mt-4 mb-2">
              ¿Preferís una notificación en el teléfono, o guardar tus tarjetas en la cuenta?
            </p>
            <VBtn variant="text" data-cta="bankos-alerts-login" @click="auth.openDialog()">
              Entrar con tu cuenta
            </VBtn>
          </template>

          <template v-else>
            <LoadingState
              v-if="loading && !prefs"
              variant="skeleton"
              type="list-item-two-line@2"
              label="Cargando tus avisos"
              min-height="136px"
            />
            <template v-else-if="prefs">
              <VAlert v-if="!prefs.capabilities.accountEligible" type="info" class="mb-4">
                Los avisos necesitan una cuenta con correo o Google, no una sesión de invitado.
                <VBtn variant="text" @click="auth.openDialog()">Cambiar de cuenta</VBtn>
              </VAlert>
              <fieldset v-else class="discount-alerts__channels">
                <legend class="text-subtitle-2 mb-1">¿Cómo te avisamos?</legend>

                <VSwitch
                  :model-value="prefs.email"
                  :disabled="!prefs.email && !emailReady"
                  hide-details
                  inset
                  data-cta="bankos-alerts-email"
                  @update:model-value="setChannel('email', !!$event)"
                >
                  <template #label>
                    <span>
                      Por correo
                      <span
                        v-if="prefs.capabilities.email"
                        class="d-block text-caption text-medium-emphasis"
                        >{{ prefs.capabilities.email }}</span
                      >
                    </span>
                  </template>
                </VSwitch>
                <p
                  v-if="prefs.capabilities.email && !prefs.capabilities.emailVerified"
                  class="text-caption mb-2"
                >
                  Tu correo todavía no está verificado.
                  <VBtn variant="text" size="small" :loading="verifying" @click="verifyEmail">
                    Mandarme el enlace
                  </VBtn>
                </p>
                <p v-else-if="!prefs.capabilities.emailAvailable" class="text-caption mb-2">
                  El correo no está disponible en este momento.
                </p>

                <VSwitch
                  :model-value="prefs.push"
                  :disabled="!prefs.push && pushBlocked"
                  hide-details
                  inset
                  data-cta="bankos-alerts-push"
                  @update:model-value="setChannel('push', !!$event)"
                >
                  <template #label>
                    <span>
                      Notificación en este dispositivo
                      <span class="d-block text-caption text-medium-emphasis">
                        Te avisa aunque no tengas la página abierta.
                      </span>
                    </span>
                  </template>
                </VSwitch>
                <p v-if="pushHint" class="text-caption mb-2">{{ pushHint }}</p>

                <!-- Where: the discount has to apply at a store in a chosen department. -->
                <VSelect
                  :model-value="prefs.alertDepartments ?? []"
                  :items="departmentOptions"
                  label="Departamentos"
                  hint="Sin elegir: todo Uruguay"
                  persistent-hint
                  multiple
                  chips
                  closable-chips
                  class="mt-4"
                  data-cta="bankos-alerts-departments"
                  @update:model-value="setDepartments"
                />
                <!-- Quiet save state instead of a spinner inside the switch: the switch already
                     moved, this only confirms it stuck. -->
                <p
                  class="discount-alerts__status text-caption text-medium-emphasis"
                  aria-live="polite"
                >
                  <template v-if="savingCount">Guardando…</template>
                  <template v-else-if="saved">
                    <VIcon size="x-small" color="success" class="mr-1">mdi-check</VIcon>{{ saved }}
                  </template>
                </p>
              </fieldset>
            </template>
          </template>

          <VAlert v-if="error" type="error" class="mt-4" role="alert">{{ error }}</VAlert>
        </VCardText>
        <VCardActions>
          <VSpacer />
          <VBtn variant="text" @click="open = false">Listo</VBtn>
        </VCardActions>
      </VCard>
    </VDialog>
  </div>
</template>

<script setup lang="ts">
import { UY_DEPARTMENT_NAMES, sanitizeAlertDepartments } from '~/utils/alertDepartments'
import { listInSpanish } from '~/utils/casaCoverage'
import { BANKOS_CARD_BY_ID } from '~/utils/bankos'
import { joinNames } from '~/utils/bankosHub'
import { emailDomainSuggestion } from '~/utils/emailTypo'
import {
  createProofSession,
  isBotCheckError,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'

const props = defineProps<{
  /** How many cards the visitor has marked: alerts follow their issuers. */
  cardCount: number
  /** The marked card ids: a guest alert (no account) is for exactly these. */
  cards?: readonly string[]
}>()

/**
 * Las tarjetas del aviso, con nombre: el diálogo decía «tus tarjetas» sin decir cuáles, y quien
 * miraba las de un enlace o las de la ficha de un banco no sabía para cuáles se anotaba
 * (21/12/2026).
 */
const cardNames = computed(() =>
  joinNames(
    (props.cards ?? []).map(id => BANKOS_CARD_BY_ID[id]?.name).filter((n): n is string => !!n)
  )
)

interface Prefs {
  email: boolean
  push: boolean
  cards: number
  /** Departments the alerts are limited to; empty = all of Uruguay. */
  alertDepartments?: string[]
  capabilities: {
    accountEligible: boolean
    email: string | null
    emailAvailable: boolean
    emailVerified: boolean
    pushAvailable: boolean
    pushRegistered: boolean
  }
}

const auth = useAuthStore()
const { enablePush, getPushSupport } = usePushNotifications()
const headingId = useId()
// Focus lands on the title when the dialog opens (as in RentalAlertDialog): left on the overlay it
// drew a focus ring around the whole card.
const heading = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const triggerId = useId()
const open = ref(false)
// Atrás (botón o gesto del celular) cierra el diálogo en vez de salir de la página.
useOverlayHistory(open)
const prefs = ref<Prefs | null>(null)
const loading = ref(false)
/** Writes in flight. Never disables a control: each field's writes queue in order. */
const savingCount = ref(0)
type Field = 'email' | 'push' | 'alertDepartments'
const queues: Record<Field, Promise<unknown>> = {
  email: Promise.resolve(),
  push: Promise.resolve(),
  alertDepartments: Promise.resolve(),
}
const latest: Record<Field, number> = { email: 0, push: 0, alertDepartments: 0 }
const departmentOptions = [...UY_DEPARTMENT_NAMES]
const verifying = ref(false)
const error = ref('')
const saved = ref('')
const support = ref<Awaited<ReturnType<typeof getPushSupport>> | null>(null)
const needsInstall = ref(false)

const active = computed(() => Boolean(prefs.value && (prefs.value.email || prefs.value.push)))
const activeLabel = computed(() => {
  if (!prefs.value) return ''
  const channels = [prefs.value.email && 'correo', prefs.value.push && 'notificación'].filter(
    Boolean
  )
  return channels.length ? `Te avisamos por ${channels.join(' y ')}.` : ''
})
const emailReady = computed(() =>
  Boolean(
    prefs.value?.capabilities.email &&
    prefs.value.capabilities.emailAvailable &&
    prefs.value.capabilities.emailVerified
  )
)
const pushBlocked = computed(
  () =>
    !prefs.value?.capabilities.pushAvailable ||
    support.value?.permission === 'denied' ||
    (support.value !== null && !support.value.supported)
)
const pushHint = computed(() => {
  if (!prefs.value || prefs.value.push) return ''
  if (!prefs.value.capabilities.pushAvailable) return 'Las notificaciones no están disponibles.'
  if (support.value?.permission === 'denied')
    return 'El navegador tiene bloqueadas las notificaciones de este sitio: habilitalas en la configuración del sitio y volvé a intentar.'
  if (support.value && !support.value.supported)
    return needsInstall.value
      ? 'En iPhone las notificaciones funcionan con el sitio instalado: Compartir → «Agregar a inicio», y activalas desde ahí.'
      : 'Este navegador no admite notificaciones. Probá con el correo.'
  return ''
})

const ERRORS: Record<string, string> = {
  auth_required: 'Tu sesión venció: volvé a entrar.',
  account_required: 'Los avisos necesitan una cuenta con correo o Google.',
  email_unverified: 'Verificá tu correo para recibir los avisos ahí.',
  email_unavailable: 'El correo no está disponible en este momento.',
  push_unavailable: 'Las notificaciones no están disponibles.',
  push_not_registered: 'No pudimos registrar este dispositivo. Probá de nuevo.',
}

function errorCode(cause: unknown): string {
  const c = cause as { data?: { data?: { code?: string }; code?: string; statusMessage?: string } }
  return c?.data?.data?.code || c?.data?.code || c?.data?.statusMessage || ''
}

type PrefsBody = { email?: boolean; push?: boolean; alertDepartments?: string[] }

async function call(method: 'GET' | 'PUT', body?: PrefsBody): Promise<Prefs> {
  const token = await auth.getToken()
  if (!token) throw Object.assign(new Error('auth'), { data: { code: 'auth_required' } })
  return $fetch<Prefs>('/api/me/bankos-alerts', {
    method,
    body,
    headers: { Authorization: `Bearer ${token}` },
  })
}

async function load() {
  if (!auth.user) {
    prefs.value = null
    return
  }
  loading.value = true
  try {
    needsInstall.value =
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
      !window.matchMedia('(display-mode: standalone)').matches
    // The switches show as soon as the account answers: the push check registers the service
    // worker and can take seconds on a phone, and it only decides the push hint.
    void getPushSupport()
      .then(value => (support.value = value))
      .catch(() => {})
    prefs.value = await call('GET')
  } catch (cause) {
    error.value = ERRORS[errorCode(cause)] || 'No pudimos leer tus avisos. Probá de nuevo.'
  } finally {
    loading.value = false
  }
}

/**
 * Optimistic: the switch moves at once, the write queues behind the channel's previous one, and
 * only the answer to the LAST tap decides what stays on screen. A failure puts the switch back.
 */
async function setChannel(channel: 'email' | 'push', value: boolean) {
  if (!prefs.value) return
  error.value = ''
  saved.value = ''
  const before = prefs.value[channel]
  prefs.value = { ...prefs.value, [channel]: value }
  const ticket = ++latest[channel]

  // The permission prompt must come straight from the tap (iOS drops it after an await of ours).
  if (channel === 'push' && value) {
    let state: Awaited<ReturnType<typeof enablePush>> | 'error'
    try {
      state = await enablePush()
    } catch {
      state = 'error'
    }
    if (state !== 'granted') {
      if (ticket === latest[channel] && prefs.value) prefs.value = { ...prefs.value, push: before }
      support.value = await getPushSupport().catch(() => support.value)
      error.value =
        state === 'denied'
          ? 'El navegador bloqueó las notificaciones. Habilitalas en la configuración del sitio y probá de nuevo.'
          : state === 'error'
            ? 'No pudimos registrar este dispositivo. Probá de nuevo.'
            : needsInstall.value
              ? 'En iPhone, instalá el sitio (Compartir → «Agregar a inicio») para recibir notificaciones.'
              : 'Este navegador no admite notificaciones. Probá con el correo.'
      return
    }
  }

  try {
    const stored = await write(channel, { [channel]: value })
    if (ticket !== latest[channel]) return
    prefs.value = stored
    if (stored[channel] !== value) {
      error.value = 'No se guardó el cambio. Probá de nuevo.'
      return
    }
    saved.value = value
      ? channel === 'email'
        ? `Te escribimos a ${stored.capabilities.email}.`
        : 'Te avisamos en este dispositivo.'
      : channel === 'email'
        ? 'Sin correos.'
        : 'Sin notificaciones.'
  } catch (cause) {
    if (ticket !== latest[channel]) return
    if (prefs.value) prefs.value = { ...prefs.value, [channel]: before }
    error.value = ERRORS[errorCode(cause)] || 'No pudimos guardar el cambio. Probá de nuevo.'
  }
}

/** One PUT, queued behind the previous write of the same field so they land in order. */
async function write(field: Field, body: PrefsBody): Promise<Prefs> {
  savingCount.value++
  const request = queues[field].then(() => call('PUT', body))
  queues[field] = request.catch(() => {})
  try {
    return await request
  } finally {
    savingCount.value--
  }
}

/** Same optimistic flow as the switches: the chips change at once, a failure puts them back. */
async function setDepartments(value: unknown) {
  if (!prefs.value) return
  error.value = ''
  saved.value = ''
  const chosen = sanitizeAlertDepartments(value)
  const before = prefs.value.alertDepartments ?? []
  prefs.value = { ...prefs.value, alertDepartments: chosen }
  const ticket = ++latest.alertDepartments
  try {
    const stored = await write('alertDepartments', { alertDepartments: chosen })
    if (ticket !== latest.alertDepartments) return
    prefs.value = stored
    const kept = stored.alertDepartments ?? []
    if (kept.join('|') !== chosen.join('|')) {
      error.value = 'No se guardó el cambio. Probá de nuevo.'
      return
    }
    saved.value = kept.length
      ? `Sólo descuentos en ${listInSpanish(kept)}.`
      : 'Descuentos de todo Uruguay.'
  } catch (cause) {
    if (ticket !== latest.alertDepartments) return
    if (prefs.value) prefs.value = { ...prefs.value, alertDepartments: before }
    error.value = ERRORS[errorCode(cause)] || 'No pudimos guardar el cambio. Probá de nuevo.'
  }
}

async function verifyEmail() {
  verifying.value = true
  error.value = ''
  try {
    if (await auth.verifyEmail())
      saved.value = 'Te mandamos el enlace. Cuando lo abras, volvé y activá el correo.'
    else error.value = 'No pudimos mandar el enlace. Probá de nuevo.'
  } catch {
    error.value = 'No pudimos mandar el enlace. Probá de nuevo.'
  } finally {
    verifying.value = false
  }
}

function restoreFocus() {
  if (auth.dialogOpen) return
  document.getElementById(triggerId)?.focus({ preventScroll: true })
}

watch(open, value => {
  if (!value) return
  error.value = ''
  saved.value = ''
  // A verification link opened in another tab changes the account: re-read it on every open.
  // The server reads the address status from Firebase itself, so the read does not wait for the
  // client's refresh; what was already loaded stays on screen while it revalidates.
  if (auth.user) void auth.refreshUser().catch(() => {})
  void load()
})
// Logging in from the dialog (it stays open under the login one): show the channels right away.
watch(
  () => auth.user?.uid,
  uid => {
    if (uid) void load()
    else prefs.value = null
  }
)
onMounted(() => {
  if (auth.user) void load()
})

// --- Sin cuenta: correo con doble confirmación -----------------------------------------------
// The proof of work starts when the visitor enters the form (focusin), as in GuestRateAlert, so it
// is solved by the time the address is typed.
const guestEmail = ref('')
const guestWebsite = ref('')
const guestDepartments = ref<string[]>([])
const guestState = ref<'idle' | 'sending' | 'sent'>('idle')
const guestSentTo = ref('')
const guestError = ref('')
// «juan@gmail.con» pasa la validación de forma y la confirmación no llega nunca: se sugiere.
const guestSuggestion = computed(() => emailDomainSuggestion(guestEmail.value))
function useSuggestion() {
  if (guestSuggestion.value) guestEmail.value = guestSuggestion.value
}
const proofAbort = new AbortController()
onBeforeUnmount(() => proofAbort.abort())
const proof = createProofSession(
  () => $fetch<PowChallenge>('/api/pow/challenge'),
  proofAbort.signal
)

function prepareProof() {
  if (guestState.value === 'idle') proof.prepare()
}

function postGuest(pow: PowSolution) {
  return $fetch('/api/bankos-alerts/subscribe', {
    method: 'POST',
    body: {
      email: guestEmail.value,
      cards: [...(props.cards ?? [])],
      alertDepartments: sanitizeAlertDepartments(guestDepartments.value),
      website: guestWebsite.value,
      pow,
    },
  })
}

async function submitGuest() {
  if (guestState.value !== 'idle') return
  guestError.value = ''
  if (!props.cards?.length) {
    guestError.value = 'Primero marcá tus tarjetas en la lista de arriba.'
    return
  }
  // The real check is the server's; this only catches an empty field or one without an @.
  const address = guestEmail.value.trim()
  const at = address.indexOf('@')
  if (!(at > 0 && address.indexOf('.', at) > at + 1 && !/\s/.test(address))) {
    guestError.value = 'Revisá el correo: falta algo.'
    return
  }
  guestState.value = 'sending'
  try {
    await proof.send(postGuest)
    guestSentTo.value = address
    guestState.value = 'sent'
  } catch (cause) {
    const status = (cause as { statusCode?: number })?.statusCode
    guestError.value = isBotCheckError(cause)
      ? 'No pudimos comprobar el envío. Probá de nuevo.'
      : status === 400
        ? 'Revisá el correo: falta algo.'
        : status === 429
          ? 'Demasiados intentos seguidos. Esperá un minuto y probá de nuevo.'
          : 'No pudimos mandar el correo ahora. Probá de nuevo en un rato.'
    proof.reset()
    guestState.value = 'idle'
  }
}
// New cards after a sent request: let the visitor ask again for the new set.
watch(
  () => (props.cards ?? []).join('|'),
  () => {
    if (guestState.value === 'sent') guestState.value = 'idle'
  }
)
</script>

<style scoped>
.discount-alerts__status {
  min-height: 1.5em;
  margin: 8px 0 0;
}
.discount-alerts__guest {
  display: grid;
  gap: 12px;
}
.discount-alerts__trap {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
.discount-alerts__channels {
  border: 0;
  margin: 0;
  padding: 0;
  min-inline-size: 0;
}
</style>
