// app/utils/solarText.ts
// Las frases de /herramientas/calculadora-paneles-solares que dependen del resultado: el veredicto,
// los límites de UTE y los «qué pasa si». Aparte de la página para poder probarlas.
//
// MÓDULO PURO (sin Vue/Nuxt).

import { formatNumber, formatUYU } from './format'
import { uteTariff } from './householdBills'
import {
  extraPowerMonthlyUyu,
  solarVerdict,
  type SolarGoal,
  type SolarInputs,
  type SolarObstacle,
  type SolarPlan,
  type SolarTariffSwitch,
  type SolarVerdict,
  type SolarWhatIfId,
} from './solarCalculator'
import { SOLAR_RULES } from './solarAssumptions'

/** Hasta un decimal, sin «,0»: 4,1 kW, 8 kW. */
export const solarNumber = (value: number, decimals = 1): string =>
  Number(value.toFixed(decimals)).toLocaleString('es-UY', { maximumFractionDigits: decimals })

/** «7,3 años», «1 año», «menos de 1 año» o «más de 25 años». */
export function solarYears(years: number | null, horizonYears: number): string {
  if (years === null) return `más de ${horizonYears} años`
  if (years < 1) return 'menos de 1 año'
  const text = solarNumber(years)
  return text === '1' ? '1 año' : `${text} años`
}

export const solarPanels = (n: number): string => (n === 1 ? '1 panel' : `${n} paneles`)

export type SolarTone = 'success' | 'warning' | 'error'

export interface SolarHeadline {
  tone: SolarTone
  icon: string
  title: string
  body: string
}

/** Por debajo de esto, en pesos por mes, cambiar de tarifa no se menciona. */
const WORTH_SWITCHING_UYU = 100

/** Lo primero que se lee. Un sistema que UTE no habilitaría se dice antes que cualquier ahorro. */
export function solarHeadline(
  input: SolarInputs,
  plan: SolarPlan,
  obstacles: readonly SolarObstacle[],
  tariffSwitch: SolarTariffSwitch
): SolarHeadline {
  const years = solarYears(plan.paybackYears, input.assumptions.horizonYears)
  const kwh = `${formatNumber(input.kwhMonthly, 0)} kWh por mes`
  const system = solarPanels(plan.panels)
  const cap = obstacles.find(o => o.id === 'tope-anual')
  if (cap?.status === 'bloquea') {
    return {
      tone: 'error',
      icon: 'mdi-close-circle-outline',
      title: 'Ese sistema es demasiado grande',
      body: `Generaría ${formatNumber(cap.value, 0)} kWh por año y consumís ${formatNumber(cap.limit, 0)}. UTE pide que la generación estimada no supere tu consumo anual, así que no lo habilitaría de ese tamaño. Si lo hiciera, se pagaría en ${years}.`,
    }
  }
  const verdict = solarVerdict(plan.paybackYears)
  if (verdict === 'conviene') {
    // Contra la tarifa de hoy conviene, contra la que se consigue gratis no: no es un sí redondo.
    const tariffFirst =
      tariffSwitch.monthlySaving >= WORTH_SWITCHING_UYU &&
      solarVerdict(tariffSwitch.paybackYears) !== 'conviene'
    return {
      tone: tariffFirst ? 'warning' : 'success',
      icon: tariffFirst ? 'mdi-scale-balance' : 'mdi-check-circle-outline',
      title: tariffFirst ? 'Primero cambiá de tarifa' : 'Te conviene',
      body: `Con ${kwh}, ${system} se ${plan.panels === 1 ? 'paga' : 'pagan'} en ${years}. Es menos que los ${SOLAR_RULES.contractYears} años que dura el contrato por el que UTE te compra la energía que te sobra.`,
    }
  }
  if (verdict === 'justo') {
    return {
      tone: 'warning',
      icon: 'mdi-scale-balance',
      title: 'Da justo',
      body: `Con ${kwh}, ${system} se ${plan.panels === 1 ? 'paga' : 'pagan'} en ${years}. El contrato por el que UTE te compra la energía dura ${SOLAR_RULES.contractYears}: después nadie garantiza el precio.`,
    }
  }
  return {
    tone: 'error',
    icon: 'mdi-close-circle-outline',
    title: 'No te conviene',
    body:
      plan.paybackYears === null
        ? `Con ${kwh}, lo que ahorrás no alcanza para recuperar la plata en ${input.assumptions.horizonYears} años.`
        : `Con ${kwh}, recuperar la plata lleva ${years}. El contrato por el que UTE te compra la energía dura ${SOLAR_RULES.contractYears}.`,
  }
}

