<!--
  «Quiero que automotoras me hagan una oferta», debajo de lo que pagaría una automotora en el tasador.
  El pedido SÓLO SE GUARDA y le avisa al sitio: todavía no se le manda a ninguna automotora
  (utils/carSellRequest.ts), y el formulario lo dice antes de pedir el teléfono.
-->
<template>
  <section class="car-sell" data-testid="car-sell-request">
    <h3 class="text-subtitle-1 font-weight-bold mb-1">
      ¿Querés que automotoras te hagan una oferta?
    </h3>
    <VAlert
      v-if="state === 'sent'"
      type="success"
      variant="tonal"
      density="compact"
      data-testid="car-sell-request-sent"
    >
      Guardamos tu pedido. Todavía no se lo mandamos a ninguna automotora: te escribimos cuando el
      servicio arranque, y si para entonces ya lo vendiste, nos decís y lo borramos.
    </VAlert>
    <template v-else>
      <p class="text-body-2 mb-3">
        Estamos armando un servicio para que varias automotoras te hagan una oferta por tu auto a la
        vez. <strong>Todavía no arrancó</strong>: si dejás tus datos, los guardamos para contactarte
        cuando esté, y recién entonces se los pasamos a las automotoras que acepten hacerte una
        oferta. No se publican ni se venden a nadie más.
      </p>
      <form class="car-sell__form" novalidate @submit.prevent="send" @focusin="prepare">
        <VTextField
          v-model="draft.name"
          label="Tu nombre"
          autocomplete="name"
          :error-messages="messageFor('name')"
          hide-details="auto"
        />
        <VTextField
          v-model="draft.phone"
          label="Celular"
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          placeholder="099 123 456"
          data-testid="car-sell-request-phone"
          :error-messages="messageFor('phone')"
          hide-details="auto"
        />
        <VTextField
          v-model="draft.email"
          label="Correo (opcional)"
          type="email"
          autocomplete="email"
          :error-messages="messageFor('email')"
          hide-details="auto"
        />
        <VSelect
          v-model="draft.department"
          :items="[...CAR_DEPARTMENTS]"
          label="Dónde está el auto"
          :error-messages="messageFor('department')"
          hide-details="auto"
        />
        <VTextField
          v-model="draft.expectedUsd"
          label="Cuánto esperás recibir, en dólares (opcional)"
          inputmode="numeric"
          :error-messages="messageFor('expected')"
          hide-details="auto"
        />
        <VTextarea
          v-model="draft.notes"
          label="Algo que convenga saber (opcional)"
          rows="2"
          auto-grow
          counter="600"
          class="car-sell__wide"
          :error-messages="messageFor('notes')"
          hide-details="auto"
        />
        <VCheckbox
          v-model="draft.consent"
          class="car-sell__wide"
          density="compact"
          :error-messages="messageFor('consent')"
          hide-details="auto"
          label="Acepto que guarden estos datos para contactarme por la venta de mi auto y pasárselos a automotoras cuando el servicio arranque."
        />
        <!-- Trampa para bots: una persona no lo ve. -->
        <input
          v-model="draft.website"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
          aria-hidden="true"
          class="car-sell__trap"
        />
        <VAlert v-if="failure" type="error" density="compact" class="car-sell__wide">
          {{ failure }}
        </VAlert>
        <div class="car-sell__wide">
          <VBtn type="submit" color="primary" :loading="state === 'sending'">
            Guardar mi pedido
          </VBtn>
        </div>
      </form>
    </template>
  </section>
</template>

<script setup lang="ts">
import { CAR_DEPARTMENTS } from '~/utils/cars'
import {
  CAR_SELL_REQUEST_FIELD_ERRORS,
  CAR_SELL_REQUEST_PATH,
  carSellRequestMessage,
  carSellRequestOf,
  type CarSellRequestError,
} from '~/utils/carSellRequest'
import {
  createProofSession,
  isBotCheckError,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'

const props = defineProps<{
  marketSlug: string
  year: number
  km: number | null
  /** La clave de versión del tasador, si eligió una. */
  version: string
  /** Lo que escribió como precio en el tasador: el punto de partida de lo que espera. */
  expectedUsd: number | null
}>()
const track = useTrack()

const state = ref<'idle' | 'sending' | 'sent'>('idle')
const failure = ref('')
/** El primer campo que no cierra; se marca recién al enviar. */
const invalid = ref<CarSellRequestError | null>(null)
const draft = reactive({
  name: '',
  phone: '',
  email: '',
  department: null as string | null,
  expectedUsd: props.expectedUsd === null ? '' : String(props.expectedUsd),
  notes: '',
  consent: false,
  website: '',
})
useAccountEmail(toRef(draft, 'email'))
const messageFor = (field: CarSellRequestError): string | undefined =>
  invalid.value === field ? carSellRequestMessage(field) : undefined

const abort = new AbortController()
onBeforeUnmount(() => abort.abort())
const pow = createProofSession(() => $fetch<PowChallenge>('/api/pow/challenge'), abort.signal)
function prepare() {
  if (state.value === 'idle') pow.prepare()
}

async function send() {
  if (state.value !== 'idle') return
  failure.value = ''
  const { website, ...fields } = draft
  // La misma validación que el servidor: lo que pasa acá pasa allá.
  const result = carSellRequestOf({
    ...fields,
    marketSlug: props.marketSlug,
    year: props.year,
    km: props.km,
    version: props.version,
  })
  if ('error' in result) {
    if (CAR_SELL_REQUEST_FIELD_ERRORS.includes(result.error)) invalid.value = result.error
    else failure.value = carSellRequestMessage(result.error)
    return
  }
  invalid.value = null
  state.value = 'sending'
  try {
    await pow.send((solution: PowSolution) =>
      $fetch(CAR_SELL_REQUEST_PATH, {
        method: 'POST',
        body: { ...result.request, website, pow: solution },
      })
    )
    state.value = 'sent'
    track('car_sell_request', { model: props.marketSlug })
  } catch (error) {
    pow.reset()
    state.value = 'idle'
    failure.value = isBotCheckError(error)
      ? 'No pudimos comprobar que no sos un robot. Probá de nuevo.'
      : 'No se pudo guardar. Probá de nuevo en un rato.'
  }
}

watch(
  () => [draft.name, draft.phone, draft.email, draft.department, draft.expectedUsd, draft.consent],
  () => {
    if (invalid.value) {
      const result = carSellRequestOf({
        ...draft,
        marketSlug: props.marketSlug,
        year: props.year,
        km: props.km,
        version: props.version,
      })
      invalid.value = 'error' in result ? result.error : null
    }
  }
)
</script>

<style scoped>
.car-sell__form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
  align-items: start;
  position: relative;
}
.car-sell__wide {
  grid-column: 1 / -1;
}
.car-sell__trap {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
