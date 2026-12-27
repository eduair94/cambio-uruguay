<!--
  «¿Cuánto pagás de seguro?»: ninguna compañía publica una tarifa por modelo, así que el único precio
  por modelo posible es el que cuentan los lectores. Anónimo, una respuesta por navegador, modelo y
  cobertura; el rango se muestra recién con cinco (utils/carOwnership.ts).

  Los campos son los de la solicitud de seguro de auto del BSE (formulario 1549) que mueven la prima:
  cobertura, deducible, compañía, departamento y forma de pago. Nunca se pide nada de la persona (cédula,
  nacimiento, nombre, correo ni teléfono). En cuotas se pide igual el total del año.

  Contra bots, la misma prueba de trabajo que la alerta sin cuenta (utils/proofOfWork.ts): arranca al
  entrar al formulario, así que al enviar ya está resuelta.
-->
<template>
  <section
    :id="CAR_INSURANCE_ANSWER_ANCHOR"
    class="car-insurance"
    data-testid="car-insurance-answer"
  >
    <h3 class="text-subtitle-1 font-weight-bold mb-1">
      ¿Cuánto pagás de seguro por un {{ car.model }}?
    </h3>
    <BulletList v-if="summary.length" class="text-body-2 mb-3" data-testid="car-insurance-summary">
      <li v-for="item in summary" :key="item.cover">{{ carInsuranceSummaryLine(item) }}</li>
    </BulletList>
    <p class="text-body-2 text-medium-emphasis mb-3">
      Nadie publica el precio por modelo. Si tenés uno, contá el tuyo: es anónimo, y con
      {{ CAR_INSURANCE_MIN_ANSWERS }} respuestas mostramos el rango.
    </p>

    <VAlert
      v-if="state === 'sent'"
      type="success"
      density="compact"
      data-testid="car-insurance-sent"
    >
      Gracias, quedó guardado.
    </VAlert>
    <template v-else>
      <VBtn v-if="!open" variant="outlined" data-testid="car-insurance-open" @click="open = true">
        Contar lo que pago
      </VBtn>
      <form
        v-else
        class="car-insurance__form"
        data-testid="car-insurance-form"
        @focusin="prepare"
        @submit.prevent="send"
      >
        <VSelect v-model="draft.cover" :items="coverItems" label="Cobertura" hide-details />
        <VSelect
          v-model="draft.deductible"
          :items="deductibleItems"
          label="Deducible"
          data-testid="car-insurance-deductible"
          :error-messages="messageFor('deductible')"
          hide-details="auto"
        />
        <VSelect
          v-model="draft.insurer"
          :items="[...CAR_INSURERS]"
          label="Compañía"
          :error-messages="messageFor('insurer')"
          hide-details="auto"
        />
        <VSelect
          v-model="draft.department"
          :items="[...CAR_DEPARTMENTS]"
          label="Departamento"
          data-testid="car-insurance-department"
          :error-messages="messageFor('department')"
          hide-details="auto"
        />
        <VSelect
          v-model="draft.payment"
          :items="paymentItems"
          label="Cómo lo pagás"
          data-testid="car-insurance-payment"
          :error-messages="messageFor('payment')"
          hide-details="auto"
        />
        <VTextField
          v-model="draft.annualUyu"
          :label="
            draft.payment === 'cuotas'
              ? 'Total del año, sumando las cuotas'
              : 'Cuánto pagás por año, en pesos'
          "
          inputmode="numeric"
          placeholder="Por ejemplo, 35.000"
          data-testid="car-insurance-amount"
          :error-messages="messageFor('amount')"
          hide-details="auto"
        />
        <!-- Trampa para bots: una persona no lo ve. -->
        <input
          v-model="draft.website"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
          aria-hidden="true"
          class="car-insurance__trap"
        />
        <VAlert
          v-if="failure"
          type="error"
          density="compact"
          class="car-insurance__failure"
          data-testid="car-insurance-error"
        >
          {{ failure }}
        </VAlert>
        <VBtn type="submit" color="primary" :loading="state === 'sending'">Enviar mi precio</VBtn>
      </form>
    </template>
  </section>
</template>

