<!-- What a company gets for hiring the reader under the Ley de Empleo Integral, and the words to say it.
     Nothing is stored or sent: some of these answers are nobody's business. -->
<template>
  <SurfaceCard data-clarity-mask="true">
    <div class="subsidy">
      <div class="subsidy__fields">
        <VTextField
          v-model.number="answers.age"
          type="number"
          inputmode="numeric"
          min="15"
          max="75"
          label="Tu edad"
          v-bind="field"
        />
        <VTextField
          v-model.number="answers.months"
          type="number"
          inputmode="numeric"
          min="0"
          label="Meses sin trabajo en regla"
          v-bind="field"
        />
      </div>
      <ul class="cu-list-reset">
        <li>
          <VCheckbox v-model="answers.woman" label="Soy mujer" v-bind="check" />
        </li>
        <li>
          <VCheckbox
            v-model="answers.vulnerable"
            label="En casa no llegamos a cubrir lo básico"
            v-bind="check"
          />
        </li>
        <li v-for="group in SUBSIDY_GROUPS" :key="group.id">
          <VCheckbox
            v-model="answers.groups"
            :value="group.id"
            :label="group.label"
            v-bind="check"
          />
        </li>
      </ul>
      <div aria-live="polite">
        <KeyNote v-if="result.kind === 'yes'" icon="mdi-cash-check" tone="success" :title="title">
          Se lo descuentan de lo que aporta al BPS, con un tope de 3,7 BPC ({{ cap }} en 2026). El
          contrato es de 6 a 12 meses y a vos te pagan el sueldo entero, en planilla y según el
          laudo.
        </KeyNote>
        <KeyNote
          v-else-if="result.kind === 'soon'"
          icon="mdi-calendar-clock"
          tone="info"
          :title="title"
        >
          Si en tu casa no llegan a cubrir lo básico, marcalo: en ese caso no hay que esperar y el
          porcentaje es el doble.
        </KeyNote>
        <KeyNote
          v-else-if="result.kind === 'no'"
          icon="mdi-information-outline"
          tone="info"
          :title="title"
        >
          La ley apunta a menores de 30, mayores de 45 y los grupos de la lista. Que no te toque no
          te resta nada: la mayoría de los contratos se hace sin subsidio.
        </KeyNote>
      </div>
      <template v-if="result.kind === 'yes'">
        <blockquote class="subsidy__message">{{ message }}</blockquote>
        <div class="cu-actions">
          <SendMessage
            :text="message"
            :actions="JOB_MESSAGE_ACTIONS"
            trigger-label="Mandarlo o copiarlo"
            dialog-title="Contarle a la empresa"
            size="default"
          />
        </div>
      </template>
    </div>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { formatUYU } from '~/utils/format'
import {
  SUBSIDY_CAP_2026,
  SUBSIDY_GROUPS,
  hiringSubsidy,
  percentText,
  subsidyMessage,
  type SubsidyGroup,
} from '~/utils/hiringSubsidy'
import { JOB_MESSAGE_ACTIONS } from '~/utils/jobSearchPage'

const field = { variant: 'outlined', density: 'comfortable', hideDetails: true } as const
const check = { color: 'primary', density: 'comfortable', hideDetails: true } as const

const answers = reactive({
  age: null as number | '' | null,
  months: null as number | '' | null,
  woman: false,
  vulnerable: false,
  groups: [] as SubsidyGroup[],
})
/** An emptied number field leaves an empty text behind. */
const whole = (value: number | '' | null) => (typeof value === 'number' ? value : null)

const result = computed(() =>
  hiringSubsidy({ ...answers, age: whole(answers.age), months: whole(answers.months) })
)
const cap = formatUYU(SUBSIDY_CAP_2026, 0)
const message = computed(() =>
  result.value.kind === 'yes' ? subsidyMessage(result.value.percent) : ''
)
const title = computed(() => {
  const value = result.value
  if (value.kind === 'yes') {
    return `La empresa puede recibir el ${percentText(value.percent)} de tu sueldo`
  }
  if (value.kind === 'soon') {
    return `Cuando pases los ${value.months} meses sin trabajo, el ${percentText(value.percent)}`
  }
  return 'Con estos datos, no hay subsidio'
})
</script>

<style scoped>
.subsidy {
  display: grid;
  gap: var(--cu-space-4);
}
.subsidy__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--cu-space-3);
}
.subsidy__message {
  margin: 0;
  line-height: 1.6;
}
</style>
