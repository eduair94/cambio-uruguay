// «¿Le conviene tomarte?»: the subsidy a company gets for hiring the reader under the Ley de Empleo
// Integral (Ley 20.506), as the Decreto 276/026 sets it. PURE module: no Vue or Nuxt, relative imports only.
//
// Read article by article on 2026-12-23. Articles 17 to 24 fix the percentages, 25 says that only the
// highest one counts, 16 the cap, 27 for how long. The age limit of the older group is «mayores de 45»,
// so someone who is 45 is not in it yet.

import type { Term } from './countedOptions'
import { BPC_2026 } from './irpfCasos'

export const SUBSIDY_CAP_BPC = 3.7
export const SUBSIDY_CAP_2026 = Math.round(SUBSIDY_CAP_BPC * BPC_2026)

/** Groups that get the subsidy at any age. The first two only wait for the six months, like the rest. */
export const SUBSIDY_GROUPS = [
  { id: 'jefa', label: 'Soy mujer y jefa de un hogar monoparental' },
  { id: 'afro', label: 'Soy afrodescendiente' },
  { id: 'cuidado', label: 'Tengo a cargo a un menor de 15 con discapacidad' },
  { id: 'discapacidad', label: 'Tengo una discapacidad' },
  { id: 'trans', label: 'Soy una persona trans' },
  { id: 'liberado', label: 'Salí de la cárcel hace menos de 3 años' },
] as const satisfies readonly Term[]
export type SubsidyGroup = (typeof SUBSIDY_GROUPS)[number]['id']

export interface SubsidyAnswers {
  age: number | null
  /** Whole months without a registered job. */
  months: number | null
  woman: boolean
  /** The household's income is under the line the law uses. */
  vulnerable: boolean
  groups: readonly SubsidyGroup[]
}

export type SubsidyResult =
  | { kind: 'incomplete' }
  /** `percent` as the decree writes it: 25, 33.3, 50, 66.6 or 80. */
  | { kind: 'yes'; percent: number; articles: readonly number[] }
  /** The group is right and the time without a job is not there yet: subsidised after `months`. */
  | { kind: 'soon'; months: number; percent: number }
  | { kind: 'no' }

const HIGHEST: Partial<Record<SubsidyGroup, number>> = { discapacidad: 22, trans: 23, liberado: 24 }

interface Entry {
  article: number
  /** The months without a job have to be MORE than this. */
  over: number
}

function entries({ age, woman, groups }: SubsidyAnswers): Entry[] {
  const found: Entry[] = []
  if (age! >= 15 && age! <= 29) found.push({ article: 17, over: age! <= 24 ? 3 : 6 })
  if (woman && groups.includes('jefa')) found.push({ article: 18, over: 6 })
  if (age! > 45) found.push({ article: 19, over: 6 })
  if (groups.includes('afro')) found.push({ article: 20, over: 6 })
  if (groups.includes('cuidado')) found.push({ article: 21, over: 6 })
  return found
}

export function hiringSubsidy(answers: SubsidyAnswers): SubsidyResult {
  const { age, months, woman, vulnerable, groups } = answers
  if (age === null || months === null || age < 15) return { kind: 'incomplete' }

  const highest = groups.flatMap(group => HIGHEST[group] ?? [])
  if (highest.length) return { kind: 'yes', percent: 80, articles: highest }

  const found = entries(answers)
  if (!found.length) return { kind: 'no' }
  if (vulnerable) {
    return { kind: 'yes', percent: woman ? 66.6 : 50, articles: found.map(entry => entry.article) }
  }
  const percent = woman ? 33.3 : 25
  const reached = found.filter(entry => months > entry.over)
  if (reached.length) {
    return { kind: 'yes', percent, articles: reached.map(entry => entry.article) }
  }
  return { kind: 'soon', months: Math.min(...found.map(entry => entry.over)), percent }
}

export const percentText = (percent: number): string => `${String(percent).replace('.', ',')} %`

/** What the reader can say or write to an employer. Short, and with the name of the law to look it up. */
export const subsidyMessage = (percent: number): string =>
  `Si me contratan por la Ley de Empleo Integral (Ley 20.506), la empresa puede pedir un subsidio del ${percentText(percent)} de mi sueldo mientras dura el contrato, de 6 a 12 meses. Lo autoriza la Dirección Nacional de Empleo del Ministerio de Trabajo.`