<script setup lang="ts">
import { anonymousClientId } from '~/utils/anonymousClientId'
import {
  CAR_INSURANCE_ANSWER_ANCHOR,
  CAR_INSURANCE_COVER_LABELS,
  CAR_INSURANCE_COVERS,
  CAR_INSURANCE_DEDUCTIBLE_LABELS,
  CAR_INSURANCE_DEDUCTIBLES,
  CAR_INSURANCE_MIN_ANSWERS,
  CAR_INSURANCE_PAYMENT_LABELS,
  CAR_INSURANCE_PAYMENTS,
  CAR_INSURERS,
  carInsuranceAnswerFieldErrors,
  carInsuranceAnswerMessage,
  carInsuranceAnswerOf,
  carInsuranceSummaryLine,
  type CarInsuranceAnswerError,
  type CarInsuranceCover,
  type CarInsuranceDeductible,
  type CarInsurancePayment,
  type CarInsuranceSummary,
} from '~/utils/carOwnership'
import { CAR_DEPARTMENTS } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'
import {
  createProofSession,
  isBotCheckError,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'

const props = defineProps<{ car: PublicCarListing }>()
const track = useTrack()
const route = useRoute()

const open = ref(false)
const state = ref<'idle' | 'sending' | 'sent'>('idle')
/** Se marcan los campos recién al enviar; después, cada uno deja de marcarse apenas se corrige. */
const checked = ref(false)
/** Lo que falló del lado del sitio (red, prueba contra bots, límite). */
const failure = ref('')
const draft = reactive({
  cover: 'total' as CarInsuranceCover,
  deductible: null as CarInsuranceDeductible | null,
  insurer: null as string | null,
  // El departamento del aviso de partida: casi siempre es donde se asegura.
  department: CAR_DEPARTMENTS.find(item => item === props.car.department) ?? null,
  payment: null as CarInsurancePayment | null,
  annualUyu: '',
  website: '',
})
const coverItems = CAR_INSURANCE_COVERS.map(value => ({
  title: CAR_INSURANCE_COVER_LABELS[value],
  value,
}))
const deductibleItems = CAR_INSURANCE_DEDUCTIBLES.map(value => ({
  title: CAR_INSURANCE_DEDUCTIBLE_LABELS[value],
  value,
}))
const paymentItems = CAR_INSURANCE_PAYMENTS.map(value => ({
  title: CAR_INSURANCE_PAYMENT_LABELS[value],
  value,
}))
/** Los errores que son de un campo del formulario; los demás (modelo, año, id) son del sitio. */
const FIELD_ERRORS: readonly CarInsuranceAnswerError[] = [
  'deductible',
  'insurer',
  'department',
  'payment',
  'amount',
]
const fieldErrors = computed(() => carInsuranceAnswerFieldErrors(draft, CAR_DEPARTMENTS))
const messageFor = (field: CarInsuranceAnswerError): string | undefined =>
  checked.value && fieldErrors.value.includes(field)
    ? carInsuranceAnswerMessage(field, draft.payment)
    : undefined

// Se pide desde el navegador: es un agregado chico que no tiene que frenar la ficha.
const summary = ref<CarInsuranceSummary[]>([])
onMounted(async () => {
  // Llegó desde «¿Ya lo aseguraste?» del panel del costo: el formulario ya abierto.
  if (route.hash === `#${CAR_INSURANCE_ANSWER_ANCHOR}`) open.value = true
  summary.value = await $fetch<{ items: CarInsuranceSummary[] }>('/api/cars/seguro', {
    query: { modelo: props.car.marketSlug },
    retry: 0,
  })
    .then(response => response.items ?? [])
    .catch(() => [])
})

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
  const body = {
    ...fields,
    marketSlug: props.car.marketSlug,
    year: props.car.year,
    clientId: anonymousClientId('cu-car-insurance-client'),
  }
  // La misma validación que el servidor: lo que pasa acá pasa allá.
  const answer = carInsuranceAnswerOf(body, CAR_DEPARTMENTS, new Date().getFullYear())
  if ('error' in answer) {
    if (FIELD_ERRORS.includes(answer.error)) checked.value = true
    else failure.value = carInsuranceAnswerMessage(answer.error, null)
    return
  }
  state.value = 'sending'
  try {
    await pow.send((solution: PowSolution) =>
      $fetch('/api/cars/seguro', {
        method: 'POST',
        body: { ...answer, website, pow: solution },
      })
    )
    state.value = 'sent'
    track('car_insurance_answer', { cover: answer.cover, payment: answer.payment })
  } catch (error) {
    pow.reset()
    state.value = 'idle'
    failure.value = isBotCheckError(error)
      ? 'No pudimos comprobar que no sos un robot. Probá de nuevo.'
      : 'No se pudo enviar. Probá de nuevo en un rato.'
  }
}
</script>

<style scoped>
.car-insurance {
  scroll-margin-top: 80px;
}
.car-insurance__form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
  align-items: start;
  position: relative;
}
.car-insurance__failure {
  grid-column: 1 / -1;
}
.car-insurance__trap {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
