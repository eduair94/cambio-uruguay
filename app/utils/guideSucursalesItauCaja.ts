// 2026-12-06: qué sucursales de Itaú tienen caja. El padrón del BCU que dibuja /sucursales/itau no
// trae el dato; el listado oficial del banco sí. Los datos viven en `utils/itauSucursales.ts`.
import type { Guide } from './guides'
import {
  ITAU_BRANCHES,
  ITAU_PHONE,
  ITAU_SOURCE,
  ITAU_VERIFIED_AT,
  type ItauBranch,
} from './itauSucursales'

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

const fecha = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return `${day === 1 ? '1.º' : day} de ${MESES[month - 1]} de ${year}`
}

const enumerar = (items: readonly string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`

const total = ITAU_BRANCHES.length
const conCaja = ITAU_BRANCHES.filter(b => b.cashDesk)
const sinCaja = ITAU_BRANCHES.filter(b => !b.cashDesk)
const soloAutoservicio = sinCaja.filter(b => !b.attentionHours)
const mvd = ITAU_BRANCHES.filter(b => b.region === 'Montevideo')
const mvdConCaja = mvd.filter(b => b.cashDesk)
const interior = ITAU_BRANCHES.filter(b => b.region === 'Interior')
const interiorConCaja = interior.filter(b => b.cashDesk)
const accesibles = ITAU_BRANCHES.filter(b => b.accessible)
const personalBank = ITAU_BRANCHES.filter(b => b.personalBank)

const lugar = (b: ItauBranch) => (b.region === 'Montevideo' ? b.address : `${b.address}, ${b.dept}`)
const nombres = (list: readonly ItauBranch[]) => list.map(b => b.name)
const conDireccion = (list: readonly ItauBranch[]) => list.map(b => `${b.name} (${lugar(b)})`)

const fila = (b: ItauBranch) => [
  b.name,
  lugar(b),
  b.cashDesk ? 'Sí' : 'No',
  b.attentionHours ?? 'Sin atención con personal',
  b.selfServiceHours,
]

const HEADERS = ['Sucursal', 'Dirección', 'Caja', 'Atención (caja y cliente)', 'Autoservicio']

export const sucursalesItauCajaGuide: Guide = {
  slug: 'sucursales-itau-con-caja-uruguay',
  title: `Itaú: ${conCaja.length} de sus ${total} sucursales tienen caja`,
  description: `Itaú tiene caja en ${conCaja.length} de sus ${total} sucursales: ${mvdConCaja.length} en Montevideo y ${interiorConCaja.length} en el interior. Cuáles son, dirección y horario, y qué hay en las demás.`,
  tag: 'BANCOS',
  updatedAt: ITAU_VERIFIED_AT,
  sections: [
    {
      heading: `Las ${conCaja.length} sucursales de Itaú que tienen caja`,
      body: `Según el listado de sucursales que publica el propio banco, consultado el ${fecha(ITAU_VERIFIED_AT)}, Itaú tiene ${total} sucursales y sólo ${conCaja.length} marcan «Cajas» entre sus servicios. En Montevideo son ${mvdConCaja.length} de ${mvd.length}: ${enumerar(conDireccion(mvdConCaja))}. En el interior son ${interiorConCaja.length} de ${interior.length}: ${enumerar(conDireccion(interiorConCaja))}. En todas, la atención con personal es de ${conCaja[0]?.attentionHours ?? 'lunes a viernes'}; el autoservicio abre más tarde, hasta las 19 o las 20 según la sucursal.`,
      table: { headers: HEADERS, rows: conCaja.map(fila) },
    },
    {
      heading: `Las ${sinCaja.length} sucursales sin caja: qué hay en cada una`,
      body: `Las otras ${sinCaja.length} no tienen caja. ${soloAutoservicio.length} son sólo autoservicio, sin atención con personal: ${enumerar(nombres(soloAutoservicio))}. Las ${sinCaja.length - soloAutoservicio.length} restantes (${enumerar(nombres(sinCaja.filter(b => b.attentionHours)))}) tienen además atención al cliente de ${sinCaja.find(b => b.attentionHours)?.attentionHours ?? 'lunes a viernes'}, que sirve para gestiones con un ejecutivo pero no para operar en efectivo en ventanilla. Todas tienen lobby de autoservicio. Si vas a una de estas para algo que necesita una caja, vas a tener que ir a otra.`,
      table: { headers: HEADERS, rows: sinCaja.map(fila) },
    },
    {
      heading: 'Antes de ir: tres cosas que conviene saber',
      body: `Primero, el listado del banco y el padrón del Banco Central no coinciden, y la tabla de sucursales de este sitio sale del padrón: ahí figuran dependencias que la lista del banco no muestra al público, como la casa central de Dr. Luis Bonavita 1266, y faltan algunas que el banco sí lista. Para saber si hay caja, la referencia es la lista del banco. Segundo, la marca de servicios puede cambiar sin aviso: si vas a depositar o retirar una suma importante, llamá antes al ${ITAU_PHONE}, el teléfono que publica la misma página. Tercero, el listado marca como accesibles ${enumerar(nombres(accesibles))}, y con espacio exclusivo para clientes Personal Bank ${enumerar(nombres(personalBank))}.`,
      links: [
        { label: 'Sucursales de Itaú según el BCU', to: '/sucursales/itau' },
        { label: 'Retirar efectivo en Uruguay', to: '/retirar-efectivo-uruguay' },
      ],
    },
  ],
  faqs: [
    {
      q: '¿Qué sucursales de Itaú tienen caja en Montevideo?',
      a: `${enumerar(conDireccion(mvdConCaja))}, según el listado oficial del banco consultado el ${fecha(ITAU_VERIFIED_AT)}. Atienden en caja de ${mvdConCaja[0]?.attentionHours ?? 'lunes a viernes'}.`,
    },
    {
      q: '¿Qué sucursales de Itaú tienen caja en el interior?',
      a: `${enumerar(conDireccion(interiorConCaja))}. La de Colonia no tiene caja: tiene atención al cliente y autoservicio.`,
    },
    {
      q: '¿Cuál es el horario de caja de Itaú?',
      a: `En las ${conCaja.length} sucursales con caja, ${conCaja[0]?.attentionHours ?? 'lunes a viernes'}. El autoservicio sigue abierto después, hasta las 19 o las 20 según la sucursal, y los sábados el listado no publica horario.`,
    },
    {
      q: '¿Itaú Pocitos tiene caja?',
      a: 'No. Según el listado del banco, la sucursal de Pocitos (J. B. Blanco 876) tiene atención al cliente y autoservicio, pero no caja. Con caja, en los barrios vecinos, están Punta Carretas (García Cortinas 2357) y Puerto del Buceo (26 de Marzo 3544).',
    },
  ],
  related: [
    { label: 'Mejores bancos de Uruguay', to: '/mejores-bancos-uruguay' },
    { label: 'Cambiar dólares de Itaú en Prex', to: '/cambiar-dolares-itau-prex-uruguay' },
    { label: 'Comisiones de transferencia', to: '/comisiones-de-transferencia-uruguay' },
    { label: 'Abrir una cuenta bancaria', to: '/guias/abrir-una-cuenta-bancaria-uruguay' },
  ],
  sources: [{ ...ITAU_SOURCE, publisher: 'Itaú Uruguay' }],
}
