/**
 * Cuando Bankos y Tengui dicen cosas distintas del mismo beneficio.
 *
 * La página toma el número mayor de las dos fuentes y las dos se leen en «Condiciones y bases»,
 * pero hasta el 20/12/2026 nada avisaba que no coincidían: una farmacia de BROU decía «10 % los
 * miércoles, sábados y domingos» en una fuente y «15 % martes y jueves» en la otra, y la fila
 * mostraba 15 % sin más. Esto no arbitra cuál tiene razón (no hay cómo saberlo desde acá): lo
 * marca para que la persona lo confirme en la caja.
 *
 * Qué cuenta como contradicción, medido sobre el catálogo del 20/12/2026 (7.270 locales):
 *
 *  - Porcentajes: para el mismo emisor y el mismo medio de pago, NINGÚN porcentaje de la frase de
 *    Bankos aparece entre los de las ofertas de Tengui. Comparar sólo el máximo marcaba 123 pares,
 *    casi todos por un producto que Bankos no nombra («15 % con crédito Itaú» y Tengui con 25 %
 *    para Infinite y 15 % para el resto): eso es la misma promoción contada con más detalle.
 *  - Días: las dos fuentes restringen días y no son los mismos. «Sin dato» de un lado no
 *    contradice nada.
 *
 * Una frase de Bankos que en realidad armó la segunda fuente (`source: 'kingui'`) no es otra
 * opinión, y no se compara.
 */
import { dayRestrictionLabel } from './bankos'

export type ConflictKind = 'credit' | 'debit'

/** Lo que dice cada fuente de un emisor, en la forma que tienen el catálogo y las condiciones. */
export interface ConflictIssuerInput {
  bankos: { credit: string | null; debit: string | null; days: number[] | null } | null
  offers: ReadonlyArray<{
    kind: 'credit' | 'debit' | 'unknown'
    percentage: number | null
    days: number[] | null
    endsAt?: string | null
  }>
}

export interface SourceConflict {
  kind: ConflictKind
  /** Los porcentajes de cada fuente, de mayor a menor; vacíos si coinciden. */
  bankosPcts: number[]
  kinguiPcts: number[]
  /** Los días de cada fuente cuando no coinciden; null si coinciden o alguna no dice. */
  bankosDays: number[] | null
  kinguiDays: number[] | null
}

/** Los porcentajes que nombra una frase («20% … y 30% Off con Platinum» → 30, 20). */
export function percentagesIn(text: string | null | undefined): number[] {
  const found = new Set<number>()
  for (const m of String(text ?? '').matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*%/g)) {
    const value = Number(m[1]!.replace(',', '.'))
    if (value > 0 && value <= 100) found.add(value)
  }
  return [...found].sort((a, b) => b - a)
}

function sameDays(a: number[], b: number[]): boolean {
  const x = [...new Set(a)].sort()
  const y = [...new Set(b)].sort()
  return x.length === y.length && x.every((d, i) => d === y[i])
}

/** Lo que no coincide entre las dos fuentes para un emisor, por medio de pago. */
export function sourceConflicts(issuer: ConflictIssuerInput, today?: string): SourceConflict[] {
  const bankos = issuer.bankos
  if (!bankos) return []
  const live = issuer.offers.filter(o => !today || !o.endsAt || o.endsAt >= today)
  const out: SourceConflict[] = []
  for (const kind of ['credit', 'debit'] as const) {
    const text = kind === 'credit' ? bankos.credit : bankos.debit
    if (!text) continue
    const offers = live.filter(o => o.kind === kind)
    if (!offers.length) continue
    const bankosPcts = percentagesIn(text)
    const kinguiPcts = [
      ...new Set(offers.map(o => o.percentage).filter((p): p is number => p != null)),
    ].sort((a, b) => b - a)
    const pctClash =
      bankosPcts.length > 0 &&
      kinguiPcts.length > 0 &&
      !bankosPcts.some(p => kinguiPcts.includes(p))
    const restricted = (days: number[] | null | undefined) =>
      !!days && days.length > 0 && days.length < 7
    const kinguiDayList = [...new Set(offers.flatMap(o => (restricted(o.days) ? o.days! : [])))]
    const dayClash =
      restricted(bankos.days) &&
      kinguiDayList.length > 0 &&
      offers.every(o => restricted(o.days)) &&
      !sameDays(bankos.days!, kinguiDayList)
    if (!pctClash && !dayClash) continue
    out.push({
      kind,
      bankosPcts: pctClash ? bankosPcts : [],
      kinguiPcts: pctClash ? kinguiPcts : [],
      bankosDays: dayClash ? [...bankos.days!].sort((a, b) => a - b) : null,
      kinguiDays: dayClash ? kinguiDayList.sort((a, b) => a - b) : null,
    })
  }
  return out
}

function pctList(values: number[]): string {
  const parts = values.map(v => `${String(v).replace('.', ',')} %`)
  return parts.length <= 1
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} o ${parts[parts.length - 1]}`
}

/** «Bankos dice 15 % y Tengui 25 % con crédito», en una línea. */
export function sourceConflictLabel(conflict: SourceConflict): string {
  const how = conflict.kind === 'credit' ? 'con crédito' : 'con débito'
  const parts: string[] = []
  if (conflict.bankosPcts.length)
    parts.push(
      `Bankos dice ${pctList(conflict.bankosPcts)} y Tengui ${pctList(conflict.kinguiPcts)} ${how}`
    )
  if (conflict.bankosDays && conflict.kinguiDays) {
    const b = dayRestrictionLabel(conflict.bankosDays).replace(/^solo /, '')
    const k = dayRestrictionLabel(conflict.kinguiDays).replace(/^solo /, '')
    parts.push(
      conflict.bankosPcts.length
        ? `y en los días: ${b} contra ${k}`
        : `Bankos dice ${b} y Tengui ${k} ${how}`
    )
  }
  return parts.join(' ')
}