/** Un sistema muy grande obliga a contratar más potencia y puede encarecer la factura. */
export function solarBillChange(
  billBefore: number,
  monthlySaving: number
): { label: string; value: string; note: string } {
  const rises = Math.round(monthlySaving) < 0
  const range = `de ${formatUYU(billBefore, 0)} a ${formatUYU(billBefore - monthlySaving, 0)}`
  return {
    label: rises ? 'Pagás de más por mes' : 'Ahorro por mes',
    value: formatUYU(Math.abs(monthlySaving), 0),
    note: `La factura ${rises ? 'sube' : 'baja'} ${range}`,
  }
}

/** Cambiar de tarifa no cuesta nada, así que va al lado del veredicto cuando mueve la factura. */
export function solarTariffTip(
  { tariff, monthlySaving, paybackYears }: SolarTariffSwitch,
  verdict: SolarVerdict,
  horizonYears: number
): string {
  if (monthlySaving < WORTH_SWITCHING_UYU) return ''
  const change = `Pasarte a la ${uteTariff(tariff).shortName} bajaría la factura unos ${formatUYU(monthlySaving, 0)} por mes sin comprar nada.`
  return verdict === 'no'
    ? change
    : `${change} Contra esa factura más baja, los paneles se recuperan en ${solarYears(paybackYears, horizonYears)}.`
}

export const SOLAR_GOALS: readonly { id: SolarGoal; label: string; hint: string }[] = Object.freeze(
  [
    {
      id: 'ahorro',
      label: 'Ahorrar más',
      hint: 'El tamaño que más plata te deja a lo largo de los años.',
    },
    {
      id: 'gastar-menos',
      label: 'Gastar poco',
      hint: 'El sistema más barato que se paga dentro de los 10 años del contrato, si hay uno.',
    },
    {
      id: 'cubrir',
      label: 'Cubrir mi consumo',
      hint: 'Generar en el año casi lo mismo que consumís, el máximo que admite UTE.',
    },
    {
      id: 'potencia-actual',
      label: 'No subir la potencia',
      hint: 'El que más te deja sin pasar la potencia que ya tenés contratada.',
    },
  ]
)

export interface SolarCheck {
  id: SolarObstacle['id']
  ok: boolean
  title: string
  body: string
}

/** Cada límite de UTE contra este sistema, en palabras. */
export function solarCheck(
  obstacle: SolarObstacle,
  input: SolarInputs,
  plan: SolarPlan
): SolarCheck {
  const ok = obstacle.status === 'ok'
  const value = solarNumber(obstacle.value)
  const limit = solarNumber(obstacle.limit)
  const phase = input.phase === 'mono' ? 'en monofásico' : 'en trifásico de 230 V'
  switch (obstacle.id) {
    case 'tope-anual':
      return {
        id: obstacle.id,
        ok,
        title: ok ? 'Genera menos de lo que consumís' : 'Genera más de lo que consumís',
        body: `${formatNumber(obstacle.value, 0)} kWh por año contra ${formatNumber(obstacle.limit, 0)}. ${
          ok
            ? 'UTE lo pide para habilitarlo.'
            : 'UTE no lo habilita así: bajá la cantidad de paneles.'
        }`,
      }
    case 'potencia':
      return {
        id: obstacle.id,
        ok,
        title: ok
          ? 'Tu potencia contratada alcanza'
          : `Hay que subir la potencia contratada a ${value} kW`,
        body: ok
          ? `El sistema es de ${value} kW y tenés ${limit} kW.`
          : `Hoy tenés ${limit} kW. Son ${formatUYU(extraPowerMonthlyUyu(input, plan.panels), 0)} más por mes, ya descontados del ahorro.`,
      }
    case 'corriente':
      return {
        id: obstacle.id,
        ok,
        title: ok
          ? `No pasa de ${SOLAR_RULES.maxAmps} A por fase`
          : `Pasa de ${SOLAR_RULES.maxAmps} A por fase: UTE lo tiene que estudiar`,
        body: ok
          ? `El límite para conectarse sin estudio es de ${limit} kW ${phase}.`
          : `El límite es de ${limit} kW ${phase} y el sistema es de ${value} kW. Si hacen falta obras en la red, las pagás vos. Preguntalo antes de señar.`,
      }
  }
}

export const SOLAR_WHAT_IF_LABELS: Readonly<Record<SolarWhatIfId, string>> = Object.freeze({
  'precio-bajo': 'Conseguís el sistema 20 % más barato',
  'precio-alto': 'Te sale 25 % más caro',
  'reforma-2027': 'Rigen las reglas que la prensa anuncia para 2027',
  'sin-venta': 'UTE deja de comprarte cuando vence el contrato',
  mediodia: 'Pasás parte del consumo a las horas de sol',
  'menos-sol': 'Los paneles generan 10 % menos',
})

export const SOLAR_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Setiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const
