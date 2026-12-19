/**
 * Las sucursales de Itaú Uruguay con lo que ofrece cada una (caja, autoservicio, atención,
 * accesibilidad, Personal Bank), copiado de la página oficial del banco. Lo compone
 * `/guias/sucursales-itau-con-caja-uruguay`; el padrón del BCU no trae este dato.
 */

import { deptKey } from './branches'

export interface ItauBranch {
  name: string
  address: string
  /** Departamento como se escribe en prosa. */
  dept: string
  region: 'Montevideo' | 'Interior'
  cashDesk: boolean
  /** Horario de atención (caja y atención al cliente); `null` si sólo hay autoservicio. */
  attentionHours: string | null
  selfServiceHours: string
  accessible: boolean
  personalBank: boolean
}

export const ITAU_SOURCE = {
  label: 'Itaú Uruguay — Sucursales (listado oficial con los servicios de cada una)',
  url: 'https://www.itau.com.uy/inst/sucursales.html',
}
export const ITAU_VERIFIED_AT = '2026-12-06'
/** Última relectura de la misma página, sin cambios; la cita el aviso de `/sucursales/itau`. */
export const ITAU_RECHECKED_AT = '2026-12-19'
/** Teléfono que publica el pie de la misma página. */
export const ITAU_PHONE = '1784'

const H14 = 'lunes a viernes de 10 a 14 h'
const S20 = 'lunes a viernes de 10 a 20 h'
const S19 = 'lunes a viernes de 10 a 19 h'

type Flags = Partial<Pick<ItauBranch, 'cashDesk' | 'accessible' | 'personalBank'>>

const branch = (
  name: string,
  address: string,
  dept: string,
  attentionHours: string | null,
  selfServiceHours: string,
  flags: Flags = {}
): ItauBranch => ({
  name,
  address,
  dept,
  region: dept === 'Montevideo' ? 'Montevideo' : 'Interior',
  cashDesk: flags.cashDesk ?? false,
  attentionHours,
  selfServiceHours,
  accessible: flags.accessible ?? false,
  personalBank: flags.personalBank ?? false,
})

const M = 'Montevideo'

export const ITAU_BRANCHES: readonly ItauBranch[] = [
  branch('El Gaucho', 'Constituyente 1426', M, H14, S20, { accessible: true }),
  branch('Rivera', 'Av. Gral. Rivera 2756', M, null, S20),
  branch('Aguada', 'Av. Libertador 2084', M, H14, S20),
  branch('Avenida Italia', 'Av. Italia 3894', M, H14, S20),
  branch('Carrasco', 'Gabriel Otero 6402', M, H14, S20, { cashDesk: true, personalBank: true }),
  branch('Ciudad Vieja', 'Zabala 1463', M, H14, S19, { cashDesk: true }),
  branch('Goes', 'Av. Gral. Flores 2966', M, null, S20),
  branch('Millán', 'Bv. Gral. Artigas 3967', M, H14, S20),
  branch('Pocitos', 'J. B. Blanco 876', M, H14, S20),
  branch('Portal Américas', 'Av. de las Américas 6000', M, null, S20, { accessible: true }),
  branch('Puerto del Buceo', '26 de Marzo 3544', M, H14, S20, {
    cashDesk: true,
    personalBank: true,
  }),
  branch('Punta Carretas', 'García Cortinas 2357', M, H14, S20, {
    cashDesk: true,
    personalBank: true,
  }),
  branch('Rondeau', 'Av. Gral. Rondeau 1502', M, null, S20),
  branch('Tres Cruces', 'Avelino Miranda 2467', M, H14, S20, { cashDesk: true }),
  branch('Colonia', 'General Flores 558', 'Colonia', H14, S19, {
    accessible: true,
    personalBank: true,
  }),
  branch('Gorlero', 'Juan Gorlero entre calles 19 y 17', 'Maldonado', H14, S20, {
    cashDesk: true,
    accessible: true,
    personalBank: true,
  }),
  branch('Mercedes', 'Artigas 231', 'Soriano', H14, S19, { cashDesk: true }),
  branch('Paysandú', '18 de Julio 1051', 'Paysandú', H14, S19, { cashDesk: true }),
  branch('Roosevelt', 'Av. París 21 esq. Roosevelt', 'Maldonado', H14, S20, { cashDesk: true }),
  branch('Salto', 'Av. Uruguay 701', 'Salto', H14, S19, { cashDesk: true }),
  branch('Tacuarembó', '18 de Julio 290', 'Tacuarembó', H14, S19, { cashDesk: true }),
]

