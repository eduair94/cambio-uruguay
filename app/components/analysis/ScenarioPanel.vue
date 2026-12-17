<template>
  <section class="cu-scenario" aria-labelledby="cu-scenario-title" data-testid="scenario-panel">
    <h3 id="cu-scenario-title" class="d-sr-only">{{ t('scenario.toggle') }}</h3>
    <VSwitch
      v-model="enabled"
      color="primary"
      density="compact"
      hide-details
      inset
      :label="t('scenario.toggle')"
      data-testid="scenario-toggle"
    />

    <template v-if="enabled">
      <p v-if="status === 'loading'" class="cu-scenario__soft">{{ t('scenario.loading') }}</p>
      <p v-else-if="status === 'empty'" class="cu-scenario__soft">{{ t('scenario.empty') }}</p>
      <p v-else-if="status === 'error'" class="cu-scenario__soft">{{ t('scenario.error') }}</p>

      <div v-else-if="scenario" class="cu-scenario__body" data-testid="scenario-body">
        <p class="text-body-2">{{ t('scenario.what') }}</p>
        <p v-if="calibrationText" class="text-body-2">{{ calibrationText }}</p>
        <p v-if="liveText" class="text-body-2">{{ liveText }}</p>
        <p class="cu-scenario__soft">{{ t('scenario.noAdvice') }}</p>

        <h4 class="text-subtitle-2 font-weight-bold mt-4">{{ t('scenario.eventsTitle') }}</h4>
        <p class="cu-scenario__soft">{{ t('scenario.eventsAbout') }}</p>
        <p v-if="!scenario.events.length" class="text-body-2">{{ t('scenario.noEvents') }}</p>
        <ul v-else class="cu-scenario__events" data-testid="scenario-events">
          <li v-for="event in scenario.events" :key="event.id">
            <VCheckbox
              :model-value="!excluded.includes(event.id)"
              density="compact"
              hide-details
              color="primary"
              :label="event.title"
              @update:model-value="emit('toggle-event', event.id)"
            />
            <div class="cu-scenario__event-detail">
              <p class="text-body-2 mb-1">
                {{
                  t('scenario.eventLine', {
                    date: day(event.date),
                    probability: percent(event.probability * 100, 0),
                    impact: signedPercent(event.impactPct),
                  })
                }}
              </p>
              <p v-if="event.requestedImpactPct !== null" class="cu-scenario__soft">
                {{ t('scenario.capped', { requested: signedPercent(event.requestedImpactPct) }) }}
              </p>
              <p v-if="event.rationale" class="cu-scenario__soft">{{ event.rationale }}</p>
              <span v-for="source in event.sources" :key="source.link" class="cu-scenario__source">
                <a
                  :href="safeHref(source.link)"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  class="cu-link text-body-2"
                >
                  {{ source.title || hostOf(source.link) }}
                </a>
              </span>
            </div>
          </li>
        </ul>

        <template v-if="scenario.corrections.length">
          <h4 class="text-subtitle-2 font-weight-bold mt-4">
            {{ t('scenario.correctionsTitle') }}
          </h4>
          <p class="cu-scenario__soft">{{ t('scenario.correctionsAbout') }}</p>
          <ul class="cu-scenario__corrections" data-testid="scenario-corrections">
            <li v-for="c in scenario.corrections" :key="`${c.forecastDate}-${c.lag}`">
              <p class="text-body-2 mb-1">
                {{
                  t('scenario.correctionLine', {
                    from: day(c.forecastDate),
                    to: day(c.date),
                    expected: money(c.expected),
                    low: money(c.p10),
                    high: money(c.p90),
                    actual: money(c.actual),
                    deviation: signedPercent(c.deviationPct),
                  })
                }}
              </p>
              <p v-if="c.drivers.length" class="cu-scenario__soft">
                {{ t('scenario.movedBetween') }}
                {{
                  c.drivers
                    .map(d => `${driverLabels[d.key] ?? d.key} ${signedPercent(d.changePct)}`)
                    .join(', ')
                }}.
              </p>
              <p v-if="c.moves.length" class="cu-scenario__soft">
                {{ t('scenario.jumpsBetween') }}
                {{ c.moves.map(m => `${day(m.date)} (${signedPercent(m.pctChange)})`).join(', ') }}.
              </p>
              <p v-for="e in c.events" :key="e.id" class="cu-scenario__soft">
                {{ e.title }}: {{ t(`scenario.outcome.${e.outcome ?? 'unknown'}`) }}.
              </p>
            </li>
          </ul>
        </template>

        <p class="cu-scenario__soft mt-4">
          {{ t('scenario.asOf', { date: day(scenario.date), asOf: day(scenario.asOf) }) }}
        </p>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
