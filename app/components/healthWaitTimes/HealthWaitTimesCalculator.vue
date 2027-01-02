<!--
  Two dates and a kind of appointment: whether the provider broke the limit, by how many days, and the
  complaint ready to copy.

  Its own component because no piece of the kit computes. Everything happens in the browser: what the
  reader picks is health data, so it is not stored, sent, measured or put in the address.
-->
<template>
  <SurfaceCard accent>
    <VRow>
      <VCol cols="12">
        <VSelect
          v-model="ruleId"
          :items="WAIT_RULES"
          item-value="id"
          item-title="label"
          :item-props="rule => ({ title: rule.label, subtitle: rule.limit })"
          variant="outlined"
          density="comfortable"
          label="Qué pediste"
          :hint="rule.condition"
          persistent-hint
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VTextField
          v-model="requested"
          type="date"
          variant="outlined"
          density="comfortable"
          :label="rule.kind === 'cirugia' ? 'Día en que te la indicaron' : 'Día en que lo pediste'"
          hint="Ejemplo: el día que llamaste o entraste a la app"
          persistent-hint
          :max="today"
          :error-messages="requestedError"
        />
      </VCol>
      <VCol cols="12" sm="6">
        <VTextField
          v-model="given"
          type="date"
          variant="outlined"
          density="comfortable"
          label="Fecha que te dieron"
          hint="Ejemplo: el día de la consulta"
          persistent-hint
          :min="requested || undefined"
          :disabled="noDate"
          :error-messages="givenError"
        />
        <VCheckbox
          v-model="noDate"
          label="Todavía no me dieron fecha"
          density="compact"
          color="primary"
          hide-details
        />
      </VCol>
    </VRow>

    <div class="mt-4" aria-live="polite">
      <template v-if="result">
        <KeyNote :tone="VERDICT[result.status].tone" :icon="VERDICT[result.status].icon">
          <template #block>
            <p class="text-subtitle-1 font-weight-bold mb-2">{{ VERDICT[result.status].title }}</p>
            <p>
              El plazo {{ result.expired ? 'era' : 'es' }} hasta el
              <strong>{{ formatIssueDate(result.deadline) }}</strong
              >.
              <template v-if="breached">
                {{
                  result.overBy === 1 ? 'Es un día de más.' : `Son ${result.overBy} días de más.`
                }}
              </template>
            </p>
          </template>
        </KeyNote>
      </template>
      <p v-else class="text-body-2 text-medium-emphasis mb-0">
        Elegí las dos fechas para ver si se pasaron. No guardamos lo que ponés.
      </p>
    </div>

    <div v-if="complaint" class="mt-5">
      <VTextarea
        v-model="complaint"
        class="notranslate"
        translate="no"
        variant="outlined"
        label="Tu reclamo"
        hint="Completá lo que está entre corchetes antes de mandarlo"
        persistent-hint
        rows="12"
        auto-grow
      />
      <VBtn
        class="mt-3"
        color="primary"
        :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
        @click="copy"
      >
        {{ copied ? 'Copiado' : 'Copiar el reclamo' }}
      </VBtn>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import {
  checkWait,
  waitComplaint,
  waitProblem,
  waitRuleById,
  WAIT_RULES,
  type WaitInput,
  type WaitResult,
} from '~/utils/healthWaitTimes'
import { formatIssueDate, montevideoToday } from '~/utils/newsletterIssue'

const VERDICT: Record<
  WaitResult['status'],
  { title: string; icon: string; tone: 'error' | 'success' | 'info' }
> = {
  late: { title: 'Te dieron fecha fuera de plazo', icon: 'mdi-clock-alert-outline', tone: 'error' },
  overdue: {
    title: 'Se pasaron del plazo y seguís sin fecha',
    icon: 'mdi-clock-alert-outline',
    tone: 'error',
  },
  'on-time': {
    title: 'La fecha entra en el plazo',
    icon: 'mdi-check-circle-outline',
    tone: 'success',
  },
  waiting: { title: 'Todavía están en plazo', icon: 'mdi-timer-sand', tone: 'info' },
}

// The edge keeps the page: the server's day is corrected on mount.
const today = useState('health-wait-today', () => montevideoToday())
onMounted(() => (today.value = montevideoToday()))

const ruleId = ref('especialista')
const requested = ref('')
const given = ref('')
const noDate = ref(false)

const rule = computed(() => waitRuleById(ruleId.value))
const input = computed<WaitInput>(() => ({
  rule: rule.value,
  requested: requested.value ?? '',
  given: noDate.value ? null : (given.value ?? ''),
  today: today.value,
}))

const problem = computed(() => waitProblem(input.value))
const requestedError = computed(() => {
  if (problem.value === 'requested-in-future') return 'Ese día todavía no llegó.'
  if (problem.value === 'before-decree')
    return 'Estos plazos rigen desde el 4 de mayo de 2026. Antes valía otro decreto.'
  return undefined
})
const givenError = computed(() =>
  problem.value === 'given-before-request' ? 'Es anterior al día en que lo pediste.' : undefined
)

const result = computed(() => checkWait(input.value))
const breached = computed(
  () => result.value?.status === 'late' || result.value?.status === 'overdue'
)

const complaint = ref('')
const copied = ref(false)
watch([input, result], () => {
  complaint.value = result.value && breached.value ? waitComplaint(input.value, result.value) : ''
})
watch(complaint, () => (copied.value = false))

async function copy() {
  try {
    await navigator.clipboard.writeText(complaint.value)
    copied.value = true
  } catch {
    // Without clipboard permission the text stays on screen, ready to select.
  }
}
</script>
