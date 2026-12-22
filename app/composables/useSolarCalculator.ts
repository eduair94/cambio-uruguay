import { computed, reactive, ref } from 'vue'
import {
  compareTariffsWithSolar,
  defaultSolarInputs,
  recommendSolarPlan,
  solarObstacles,
  solarTariffSwitch,
  solarWhatIfs,
} from '~/utils/solarCalculator'
import {
  applyReadingToForm,
  defaultSolarForm,
  solarFormToInputs,
  type AppliedReading,
  type SolarForm,
} from '~/utils/solarForm'
import { solarHeadline } from '~/utils/solarText'
import type { UteBillReading } from '~/utils/uteBillReading'

/**
 * El estado de /herramientas/calculadora-paneles-solares: el formulario, la cotización de hoy y todo
 * lo que sale de ellos.
 *
 * `applyReading` es la ÚNICA entrada del lector de facturas: recibe un `UteBillReading`, completa lo
 * que la factura dice y deja cada campo editable. `reading` recuerda qué campos salieron de ahí para
 * que el formulario lo diga.
 */
export function useSolarCalculator() {
  const { bestSell } = useExchangeRates(['USD'])
  const usdToday = computed(() => bestSell('USD') || defaultSolarInputs().usdUyu)

  const form = reactive<SolarForm>(defaultSolarForm())
  const reading = ref<AppliedReading | null>(null)

  const inputs = computed(() => solarFormToInputs(form, usdToday.value))
  const hasConsumption = computed(() => inputs.value.kwhMonthly > 0)
  const plan = computed(() => recommendSolarPlan(inputs.value))
  const obstacles = computed(() => solarObstacles(inputs.value, plan.value))
  const whatIfs = computed(() => solarWhatIfs(inputs.value, plan.value))
  const tariffs = computed(() => compareTariffsWithSolar(inputs.value, plan.value.panels))
  const tariffSwitch = computed(() => solarTariffSwitch(inputs.value, plan.value, tariffs.value))
  const headline = computed(() =>
    solarHeadline(inputs.value, plan.value, obstacles.value, tariffSwitch.value)
  )

  function applyReading(bill: UteBillReading): void {
    reading.value = applyReadingToForm(form, bill)
  }

  function replaceForm(next: SolarForm): void {
    Object.assign(form, next)
    reading.value = null
  }

  /** Vuelve al tamaño que elige la cuenta, sin lo que se escribió a mano sobre el sistema. */
  function clearManualSystem(): void {
    Object.assign(form, {
      panels: null,
      annualGenerationKwh: null,
      inverterKw: null,
      priceUsd: null,
    })
  }

  return {
    form,
    reading,
    usdToday,
    inputs,
    hasConsumption,
    plan,
    obstacles,
    headline,
    whatIfs,
    tariffs,
    tariffSwitch,
    applyReading,
    replaceForm,
    clearManualSystem,
  }
}

export type SolarCalculator = ReturnType<typeof useSolarCalculator>
