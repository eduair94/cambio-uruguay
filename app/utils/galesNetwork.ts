// Lo que Cambio Gales publica de cada local en su sitio y el registro del BCU no trae: el WhatsApp.
// Leído el `GALES_READ` en `GALES_BRANCHES_URL` (`branchCorrections.ts`, donde están sus horarios).
//
// Módulo PURO (imports relativos): lo usan la página, `casaAccessData.ts` y los tests.

import { parseWeekendHours } from './branchHours'
import type { BranchPage } from './branches'

interface GalesLocal {
  /** Código de la sucursal en el registro del BCU. */
  id: string
  slug: string
  /** E.164 sin «+». */
  whatsapp: string
}

const GALES_LOCALS: readonly GalesLocal[] = [
  {
    id: '2566-5',
    slug: 'cambio-gales-av-dr-luis-alberto-de-herrera-1248-local-020',
    whatsapp: '59899493872',
  },
  { id: '2566-1', slug: 'cambio-gales-av-18-de-julio-1046', whatsapp: '59892300889' },
  { id: '2566-3', slug: 'cambio-gales-av-gorlero-esq-29', whatsapp: '59891899304' },
  { id: '2566-4', slug: 'cambio-gales-rincon-483', whatsapp: '59891772177' },
  { id: '2566-6', slug: 'cambio-gales-21-de-setiembre-2850', whatsapp: '59898664990' },
  { id: '2566-7', slug: 'cambio-gales-av-alfredo-arocena-1625', whatsapp: '59892319990' },
  {
    id: '2566-10',
    slug: 'cambio-gales-avda-de-las-americas-6000-local-003',
    whatsapp: '59891411611',
  },
  { id: '2566-8', slug: 'cambio-gales-juan-carlos-patron-1804-bis', whatsapp: '59891500004' },
  { id: '2566-18', slug: 'cambio-gales-avenida-brasil-521', whatsapp: '59891437488' },
]

/** El WhatsApp de cada local por el slug de su ficha. */
export const GALES_BRANCH_WHATSAPP: Readonly<Record<string, string>> = Object.fromEntries(
  GALES_LOCALS.map(local => [local.slug, local.whatsapp])
)

/** El WhatsApp de una fila de la tabla de sucursales; `null` si el local no publica uno. */
export function galesWhatsapp(id: unknown): { href: string; label: string } | null {
  const number = GALES_LOCALS.find(local => local.id === String(id))?.whatsapp
  if (!number) return null
  const label = `0${number.slice(3)}`.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3')
  return { href: `https://wa.me/${number}`, label }
}

export interface GalesWeekend {
  /** Los que abren los siete días, con su horario. */
  sunday: { slug: string; address: string; hours: string }[]
  /** Cuántos abren el sábado y no el domingo. */
  saturdayOnly: number
}

/** Qué locales abren el fin de semana, según el horario que muestra cada ficha. */
export function galesWeekend(
  branches: readonly Pick<BranchPage, 'slug' | 'addressLabel' | 'hoursLabel'>[]
): GalesWeekend {
  const read = branches.map(branch => ({ branch, days: parseWeekendHours(branch.hoursLabel) }))
  return {
    sunday: read
      .filter(({ days }) => days.sunday === 'open')
      .map(({ branch }) => ({
        slug: branch.slug,
        address: branch.addressLabel,
        hours: branch.hoursLabel,
      })),
    saturdayOnly: read.filter(({ days }) => days.saturday === 'open' && days.sunday !== 'open')
      .length,
  }
}
