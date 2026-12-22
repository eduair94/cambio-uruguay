<!--
  «Subí tu factura de UTE»: lee una foto, una captura o el PDF y deja los datos de consumo escritos en
  un formulario para confirmarlos o corregirlos. Emite `reading` con un UteBillReading
  (utils/uteBillReading.ts) recién cuando la persona toca «Usar estos datos».

    <SolarUteBillUpload @reading="bill = $event" />

  Todo lo que falla (el archivo, la red, los límites, la IA) termina en el mismo formulario, para
  escribir los números a mano: nunca en una pantalla sin salida.

  La factura trae nombre, dirección y documento. La página que lo use va en CLARITY_EXCLUDED_ROUTES
  (utils/clarityPolicy.ts), y acá no se escribe nada de la factura como texto de la página: los
  valores viven en los campos y los archivos se nombran «Página 1», porque el traductor automático
  manda los textos visibles a nuestro servidor.
-->
<template>
  <section class="ute-bill cu-panel" data-clarity-mask="true" :aria-labelledby="titleId">
    <h3 :id="titleId" ref="title" tabindex="-1" class="ute-bill__title cu-block-title">
      {{ TITLE[view] }}
    </h3>
    <p role="status" class="d-sr-only">{{ announcement }}</p>

    <div v-if="view === 'pick'" class="ute-bill__stack" @focusin="proof.prepare()">
      <p class="ute-bill__text">
        Sirve una foto de la primera página, una captura o el PDF que te manda UTE.
      </p>
      <VFileInput
        ref="fileField"
        v-model="picking"
        :accept="UTE_BILL_ACCEPT"
        :loading="preparing"
        label="Elegir foto o PDF"
        prepend-icon=""
        prepend-inner-icon="mdi-file-upload-outline"
        multiple
        :hint="`Un PDF o hasta ${UTE_BILL_PAGES_MAX} fotos.`"
        persistent-hint
        :error-messages="pickError"
        @update:model-value="pick"
      />
      <ul v-if="pages.length" class="ute-bill__pages cu-list-reset" aria-label="Páginas elegidas">
        <li v-for="(page, index) in pages" :key="index" class="ute-bill__page">
          <VIcon
            :icon="page.kind === 'pdf' ? 'mdi-file-pdf-box' : 'mdi-image-outline'"
            aria-hidden="true"
          />
          <span>{{ page.kind === 'pdf' ? 'PDF listo' : `Página ${index + 1}` }}</span>
          <VBtn
            variant="text"
            size="small"
            :aria-label="page.kind === 'pdf' ? 'Quitar el PDF' : `Quitar la página ${index + 1}`"
            @click="removePage(index)"
          >
            Quitar
          </VBtn>
        </li>
      </ul>
      <p class="ute-bill__text ute-bill__privacy">
        El archivo va a nuestro servidor y, si es una foto o un PDF que no entendemos, a la IA de
        Anthropic, que lo lee. No lo guardamos.
        <NuxtLink class="cu-link" :to="localePath('/privacidad#factura-ute')">Más detalle</NuxtLink>
      </p>
      <input
        v-model="website"
        type="text"
        name="website"
        tabindex="-1"
        autocomplete="off"
        class="cu-honeypot"
        aria-hidden="true"
      />
      <div class="ute-bill__actions">
        <VBtn color="primary" :disabled="preparing" @click="read">Leer la factura</VBtn>
        <VBtn variant="text" @click="show('manual')">Escribir los datos a mano</VBtn>
      </div>
    </div>

    <div v-else-if="view === 'reading'" class="ute-bill__stack">
      <VProgressLinear indeterminate color="primary" rounded aria-label="Leyendo la factura" />
      <p class="ute-bill__text">Un PDF tarda unos segundos; una foto, hasta medio minuto.</p>
      <div class="ute-bill__actions">
        <VBtn variant="text" @click="cancel">Cancelar</VBtn>
      </div>
    </div>

    <form v-else ref="form" class="ute-bill__stack" novalidate @submit.prevent="confirm">
      <VAlert v-if="view === 'failed'" type="warning" density="compact">{{ problem }}</VAlert>
      <p v-else class="ute-bill__text">{{ LEAD[view] }}</p>

      <div class="ute-bill__fields">
        <VSelect
          v-model="draft.tariff"
          :items="TARIFFS"
          label="Tarifa"
          v-bind="fieldState('tariff')"
        />
        <DecimalField
          v-model="draft.contractedKw"
          label="Potencia contratada"
          suffix="kW"
          v-bind="fieldState('contractedKw')"
        />
        <VTextField
          v-for="field in PERIOD"
          :key="field.name"
          :model-value="draft[field.name]"
          type="date"
          :label="field.label"
          v-bind="fieldState(field.name)"
          @update:model-value="draft[field.name] = $event || null"
        />
        <DecimalField
          v-model="draft.kwhTotal"
          thousands
          label="Consumo del mes"
          suffix="kWh"
          v-bind="fieldState('kwhTotal')"
        />
        <DecimalField
          v-for="band in uteBillBands(draft.tariff)"
          :key="band"
          v-model="draft[band]"
          thousands
          :label="bandLabel(band)"
          suffix="kWh"
          v-bind="fieldState(band)"
        />
        <DecimalField
          v-model="draft.totalUyu"
          thousands
          label="Cargos del mes"
          prefix="$"
          v-bind="fieldState('totalUyu')"
        />
      </div>

      <CollapsibleSection title="Consumo de los meses anteriores (opcional)">
        <p class="ute-bill__text">
          Están en el gráfico de barras de la factura. Con todo el año, la cuenta tiene en cuenta el
          invierno y el verano.
        </p>
        <VAlert v-if="historyDoubt" type="warning" density="compact" class="mt-4">
          {{ historyDoubt }}
        </VAlert>
        <div class="ute-bill__fields ute-bill__fields--months mt-4" data-notranslate>
          <DecimalField
            v-for="month in months"
            :key="month"
            v-model="history[month]"
            thousands
            :label="historyLabel(month)"
            suffix="kWh"
            hide-details
          />
        </div>
      </CollapsibleSection>

      <div class="ute-bill__actions">
        <VBtn type="submit" color="primary">Usar estos datos</VBtn>
        <VBtn variant="text" @click="show('pick')">
          {{ view === 'manual' ? 'Subir la factura' : 'Probar con otro archivo' }}
        </VBtn>
      </div>
      <VAlert v-if="used" type="success" density="compact">
        Listo: la cuenta usa estos datos. Si cambiás alguno, volvé a tocar el botón.
      </VAlert>
    </form>
  </section>
