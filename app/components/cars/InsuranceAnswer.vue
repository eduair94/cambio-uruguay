<!--
  «¿Cuánto pagás de seguro?»: ninguna compañía publica una tarifa por modelo, así que el único precio
  por modelo posible es el que cuentan los lectores. Anónimo, una respuesta por navegador, modelo y
  cobertura; el rango se muestra recién con cinco (utils/carOwnership.ts).
-->
<template>
  <section class="car-insurance" data-testid="car-insurance-answer">
    <h3 class="text-subtitle-1 font-weight-bold mb-1">
      ¿Cuánto pagás de seguro por un {{ car.model }}?
    </h3>
    <ul v-if="summary.length" class="text-body-2 pl-5 mb-3" data-testid="car-insurance-summary">
      <li v-for="item in summary" :key="item.cover">
        {{ CAR_INSURANCE_COVER_LABELS[item.cover] }}: la mitad de {{ item.n }} dueños paga entre
        {{ formatCarUyu(item.p25) }} y {{ formatCarUyu(item.p75) }} por año.
      </li>
    </ul>
    <p class="text-body-2 text-medium-emphasis mb-3">
      Nadie publica el precio por modelo. Si tenés uno, contá el tuyo: es anónimo, y con
      {{ CAR_INSURANCE_MIN_ANSWERS }} respuestas mostramos el rango.
    </p>

    <VAlert v-if="state === 'sent'" type="success" variant="outlined" density="compact">
      Gracias, quedó guardado.
    </VAlert>
    <template v-else>
      <VBtn v-if="!open" variant="outlined" data-testid="car-insurance-open" @click="open = true">
        Contar lo que pago
      </VBtn>
      <form v-else class="car-insurance__form" @submit.prevent="send">
        <VSelect v-model="draft.cover" :items="coverItems" label="Cobertura" hide-details />
        <VSelect v-model="draft.insurer" :items="[...CAR_INSURERS]" label="Compañía" hide-details />
        <VSelect
          v-model="draft.department"
          :items="[...CAR_DEPARTMENTS]"
          label="Departamento (opcional)"
          clearable
          hide-details
        />
        <VTextField
          v-model="draft.annualUyu"
          label="Cuánto pagás por año, en pesos"
          inputmode="numeric"
          placeholder="Por ejemplo, 35.000"
          :error-messages="error"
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
        <VBtn type="submit" color="primary" :loading="state === 'sending'">Enviar mi precio</VBtn>
      </form>
    </template>
  </section>
</template>

<script setup lang="ts">
import { anonymousClientId } from '~/utils/anonymousClientId'
import {
  CAR_INSURANCE_COVER_LABELS,
  CAR_INSURANCE_COVERS,
  CAR_INSURANCE_MIN_ANSWERS,
  CAR_INSURANCE_RANGE,
  CAR_INSURERS,
  carParseUyu,
  formatCarUyu,
  type CarInsuranceCover,
  type CarInsuranceSummary,
} from '~/utils/carOwnership'
import { CAR_DEPARTMENTS } from '~/utils/cars'
import type { PublicCarListing } from '~/utils/carsPublic'

const props = defineProps<{ car: PublicCarListing }>()
const track = useTrack()

const open = ref(false)
const state = ref<'idle' | 'sending' | 'sent'>('idle')
const error = ref('')
const draft = reactive({
  cover: 'total' as CarInsuranceCover,
  insurer: null as string | null,
  department: props.car.department as string | null,
  annualUyu: '',
  website: '',
})
const coverItems = CAR_INSURANCE_COVERS.map(value => ({
  title: CAR_INSURANCE_COVER_LABELS[value],
  value,
}))

// Se pide desde el navegador: es un agregado chico que no tiene que frenar la ficha.
const summary = ref<CarInsuranceSummary[]>([])
onMounted(async () => {
  summary.value = await $fetch<{ items: CarInsuranceSummary[] }>('/api/cars/seguro', {
    query: { modelo: props.car.marketSlug },
    retry: 0,
  })
    .then(response => response.items ?? [])
    .catch(() => [])
})

async function send() {
  const annualUyu = carParseUyu(draft.annualUyu)
  if (!draft.insurer) {
    error.value = 'Elegí la compañía.'
    return
  }
  if (
    annualUyu === null ||
    annualUyu < CAR_INSURANCE_RANGE.min ||
    annualUyu > CAR_INSURANCE_RANGE.max
  ) {
    error.value = `Escribí el total del año, entre ${formatCarUyu(CAR_INSURANCE_RANGE.min)} y ${formatCarUyu(CAR_INSURANCE_RANGE.max)}.`
    return
  }
  error.value = ''
  state.value = 'sending'
  try {
    await $fetch('/api/cars/seguro', {
      method: 'POST',
      body: {
        ...draft,
        annualUyu,
        marketSlug: props.car.marketSlug,
        year: props.car.year,
        clientId: anonymousClientId('cu-car-insurance-client'),
      },
    })
    state.value = 'sent'
    track('car_insurance_answer', { cover: draft.cover })
  } catch {
    state.value = 'idle'
    error.value = 'No se pudo enviar. Probá de nuevo en un rato.'
  }
}
</script>

<style scoped>
.car-insurance__form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
  align-items: start;
  position: relative;
}
.car-insurance__trap {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}
</style>