// La proyección de escenarios del gráfico de /historico (docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md):
// el interruptor, qué muestra la banda y cuánto acertó, los eventos con su fuente (destildar uno
// recalcula el abanico en el navegador) y las correcciones de las proyecciones vencidas. El
// dibujo vive en el gráfico de la página; acá, todo lo que se lee.
import { format, parseISO } from 'date-fns'
import { computed } from 'vue'
import { safeHref } from '~/utils/safeHref'
import { scenarioMessages } from '~/utils/scenarioMessages'
import type { PublicScenario } from '~/utils/scenarioPublic'

const props = defineProps<{
  scenario: PublicScenario | null
  status: 'idle' | 'loading' | 'ready' | 'empty' | 'error'
  excluded: string[]
  driverLabels: Record<string, string>
}>()
const emit = defineEmits<{ 'toggle-event': [id: string] }>()
const enabled = defineModel<boolean>('enabled', { default: false })

const { t, locale } = useI18n({ useScope: 'local', messages: scenarioMessages })

const localeTag = computed(() =>
  locale.value === 'en' ? 'en-US' : locale.value === 'pt' ? 'pt-BR' : 'es-UY'
)
const day = (iso: string) => (iso ? format(parseISO(iso), 'dd/MM/yyyy') : '')
const percent = (value: number, digits = 0) =>
  `${value.toLocaleString(localeTag.value, { maximumFractionDigits: digits, minimumFractionDigits: digits })} %`
const signedPercent = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${percent(Math.abs(value), 2)}`
const money = (value: number) =>
  value.toLocaleString(localeTag.value, {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const coverageAt = (rows: PublicScenario['calibration']['backtest'], lag: number) =>
  rows.find(row => row.lag === lag && row.coverage80 !== null)?.coverage80 ?? null

const calibrationText = computed(() => {
  const rows = props.scenario?.calibration.backtest ?? []
  const [week, month, quarter] = [5, 21, 63].map(lag => coverageAt(rows, lag))
  if (week === null || month === null || quarter === null) return ''
  return t('scenario.calibration', {
    week: percent(week * 100),
    month: percent(month * 100),
    quarter: percent(quarter * 100),
  })
})

/** Lo ya puntuado, recién con muestra suficiente para decir algo (10 proyecciones a un mes). */
const liveText = computed(() => {
  const row = props.scenario?.calibration.live.find(r => r.lag === 21)
  if (!row || row.n < 10 || row.coverage80 === null) return ''
  return t('scenario.live', { coverage: percent(row.coverage80 * 100), n: row.n })
})
</script>

<style scoped>
.cu-scenario {
  margin-top: 12px;
}
.cu-scenario__body {
  margin-top: 8px;
}
.cu-scenario__body > p {
  margin-bottom: 8px;
}
.cu-scenario__soft {
  color: var(--cu-ink-soft);
  font-size: 0.875rem;
  margin-bottom: 4px;
}
.cu-scenario__events,
.cu-scenario__corrections {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 12px;
}
.cu-scenario__event-detail {
  padding-inline-start: 40px;
}
.cu-scenario__source + .cu-scenario__source::before {
  content: ' · ';
}
</style>