</template>

<script setup lang="ts">
import { VFileInput } from 'vuetify/components'
import { createProofSession, type PowChallenge } from '~/utils/proofOfWork'
import {
  checkUteBillReading,
  emptyUteBillReading,
  missingUteBillFields,
  sanitizeUteBillReading,
  uteBillBands,
  uteBillBandSum,
  uteBillMonths,
  uteBillReadingState,
  type UteBillBand,
  type UteBillField,
  type UteBillReading,
} from '~/utils/uteBillReading'
import {
  addUteBillPage,
  prepareUteBillPage,
  UTE_BILL_ACCEPT,
  UTE_BILL_DOUBT_MESSAGE,
  UTE_BILL_PAGES_MAX,
  UTE_BILL_STATUS_MESSAGE,
  uteBillFailure,
  type UteBillPage,
  type UteBillResponse,
} from '~/utils/uteBillUpload'

const emit = defineEmits<{ reading: [reading: UteBillReading] }>()

/** `read`: todo leído. `partial`: falta algo o hay dudas. `failed`: nada. `manual`: a mano. */
type View = 'pick' | 'reading' | 'read' | 'partial' | 'failed' | 'manual'

const TITLE: Record<View, string> = {
  pick: 'Subí tu factura de UTE',
  reading: 'Leyendo la factura…',
  read: 'Revisá los datos',
  partial: 'Revisá y completá los datos',
  failed: 'Escribí los datos de la factura',
  manual: 'Escribí los datos de la factura',
}
const LEAD: Record<'read' | 'partial' | 'manual', string> = {
  read: 'Comparalos con tu factura y corregí lo que no coincida.',
  partial: 'Leímos una parte. Los campos marcados faltan o no cierran con los demás.',
  manual: 'Están en la primera página. Con los kWh del mes alcanza para empezar.',
}
const TARIFFS = [
  { value: 'simple', title: 'Residencial Simple' },
  { value: 'doble', title: 'Doble Horario' },
  { value: 'triple', title: 'Triple Horario' },
]
const PERIOD = [
  { name: 'periodFrom', label: 'Desde' },
  { name: 'periodTo', label: 'Hasta' },
] as const

