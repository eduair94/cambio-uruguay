import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { FAN_DEFAULTS, scenarioFan } from '~/utils/scenarioFan'
import type { PublicScenario } from '~/utils/scenarioPublic'

/** Monedas con escenarios publicados (v1: sólo el dólar). */
export const SCENARIO_CURRENCIES = ['USD']

/**
 * Los escenarios de una moneda para un gráfico: se piden recién cuando el lector prende la
 * proyección, y cuando saca un evento el abanico se recalcula acá mismo con los rendimientos que
 * publicó el job (mismo cálculo y misma semilla: con todos los eventos da la curva guardada).
 */
export function useScenarioProjection(currency: Ref<string>) {
  const enabled = ref(false)
  const scenario = shallowRef<PublicScenario | null>(null)
  const status = ref<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle')
  const excluded = ref<string[]>([])
  const available = computed(() => SCENARIO_CURRENCIES.includes(currency.value))

  async function load() {
    status.value = 'loading'
    try {
      const data = await $fetch<PublicScenario | null>(`/api/scenarios/${currency.value}`)
      scenario.value = data
      status.value = data && data.mixed.length ? 'ready' : 'empty'
    } catch {
      status.value = 'error'
    }
  }

  watch(enabled, on => {
    if (on && available.value && (status.value === 'idle' || status.value === 'error')) load()
  })
  watch(currency, () => {
    enabled.value = false
    scenario.value = null
    status.value = 'idle'
    excluded.value = []
  })

  const activeEvents = computed(() =>
    (scenario.value?.events ?? []).filter(event => !excluded.value.includes(event.id))
  )

  const fan = computed(() => {
    const s = scenario.value
    if (!s || status.value !== 'ready') return []
    if (!excluded.value.length) return s.mixed
    return scenarioFan({
      returns: s.returns,
      horizon: s.horizonDates.length,
      events: activeEvents.value.map(e => ({
        id: e.id,
        day: e.day,
        probability: e.probability,
        impactPct: e.impactPct,
      })),
      paths: s.params?.paths ?? FAN_DEFAULTS.paths,
      block: s.params?.block ?? FAN_DEFAULTS.block,
      seed: s.params?.seed ?? FAN_DEFAULTS.seed,
    })
  })

  /** Lo que se dibuja: prendido, con datos y con abanico. */
  const showing = computed(() => enabled.value && fan.value.length > 0)

  function toggleEvent(id: string) {
    excluded.value = excluded.value.includes(id)
      ? excluded.value.filter(x => x !== id)
      : [...excluded.value, id]
  }

  return { enabled, scenario, status, excluded, available, activeEvents, fan, showing, toggleEvent }
}