export interface ItauCashDeskSummary {
  /** Sucursales del listado del banco en el ámbito pedido (el país o un departamento). */
  listed: readonly ItauBranch[]
  withCash: readonly ItauBranch[]
  /** Las del país con caja, para un departamento donde el banco no lista ninguna con caja. */
  elsewhere: readonly ItauBranch[]
}

/** Qué sucursales tienen caja, en todo el país o en un departamento (por `deptKey`). */
export function itauCashDeskSummary(dept?: string): ItauCashDeskSummary {
  const wanted = dept ? deptKey(dept) : ''
  const listed = wanted ? ITAU_BRANCHES.filter(b => deptKey(b.dept) === wanted) : ITAU_BRANCHES
  const withCash = listed.filter(b => b.cashDesk)
  const elsewhere = withCash.length ? [] : ITAU_BRANCHES.filter(b => b.cashDesk)
  return { listed, withCash, elsewhere }
}

const listar = (items: readonly string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`

/** «Gorlero (Maldonado)», pero «Salto» a secas: el nombre ya es el departamento. */
const conDepto = (b: ItauBranch) =>
  deptKey(b.name) === deptKey(b.dept) ? b.name : `${b.name} (${b.dept})`

/** El aviso de caja que va arriba de la tabla del padrón en `/sucursales/itau[/<dept>]`. */
export function itauCashDeskNote(dept?: string, label?: string): { heading: string; body: string } {
  const all = itauCashDeskSummary()
  const conCaja = all.withCash.length
  const total = all.listed.length
  if (!dept) {
    return {
      heading: '¿Qué sucursales de Itaú tienen caja?',
      body: `Sólo ${conCaja} de las ${total} sucursales que lista Itaú tienen caja: ${listar(all.withCash.map(b => (b.region === 'Montevideo' ? b.name : conDepto(b))))}. En las otras ${total - conCaja} hay autoservicio y, en algunas, atención al cliente, pero no ventanilla para operar en efectivo.`,
    }
  }
  const where = label || dept
  const here = itauCashDeskSummary(dept)
  const heading = `¿Qué sucursales de Itaú en ${where} tienen caja?`
  const otras = listar(all.withCash.map(conDepto))
  if (!here.listed.length) {
    return {
      heading,
      body: `El listado de Itaú no muestra sucursales en ${where}. Las ${conCaja} que tienen caja son ${otras}.`,
    }
  }
  if (!here.withCash.length) {
    const n = here.listed.length
    return {
      heading,
      body: `${n === 1 ? `La sucursal que lista Itaú en ${where} (${here.listed[0]!.address}) no tiene caja` : `Ninguna de las ${n} sucursales que lista Itaú en ${where} tiene caja`}: hay autoservicio${here.listed.some(b => b.attentionHours) ? ' y atención al cliente' : ''}, pero no ventanilla para operar en efectivo. Las ${conCaja} que tienen caja son ${otras}.`,
    }
  }
  const n = here.listed.length
  const c = here.withCash.length
  const lista = listar(here.withCash.map(b => `${b.name} (${b.address})`))
  return {
    heading,
    body:
      c === n
        ? `${n === 1 ? `La sucursal que lista Itaú en ${where} tiene caja` : `Las ${n} sucursales que lista Itaú en ${where} tienen caja`}: ${lista}. La atención con personal es de ${here.withCash[0]!.attentionHours}.`
        : `${c === 1 ? `Sólo 1 de las ${n} sucursales que lista Itaú en ${where} tiene caja` : `Sólo ${c} de las ${n} sucursales que lista Itaú en ${where} tienen caja`}: ${lista}. En las otras ${n - c} hay autoservicio y, en algunas, atención al cliente, pero no ventanilla para operar en efectivo. La atención con personal es de ${here.withCash[0]!.attentionHours}.`,
  }
}