const localePath = useLocalePath()
const titleId = useId()
const title = ref<HTMLElement | null>(null)
const form = ref<HTMLFormElement | null>(null)
const fileField = ref<{ $el?: HTMLElement } | null>(null)

const view = ref<View>('pick')
const announcement = ref('')

/** Cambia de vista y lleva el foco al título, que dice en qué quedó. */
async function show(next: View) {
  view.value = next
  announcement.value = ''
  await nextTick()
  title.value?.focus()
}

// ── Elegir los archivos ──────────────────────────────────────────────────────────────────────

const pages = ref<UteBillPage[]>([])
const picking = ref<File[]>([])
const preparing = ref(false)
const pickError = ref('')

async function pick(value: File | File[] | null | undefined) {
  const files = Array.isArray(value) ? value : value ? [value] : []
  // Vaciar el campo, más abajo, vuelve a llamar acá sin archivos.
  if (!files.length || preparing.value) return
  picking.value = []
  pickError.value = ''
  preparing.value = true
  announcement.value = 'Preparando el archivo…'
  for (const file of files.slice(0, UTE_BILL_PAGES_MAX)) {
    const page = await prepareUteBillPage(file)
    if (typeof page === 'string') pickError.value = page
    else pages.value = addUteBillPage(pages.value, page)
  }
  preparing.value = false
  announcement.value = pickError.value ? '' : 'Archivo listo.'
}

async function removePage(index: number) {
  pages.value = pages.value.filter((_page, at) => at !== index)
  await nextTick()
  fileField.value?.$el?.querySelector<HTMLInputElement>('input[type="file"]')?.focus()
}

// ── Leer ─────────────────────────────────────────────────────────────────────────────────────

const website = ref('')
const problem = ref('')
const left = new AbortController()
let request: AbortController | null = null
const proof = createProofSession(() => $fetch<PowChallenge>('/api/pow/challenge'), left.signal)
onBeforeUnmount(() => {
  left.abort()
  request?.abort()
})

async function read() {
  if (!pages.value.length) {
    pickError.value = 'Elegí primero una foto o el PDF.'
    return
  }
  const current = new AbortController()
  request = current
  void show('reading')
  try {
    const { status, reading: received } = await proof.send(pow =>
      $fetch<UteBillResponse>('/api/solar/factura', {
        method: 'POST',
        body: { files: pages.value.map(page => page.dataUrl), website: website.value, pow },
        signal: current.signal,
        retry: 0,
      })
    )
    if (request !== current) return
    const answer = withTotal(received)
    fill(answer)
    const state = uteBillReadingState(answer)
    problem.value = UTE_BILL_STATUS_MESSAGE[status]
    await show(state === 'complete' ? 'read' : state === 'partial' ? 'partial' : 'failed')
  } catch (error) {
    if (request !== current) return
    fill(emptyUteBillReading())
    problem.value = uteBillFailure(error)
    await show('failed')
  } finally {
    // Cada prueba sirve una vez.
    proof.reset()
    if (request === current) {
      request = null
      pages.value = []
    }
  }
}

function cancel() {
  request?.abort()
  request = null
  void show('pick')
}

// ── Revisar y confirmar ──────────────────────────────────────────────────────────────────────

const draft = reactive(emptyUteBillReading())
/** kWh por mes: los de la factura, o el último año en blanco para quien los quiera escribir. */
const history = reactive<Record<string, number | null>>({})
const months = computed(() =>
  draft.monthlyKwh.length
    ? draft.monthlyKwh.map(row => row.month)
    : uteBillMonths(draft.periodTo ?? new Date().toISOString().slice(0, 10))
)
const tried = ref(false)
const used = ref(false)

