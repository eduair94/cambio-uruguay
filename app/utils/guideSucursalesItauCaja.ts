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
      body: `Sólo ${conCaja.length} de las ${total} sucursales de Itaú marcan «Cajas» entre sus servicios: ${mvdConCaja.length} en Montevideo y ${interiorConCaja.length} en el interior.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Montevideo (de ${mvd.length} sucursales):** ${enumerar(conDireccion(mvdConCaja))}.`,
            `**Interior (de ${interior.length} sucursales):** ${enumerar(conDireccion(interiorConCaja))}.`,
            `**Atención con personal:** en todas las que tienen caja, ${conCaja[0]?.attentionHours ?? 'lunes a viernes'}.`,
            '**Autoservicio:** abre más tarde, hasta las 19 o las 20 según la sucursal.',
          ],
        },
        {
          type: 'text',
          text: `Los datos salen del listado de sucursales que publica el propio banco, consultado el ${fecha(ITAU_VERIFIED_AT)}.`,
        },
      ],
      table: { headers: HEADERS, rows: conCaja.map(fila) },
    },
    {
      heading: `Las ${sinCaja.length} sucursales sin caja: qué hay en cada una`,
      body: `Las otras ${sinCaja.length} sucursales no tienen caja. Todas tienen lobby de autoservicio y algunas suman atención al cliente, pero no operan en efectivo en ventanilla.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Sólo autoservicio, sin personal (${soloAutoservicio.length}):** ${enumerar(nombres(soloAutoservicio))}.`,
            `**También con atención al cliente (${sinCaja.length - soloAutoservicio.length}):** ${enumerar(nombres(sinCaja.filter(b => b.attentionHours)))}.`,
            `**Horario de esa atención:** ${sinCaja.find(b => b.attentionHours)?.attentionHours ?? 'lunes a viernes'}. Sirve para gestiones con un ejecutivo.`,
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si necesitás una caja',
          text: 'En estas sucursales no vas a poder hacer el trámite: vas a tener que ir a otra.',
        },
      ],
      table: { headers: HEADERS, rows: sinCaja.map(fila) },
    },
    {
      heading: 'Antes de ir: tres cosas que conviene saber',
      body: 'Para saber si hay caja, guiate por la lista del banco, no por la tabla de sucursales de este sitio. Si vas a mover una suma importante, llamá antes.',
      blocks: [
        {
          type: 'text',
          text: 'La tabla de este sitio sale del padrón del Banco Central, que no coincide con el listado del banco.',
        },
        {
          type: 'list',
          items: [
            '**De más en el padrón:** dependencias que la lista del banco no muestra al público, como la casa central de Dr. Luis Bonavita 1266.',
            '**De menos en el padrón:** algunas sucursales que el banco sí lista.',
            `**Accesibles, según el listado:** ${enumerar(nombres(accesibles))}.`,
            `**Con espacio exclusivo para clientes Personal Bank, según el listado:** ${enumerar(nombres(personalBank))}.`,
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Los servicios pueden cambiar sin aviso',
          text: `Antes de depositar o retirar una suma importante, llamá al ${ITAU_PHONE}, el teléfono que publica la misma página del banco.`,
        },
      ],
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
