<!--
  «Contá cuánto pagaste»: lo que dicen los lectores, sólo en agregados con cinco personas o más, y el
  formulario para sumar el propio. Sin nombre de clínica ni texto libre. Contra bots, lo mismo que los
  otros formularios anónimos del sitio (utils/proofOfWork.ts). `seed` trae las filas del presupuesto, y
  nunca las manda sola.
-->
<template>
  <div class="paid-report" data-testid="dental-paid">
    <FactTable
      v-if="items.length"
      :headers="HEADERS"
      :items="items"
      caption="Lo que pagaron los lectores"
      data-testid="dental-paid-summary"
    >
      <template #item.treatment="{ item }">
        <span class="font-weight-medium">{{ dentalTreatment(item.treatment)?.label }}</span>
      </template>
      <template #item.place="{ item }">{{ DENTAL_PLACE_LABELS[item.place] }}</template>
      <template #item.median="{ item }">
        <strong>{{ dentalMoney(item.median, item.currency) }}</strong>
      </template>
      <template #item.p25="{ item }">
        <span>{{ dentalMoney(item.p25, item.currency) }}</span> a
        <span>{{ dentalMoney(item.p75, item.currency) }}</span>
      </template>
    </FactTable>
    <p class="mb-0">
      Mostramos un precio cuando lo contaron
      <strong>{{ DENTAL_MIN_REPORTS }}</strong> personas distintas.
      <template v-if="!items.length">Todavía no llegamos en ningún tratamiento.</template>
      <template v-else>Los tratamientos que no están en la tabla todavía no llegaron.</template>
    </p>

    <VAlert v-if="state === 'sent'" type="success" density="compact" data-testid="dental-paid-sent">
      Gracias, quedó guardado. Si te equivocaste, mandalo de nuevo con el mismo mes y lo corregimos.
    </VAlert>
    <VBtn
      v-if="!open"
      variant="outlined"
      class="paid-report__button"
      data-testid="dental-paid-open"
      @click="start"
    >
      {{ state === 'sent' ? 'Contar otro precio' : 'Contar cuánto pagué' }}
    </VBtn>
    <form
      v-else
      ref="form"
      class="paid-report__form"
      novalidate
      data-testid="dental-paid-form"
      @focusin="prepare"
      @submit.prevent="send"
    >
      <DentistPriceRows v-model="draft.rows" :checked="checked" />
      <div class="paid-report__fields">
        <VSelect
          v-model="draft.place"
          :items="PLACE_ITEMS"
          label="Dónde te atendiste"
          :error-messages="errorFor('place', 'Elegí dónde')"
          hide-details="auto"
        />
        <VSelect
          v-model="draft.department"
          :items="DEPARTMENT_ITEMS"
          label="Departamento"
          :error-messages="errorFor('department', 'Elegí el departamento')"
          hide-details="auto"
        />
        <VSelect
          v-model="draft.month"
          :items="monthItems"
          label="Cuándo pagaste"
          :error-messages="errorFor('month', 'Elegí el mes')"
          hide-details="auto"
        />
      </div>
      <!-- Trampa para bots: una persona no lo ve. -->
      <label class="cu-honeypot" aria-hidden="true">
        Sitio web
        <input
          v-model="draft.website"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
        />
      </label>
      <VAlert v-if="failure" type="error" density="compact" data-testid="dental-paid-error">
        {{ failure }}
      </VAlert>
      <p class="text-body-2 text-medium-emphasis mb-0">
        Es anónimo. No guardamos tu nombre, tu dirección IP ni la clínica. No escribas el precio de
        un presupuesto que no pagaste.
      </p>
      <VBtn
        type="submit"
        color="primary"
        class="paid-report__button"
        :loading="state === 'sending'"
        data-testid="dental-paid-send"
      >
        Enviar lo que pagué
      </VBtn>
    </form>
  </div>
</template>

<script setup lang="ts">
import {
  DENTAL_MIN_REPORTS,
  DENTAL_PLACE_LABELS,
  DENTAL_PLACES,
  dentalMoney,
  dentalReportMonths,
  dentalReportsOf,
  dentalTreatment,
  type DentalPlace,
  type DentalQuoteRow,
  type DentalReportField,
  type DentalReportSummary,
} from '~/utils/dentalPrices'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from '~/utils/emprendimientos'
import {
  createProofSession,
  isBotCheckError,
  type PowChallenge,
  type PowSolution,
} from '~/utils/proofOfWork'
import type { DentalEditableRow } from './PriceRows.vue'