/** Un total que no se leyó sale de las franjas. */
const withTotal = (from: UteBillReading): UteBillReading => ({
  ...from,
  kwhTotal: from.kwhTotal ?? uteBillBandSum(from),
})

function fill(answer: UteBillReading) {
  Object.assign(draft, answer)
  for (const month of Object.keys(history)) history[month] = null
  for (const { month, kwh } of answer.monthlyKwh) history[month] = kwh
  tried.value = false
}

/** Lo que se emite: el formulario por la misma lista de permitidos que la lectura. */
const reading = computed<UteBillReading>(() => {
  const monthlyKwh = months.value.map(month => ({ month, kwh: history[month] }))
  return withTotal(sanitizeUteBillReading({ ...draft, monthlyKwh }))
})
const doubts = computed(() => checkUteBillReading(reading.value))
const missing = computed(() => missingUteBillFields(reading.value))
const historyDoubt = computed(() => {
  const doubt = doubts.value.find(({ field }) => field === 'monthlyKwh')
  return doubt && UTE_BILL_DOUBT_MESSAGE[doubt.reason]
})
watch(reading, () => (used.value = false))

/** El error que frena, o el aviso de que conviene mirar ese campo. */
function fieldState(field: UteBillField) {
  if (draft[field] !== null && reading.value[field] === null)
    return { errorMessages: 'Revisá este dato: no puede ser ese valor.' }
  if (field === 'kwhTotal' && tried.value && reading.value.kwhTotal === null)
    return { errorMessages: 'Escribí los kWh del mes para seguir.' }
  const fromBill = view.value === 'read' || view.value === 'partial'
  if (fromBill && missing.value.includes(field))
    return { messages: 'No lo pudimos leer.', baseColor: 'warning' }
  const doubt = doubts.value.find(item => item.field === field && item.reason !== 'missing-band')
  return doubt ? { messages: UTE_BILL_DOUBT_MESSAGE[doubt.reason], baseColor: 'warning' } : {}
}

function bandLabel(band: UteBillBand): string {
  if (band === 'kwhPeak') return 'En horas punta'
  if (band === 'kwhValley') return 'En horas valle'
  return draft.tariff === 'doble' ? 'Fuera de punta' : 'En horas llano'
}

function historyLabel(month: string): string {
  const day = `${month}-01`
  const timeZone = siteTimeZone(day)
  return new Date(day).toLocaleDateString('es-UY', { month: 'short', year: 'numeric', timeZone })
}

async function confirm() {
  tried.value = true
  await nextTick()
  const wrong = form.value?.querySelector<HTMLElement>('.v-input--error input')
  if (wrong) {
    wrong.focus()
    return
  }
  used.value = true
  announcement.value = 'Listo: la cuenta usa estos datos.'
  emit('reading', reading.value)
}
</script>

<style scoped>
.ute-bill {
  padding: var(--cu-space-5);
}
.ute-bill__title {
  scroll-margin-top: var(--cu-anchor-offset);
}
.ute-bill__title:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 4px;
}
.ute-bill__stack {
  position: relative;
  display: grid;
  gap: var(--cu-space-4);
  margin-top: var(--cu-space-3);
}
@layer vuetify-overrides.cu-reset {
  .ute-bill__text {
    margin: 0;
  }
}
.ute-bill__text {
  max-width: var(--cu-measure);
  color: var(--cu-ink-soft);
}
.ute-bill__privacy {
  font-size: var(--cu-font-list);
}
.ute-bill__pages {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2) var(--cu-space-5);
}
.ute-bill__page,
.ute-bill__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--cu-space-2);
}
.ute-bill__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  align-items: start;
  gap: var(--cu-space-3) var(--cu-space-4);
}
.ute-bill__fields--months {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 120px), 1fr));
  gap: var(--cu-space-3);
}
@media (max-width: 599px) {
  .ute-bill {
    padding: var(--cu-space-4);
  }
}
</style>
