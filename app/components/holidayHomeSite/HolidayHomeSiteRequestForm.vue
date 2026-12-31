<!--
  Who wants a website for the home they rent leaves a contact here (/web-para-tu-casa-uruguay).
  Four fields, no account: `POST /api/web-para-tu-casa`, with the bot check of the other open forms.
-->
<template>
  <SurfaceCard>
    <VAlert
      v-if="state === 'sent'"
      type="success"
      variant="tonal"
      data-testid="holiday-home-site-sent"
    >
      Recibimos tu pedido. Te escribimos al contacto que dejaste.
    </VAlert>
    <form v-else class="site-request" novalidate @submit.prevent="send" @focusin="prepare">
      <VTextField
        v-model="draft.name"
        label="Tu nombre"
        autocomplete="name"
        placeholder="Ana Pérez"
        :error-messages="messageFor('name')"
        hide-details="auto"
      />
      <VTextField
        v-model="draft.contact"
        label="WhatsApp o correo"
        placeholder="099 123 456"
        data-testid="holiday-home-site-contact"
        :error-messages="messageFor('contact')"
        hide-details="auto"
      />
      <VTextField
        v-model="draft.place"
        label="Dónde queda la casa"
        placeholder="La Barra, Maldonado"
        :error-messages="messageFor('place')"
        hide-details="auto"
      />
      <VTextField
        v-model="draft.link"
        label="Enlace de tu aviso (opcional)"
        inputmode="url"
        placeholder="airbnb.com/rooms/…"
        :error-messages="messageFor('link')"
        hide-details="auto"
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
      <VAlert v-if="failure" type="error" density="compact" class="site-request__wide">
        {{ failure }}
      </VAlert>
      <div class="site-request__wide site-request__send">
        <VBtn type="submit" color="primary" :loading="state === 'sending'">Pedir mi web</VBtn>
        <p class="text-body-2 text-medium-emphasis">
          Usamos tus datos sólo para contestarte. Pedirla no te compromete a nada.
        </p>
      </div>
    </form>
  </SurfaceCard>
</template>

<script setup lang="ts">
import {
  HOLIDAY_HOME_SITE_REQUEST_MESSAGES,
  HOLIDAY_HOME_SITE_REQUEST_PATH,
  holidayHomeSiteRequestOf,
  type HolidayHomeSiteRequestError,
} from '~/utils/holidayHomeSite'
import {
  createProofSession,
  isBotCheckError,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'

const track = useTrack()
const state = ref<'idle' | 'sending' | 'sent'>('idle')
const failure = ref('')
/** The first field that is wrong, marked only once it was sent. */
const invalid = ref<HolidayHomeSiteRequestError | null>(null)
const draft = reactive({ name: '', contact: '', place: '', link: '', website: '' })
const messageFor = (field: HolidayHomeSiteRequestError): string | undefined =>
  invalid.value === field ? HOLIDAY_HOME_SITE_REQUEST_MESSAGES[field] : undefined

const abort = new AbortController()
onBeforeUnmount(() => abort.abort())
const pow = createProofSession(() => $fetch<PowChallenge>('/api/pow/challenge'), abort.signal)
function prepare() {
  if (state.value === 'idle') pow.prepare()
}

async function send() {
  if (state.value !== 'idle') return
  failure.value = ''
  const result = holidayHomeSiteRequestOf(draft)
  invalid.value = 'error' in result ? result.error : null
  if ('error' in result) return
  state.value = 'sending'
  try {
    await pow.send((solution: PowSolution) =>
      $fetch(HOLIDAY_HOME_SITE_REQUEST_PATH, {
        method: 'POST',
        body: { ...result.request, website: draft.website, pow: solution },
      })
    )
    state.value = 'sent'
    track('holiday_site_request')
  } catch (error) {
    pow.reset()
    state.value = 'idle'
    failure.value = isBotCheckError(error)
      ? 'No pudimos comprobar que no sos un robot. Probá de nuevo.'
      : 'No se pudo enviar. Probá de nuevo en un rato.'
  }
}

watch(draft, () => {
  if (!invalid.value) return
  const result = holidayHomeSiteRequestOf(draft)
  invalid.value = 'error' in result ? result.error : null
})
</script>

<style scoped>
.site-request {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(280px, 40%)), 1fr));
  gap: 12px;
  align-items: start;
  position: relative;
}
.site-request__wide {
  grid-column: 1 / -1;
}
.site-request__send {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
}
</style>