const props = defineProps<{
  /** Hoy en Uruguay, AAAA-MM-DD: lo pone la página, igual en el servidor y en el navegador. */
  today: string
  /** Filas que el lector eligió traer desde su presupuesto. */
  seed?: DentalQuoteRow[] | null
}>()
const track = useTrack()

const HEADERS = [
  { key: 'treatment', title: 'Tratamiento' },
  { key: 'place', title: 'Dónde' },
  { key: 'median', title: 'Mediana', align: 'end' },
  { key: 'p25', title: 'La mitad pagó entre', align: 'end' },
  { key: 'count', title: 'Personas', align: 'end' },
] as const
const PLACE_ITEMS = DENTAL_PLACES.map(value => ({ value, title: DENTAL_PLACE_LABELS[value] }))
const DEPARTMENT_ITEMS = EMPRENDIMIENTO_DEPARTAMENTOS.map(({ slug, label }) => ({
  value: slug,
  title: label,
}))
const DEPARTMENTS = DEPARTMENT_ITEMS.map(({ value }) => value)
const monthName = new Intl.DateTimeFormat('es-UY', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const monthItems = computed(() =>
  dentalReportMonths(props.today).map(value => ({
    value,
    title: monthName.format(new Date(`${value}-01T00:00:00Z`)),
  }))
)

const open = ref(false)
const state = ref<'idle' | 'sending' | 'sent'>('idle')
/** Los campos se marcan recién al enviar. */
const checked = ref(false)
const failure = ref('')
const form = ref<HTMLFormElement | null>(null)
const emptyRow = (): DentalEditableRow => ({
  id: 1,
  treatment: null,
  amount: null,
  currency: 'UYU',
})
const draft = reactive({
  rows: [emptyRow()],
  place: null as DentalPlace | null,
  department: null as string | null,
  month: null as string | null,
  website: '',
})

const parsed = computed(() => dentalReportsOf(draft, DEPARTMENTS, props.today))
const errorFor = (field: DentalReportField, message: string) =>
  checked.value && 'errors' in parsed.value && parsed.value.errors.includes(field)
    ? message
    : undefined

/** Abre el formulario y le pasa el foco: el botón que lo tenía desaparece. */
async function start() {
  state.value = 'idle'
  failure.value = ''
  checked.value = false
  open.value = true
  await nextTick()
  form.value?.querySelector<HTMLElement>('input')?.focus()
}
watch(
  () => props.seed,
  async seed => {
    if (!seed?.length) return
    draft.rows = seed.map((row, index) => ({ ...row, id: index + 1 }))
    await start()
    form.value?.scrollIntoView({ block: 'center' })
  }
)

const items = ref<DentalReportSummary[]>([])
onMounted(async () => {
  items.value = await $fetch<{ items: DentalReportSummary[] }>('/api/dentista/precios', {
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
  if (state.value === 'sending') return
  failure.value = ''
  checked.value = true
  // La misma validación que el servidor: lo que pasa acá pasa allá.
  if ('errors' in parsed.value) return
  const { rows, place, department, month, website } = draft
  const body = {
    rows: rows.map(({ treatment, amount, currency }) => ({ treatment, amount, currency })),
    place,
    department,
    month,
    website,
  }
  state.value = 'sending'
  try {
    await pow.send((solution: PowSolution) =>
      $fetch('/api/dentista/precios/reportar', { method: 'POST', body: { ...body, pow: solution } })
    )
    state.value = 'sent'
    open.value = false
    draft.rows = [emptyRow()]
    // Sólo que se usó: qué tratamiento se hizo alguien no va a la analítica.
    track('dental_price_report', { rows: body.rows.length })
  } catch (error) {
    state.value = 'idle'
    failure.value = isBotCheckError(error)
      ? 'No pudimos comprobar que no sos un robot. Probá de nuevo.'
      : 'No se pudo enviar. Probá de nuevo en un rato.'
  } finally {
    pow.reset()
  }
}
</script>

<style scoped>
.paid-report,
.paid-report__form {
  display: grid;
  gap: var(--cu-space-4);
}
.paid-report__form {
  position: relative;
}
.paid-report__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
  align-items: start;
}
.paid-report__button {
  justify-self: start;
}
</style>
