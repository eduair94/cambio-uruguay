/**
 * Las sucursales de Itaú Uruguay con lo que ofrece cada una (caja, autoservicio, atención,
 * accesibilidad, Personal Bank), copiado de la página oficial del banco. Lo compone
 * `/guias/sucursales-itau-con-caja-uruguay`; el padrón del BCU no trae este dato.
 */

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
