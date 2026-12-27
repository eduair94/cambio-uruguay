/**
 * La red de atención del BROU como la publica el propio banco: qué sucursal tiene caja, qué días
 * abre y dónde están sus cajeros automáticos. El padrón del BCU, de donde sale la tabla de
 * `/sucursales/brou`, no trae ni las cajas ni los cajeros, y en algunas sucursales da otros días.
 *
 * Los datos (`brouNetworkData.json`, 40 KB) los importa sólo `/api/brou-network`: la página recibe
 * el departamento que muestra y no los diecinueve.
 */
import { BROU_HOURS_CORRECTIONS } from './branchCorrections'
import { deptKey } from './branches'
import type { SourceDiscrepancy } from './sourceDiscrepancy'

export const BROU_NETWORK_SOURCE = 'https://www.brou.com.uy/sucursales-y-servicios'
export const BROU_BCU_SOURCE =
  'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=1001'

export const NO_COUNTER = 'Sin atención al público'
export const ROUND_THE_CLOCK = '24 horas'
const EVERY_WEEKDAY = 'Lunes a viernes'

export interface BrouBranch {
  name: string
  address: string
  hours: string
  /** El banco le marca el servicio de caja. */
  cash: boolean
  /** El banco le marca una buzonera de depósitos. */
  deposit: boolean
}

export interface BrouAtm {
  place: string
  area: string
  address: string
  hours: string
}

export interface BrouDepartment {
  branches: BrouBranch[]
  atms: BrouAtm[]
}

export interface BrouNetworkData {
  readOn: string
  departments: Record<string, BrouDepartment>
}

export interface BrouNetworkView {
  readOn: string
  branches: BrouBranch[]
  atms: BrouAtm[]
  totals: { branches: number; cash: number; atms: number; allDay: number }
}

/** Una sucursal que atiende gente, pero no de lunes a viernes. */
export const opensSomeDays = (branch: BrouBranch) =>
  branch.hours !== NO_COUNTER && !branch.hours.startsWith(EVERY_WEEKDAY)

/**
 * Lo que muestra una página: un departamento entero o, sin `dept`, el país con los totales y sólo
 * las sucursales donde conviene mirar antes de ir. `null` si el departamento no existe.
 */
export function brouNetworkView(data: BrouNetworkData, dept?: string): BrouNetworkView | null {
  const all = Object.values(data.departments)
  const key = dept ? deptKey(dept) : ''
  if (key && !Object.hasOwn(data.departments, key)) return null
  const picked = key ? [data.departments[key]!] : all
  const branches = picked.flatMap(d => d.branches)
  const atms = picked.flatMap(d => d.atms)
  return {
    readOn: data.readOn,
    branches: dept ? branches : branches.filter(b => opensSomeDays(b) || b.hours === NO_COUNTER),
    atms: dept ? atms : [],
    totals: {
      branches: branches.length,
      cash: branches.filter(b => b.cash).length,
      atms: atms.length,
      allDay: atms.filter(a => a.hours === ROUND_THE_CLOCK).length,
    },
  }
}

interface BrouRow {
  id?: unknown
  fieldSources?: { hours?: { note: string; verifiedAt: string; registry?: string } }
}

const spoken = (hours: string) =>
  hours
    .replace(/\.$/, '')
    .replace(/Miercoles/g, 'Miércoles')
    .replace(/\s*hs\.?/g, ' h')
    .replace(/\bde 13a\b/g, 'de 13 a')
    .toLowerCase()

/** El aviso de un departamento donde el banco y el BCU dan otro horario; `null` si coinciden. */
export function brouHoursDiscrepancy(rows: readonly BrouRow[]): SourceDiscrepancy | null {
  const found = rows.flatMap(row => {
    const source = row.fieldSources?.hours
    const fix = BROU_HOURS_CORRECTIONS.find(c => c.id === String(row.id))
    return fix && source?.note === 'bank-hours'
      ? [{ ...fix, ...fix.own, checkedOn: source.verifiedAt }]
      : []
  })
  if (!found.length) return null
  const say = (pick: (fix: (typeof found)[number]) => string) =>
    found.length === 1
      ? spoken(pick(found[0]!))
      : found.map(fix => `${fix.name}: ${spoken(pick(fix))}`).join('; ')
  return {
    summary: `El horario de ${found.map(f => f.name).join(' y ')} no es el mismo en el banco y en el Banco Central.`,
    versions: [
      { source: 'El BROU', says: say(f => f.hours), url: BROU_NETWORK_SOURCE },
      { source: 'El registro del BCU', says: say(f => f.observed), url: BROU_BCU_SOURCE },
    ],
    advice: 'Mostramos el del banco. Antes de viajar, confirmalo al 1996.',
    checkedOn: found[0]!.checkedOn,
  }
}
