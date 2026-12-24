// app/utils/rentalBarrioCopy.ts
// Los textos de /alquiler/<departamento>/<barrio>: título, descripción, intro, ranking y FAQ.
// Puro (sin Vue ni I/O) para que cada regla de copy se pruebe en vitest. Una pregunta frecuente
// sólo existe si hay un dato que la conteste: nada de "consultá con una inmobiliaria".
import type { FaqItem } from './faqAnswers'
import type { IneBarrioRent } from './ineBarrioRents'
import type { RentalBarrioCell, RentalBarrioPage as FullBarrioPage } from './rentalBarrio'
import { rentalMoney } from './rentalPresentation'
import type { RentalCurrency } from './rentals'
import type { RentalZoneBedrooms, RentalZonePropertyType } from './rentalZoneTypes'

/** Lo que llega al cliente: las grafías crudas se quedan en el servidor. */
type RentalBarrioPage = Omit<FullBarrioPage, 'spellings'>

export const BEDROOM_LABEL: Record<RentalZoneBedrooms, string> = {
  any: 'Todos',
  '0': 'Monoambiente',
  '1': '1 dormitorio',
  '2': '2 dormitorios',
  '3': '3 dormitorios',
  '4plus': '4 o más dormitorios',
}

/** Presupuesto del `<title>` medido CON la marca, como `tests/unit/seoTitleBudget.test.ts`. */
const MAX_TITLE = 60
const MAX_DESCRIPTION = 155
/** Espejo del titleTemplate de app.vue: la marca se agrega sólo si no está ya. */
const withBrand = (title: string) =>
  /cambio uruguay/i.test(title) ? title : `${title} | Cambio Uruguay`

const uyu = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
const dateFormat = new Intl.DateTimeFormat('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Montevideo',
})

export function formatUyu(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `$ ${uyu.format(value)}`
}

/** What a card of "Avisos recientes" knows about its cost, from ONE advert. */
export interface RentalBarrioCardCost {
  currency: RentalCurrency
  commonExpenses: number | null
  commonExpensesCurrency: RentalCurrency | null
  totalUyu: number | null
}

/**
 * The line under the rent: "+ $ 13.400 de gastos comunes = $ 55.400 por mes". A total that needed
 * a dollar conversion says "≈"; zero gastos comunes only when the advert publishes it.
 */
export function rentalBarrioCardCost(card: RentalBarrioCardCost): string {
  const { commonExpenses: expenses, commonExpensesCurrency: expensesCurrency } = card
  if (expenses === 0) return 'Sin gastos comunes'
  if (expenses === null || !(expenses > 0) || !expensesCurrency)
    return 'Gastos comunes no informados'
  const line = `+ ${rentalMoney(expenses, expensesCurrency)} de gastos comunes`
  if (card.totalUyu === null || !Number.isFinite(card.totalUyu)) return line
  const converted = card.currency === 'USD' || expensesCurrency === 'USD'
  return `${line} ${converted ? '≈' : '='} ${formatUyu(card.totalUyu)} por mes`
}

/** "4 de octubre de 2026" desde `rentalDataAsOf` (o `generatedAt`), en hora de Montevideo. */
export function rentalBarrioDate(
  page: Pick<RentalBarrioPage, 'rentalDataAsOf' | 'generatedAt'>
): string | null {
  const raw = page.rentalDataAsOf ?? page.generatedAt
  const time = Date.parse(raw ?? '')
  return Number.isFinite(time) ? dateFormat.format(new Date(time)) : null
}

const cellOf = (
  page: RentalBarrioPage,
  type: RentalZonePropertyType,
  bedrooms: RentalZoneBedrooms
) =>
  page.cells.find(
    cell =>
      cell.propertyType === type && cell.bedrooms === bedrooms && cell.prices.rent.median !== null
  ) ?? null

/** "apartamento de 2 dormitorios", "monoambiente", "casa". */
function subject(type: RentalZonePropertyType, bedrooms: RentalZoneBedrooms): string {
  if (bedrooms === '0') return 'monoambiente'
  if (bedrooms === 'any') return type
  return `${type} de ${BEDROOM_LABEL[bedrooms]}`
}

const range = (cell: RentalBarrioCell) => {
  const { p25, p75 } = cell.prices.rent
  return p25 !== null && p75 !== null ? ` (entre ${formatUyu(p25)} y ${formatUyu(p75)})` : ''
}

type BarrioName = Pick<RentalBarrioPage, 'neighborhood' | 'department' | 'nameShared'>

/**
 * "Carrasco, Canelones" when the same name exists in another department, else "Pocitos". Lo usan
 * el título, el H1 y la última miga: dos páginas no pueden compartirlos.
 */
export function rentalBarrioPlace(page: BarrioName): string {
  return page.nameShared ? `${page.neighborhood}, ${page.department}` : page.neighborhood
}

export function rentalBarrioTitle(page: BarrioName): string {
  const place = rentalBarrioPlace(page)
  // Con nombre compartido el departamento es lo que distingue la página: la cascada suelta antes
  // la coletilla (incluso el "hoy") que el departamento.
  const variants = page.nameShared
    ? [
        `Alquiler en ${place}: cuánto cuesta hoy`,
        `Alquiler en ${place}: precios hoy`,
        `Alquiler en ${place}: precios`,
        `Alquiler en ${place}`,
      ]
    : [
        `Alquiler en ${place}: cuánto cuesta hoy`,
        `Alquiler en ${place}: precios hoy`,
        `Alquiler en ${place}`,
      ]
  // Un nombre propio no se corta: si ni la última entra, se publica igual.
  return (
    variants.find(title => withBrand(title).length <= MAX_TITLE) ?? variants[variants.length - 1]!
  )
}

const DESCRIPTION_CELLS: ReadonlyArray<readonly [RentalZonePropertyType, RentalZoneBedrooms]> = [
  ['apartamento', '2'],
  ['apartamento', '1'],
  ['apartamento', 'any'],
  ['casa', 'any'],
]

export function rentalBarrioDescription(page: RentalBarrioPage): string {
  const place = `${page.neighborhood} (${page.department})`
  const date = rentalBarrioDate(page)
  const when = date ? ` Datos del ${date}.` : ''
  const best =
    DESCRIPTION_CELLS.map(([type, bedrooms]) => cellOf(page, type, bedrooms)).find(Boolean) ?? null
  if (!best)
    return `Alquilar en ${place}: precios pedidos por apartamentos y casas, con gastos comunes y rango por dormitorio.${when}`
  const lead = `Alquilar en ${place}: ${subject(best.propertyType, best.bedrooms)} a ${formatUyu(best.prices.rent.median)} por mes de mediana`
  const full = `${lead}, con gastos comunes y rango por dormitorio.${when}`
  // El dato y la fecha van adelante: si no entra en el SERP, se cae la coletilla, no la cifra.
  return full.length <= MAX_DESCRIPTION ? full : `${lead}.${when}`
}

/**
 * La tarjeta para compartir la página (components/OgImage/Cambio.vue): el barrio con su
 * departamento y, abajo, la misma mediana con la que arranca la descripción, con su fecha. Sin
 * tarjeta propia la página usaba la del sitio: "… | Cambio Uruguay" sobre "Compará +40 casas de
 * cambio en tiempo real". Sin mediana no hay subtítulo y la tarjeta usa la descripción.
 */
export function rentalBarrioCard(page: RentalBarrioPage): { title: string; subtitle: string } {
  const title = `Alquiler en ${page.neighborhood}, ${page.department}`
  const best =
    DESCRIPTION_CELLS.map(([type, bedrooms]) => cellOf(page, type, bedrooms)).find(Boolean) ?? null
  if (!best) return { title, subtitle: '' }
  const what = subject(best.propertyType, best.bedrooms)
  const median = `${what.charAt(0).toUpperCase()}${what.slice(1)} a ${formatUyu(best.prices.rent.median)} por mes de mediana`
  const date = rentalBarrioDate(page)
  return { title, subtitle: date ? `${median} · datos del ${date}` : median }
}

export function rentalBarrioIntro(page: RentalBarrioPage): string {
  const sentences: string[] = []
  for (const bedrooms of ['1', '2', '3'] as const) {
    const cell = cellOf(page, 'apartamento', bedrooms)
    if (cell)
      sentences.push(
        `${BEDROOM_LABEL[bedrooms]}: ${formatUyu(cell.prices.rent.median)} de mediana${range(cell)}.`
      )
  }
  const head = `Lo que se pide por mes por un apartamento en alquiler en ${page.neighborhood}, ${page.department}.`
  const all = cellOf(page, 'apartamento', 'any')
  const count = all
    ? `Sale de ${all.prices.rent.count} ${all.prices.rent.count === 1 ? 'aviso' : 'avisos'} de apartamentos vigentes.`
    : ''
  if (!sentences.length && !all) {
    return `Lo que se pide por mes por una vivienda en alquiler en ${page.neighborhood}, ${page.department}, según los avisos vigentes.`
  }
  return [head, ...sentences, count].filter(Boolean).join(' ')
}

export function rentalBarrioRankSentence(page: RentalBarrioPage): string | null {
  const rank = page.rank
  if (!rank || rank.of < 3) return null
  const place = rank.position === 1 ? 'el barrio más caro' : `el ${rank.position}.º barrio más caro`
  return `${page.neighborhood} es ${place} de ${page.department} para un ${subject(rank.propertyType, rank.bedrooms)}, entre ${rank.of} con datos.`
}

/**
 * Qué mediana muestra cada chip de barrio. "Parecidos" compara la celda del ranking (2 dormitorios
 * o, si falta, todos); "con más avisos" siempre apartamento/todos.
 */
export function rentalBarrioChipCaption(bedrooms: RentalZoneBedrooms): string {
  return bedrooms === 'any'
    ? 'Mediana por mes de apartamento, todos los dormitorios.'
    : `Mediana por mes de ${subject('apartamento', bedrooms)}.`
}

export function rentalBarrioFaq(page: RentalBarrioPage): FaqItem[] {
  const items: FaqItem[] = []
  const barrio = page.neighborhood
  const date = rentalBarrioDate(page)
  const read = date ? `, leídos el ${date}` : ''

  for (const bedrooms of ['1', '2', '3'] as const) {
    const cell = cellOf(page, 'apartamento', bedrooms)
    if (!cell) continue
    const { median, p25, p75, count } = cell.prices.rent
    const spread =
      p25 !== null && p75 !== null
        ? ` La mitad de los avisos pide entre ${formatUyu(p25)} y ${formatUyu(p75)}.`
        : ''
    items.push({
      id: `barrio-precio-${bedrooms}-dormitorios`,
      question: `¿Cuánto cuesta alquilar un apartamento de ${BEDROOM_LABEL[bedrooms]} en ${barrio}?`,
      answer: `Un apartamento de ${BEDROOM_LABEL[bedrooms]} en ${barrio} se pide a ${formatUyu(median)} por mes de mediana.${spread} Sale de ${count} ${count === 1 ? 'aviso vigente' : 'avisos vigentes'}${read}; son precios pedidos, no de contratos firmados.`,
    })
  }

  const all = cellOf(page, 'apartamento', 'any')
  const expenses = all?.prices.commonExpenses
  if (all && expenses && expenses.median !== null) {
    const spread =
      expenses.p25 !== null && expenses.p75 !== null
        ? ` (la mitad, entre ${formatUyu(expenses.p25)} y ${formatUyu(expenses.p75)})`
        : ''
    const total =
      all.prices.monthlyTotal.median !== null
        ? ` Sumados al alquiler, el total mensual tiene una mediana de ${formatUyu(all.prices.monthlyTotal.median)}.`
        : ''
    items.push({
      id: 'barrio-gastos-comunes',
      question: `¿Cuánto son los gastos comunes en ${barrio}?`,
      answer: `Entre los apartamentos de ${barrio} que publican gastos comunes, la mediana es de ${formatUyu(expenses.median)} por mes${spread}, sobre ${expenses.count} ${expenses.count === 1 ? 'aviso' : 'avisos'}.${total} Dependen del edificio: portería, ascensor y amenities los suben.`,
    })
  }

  const rankSentence = rentalBarrioRankSentence(page)
  if (rankSentence && page.rank) {
    const median =
      cellOf(page, page.rank.propertyType, page.rank.bedrooms)?.prices.rent.median ?? null
    const third = page.rank.of / 3
    const verdict =
      page.rank.position <= third
        ? 'Está entre los más caros del departamento.'
        : page.rank.position > page.rank.of - third
          ? 'Está entre los más baratos del departamento.'
          : 'Está en la mitad de la tabla del departamento.'
    items.push({
      id: 'barrio-caro',
      question: `¿${barrio} es caro comparado con el resto de ${page.department}?`,
      answer: `${rankSentence} ${verdict}${median !== null ? ` La mediana que se pide es de ${formatUyu(median)} por mes.` : ''}`,
      link: { to: '/barrios-alquileres-uruguay', label: 'Comparar barrios' },
    })
  }

  items.push({
    id: 'barrio-garantia',
    question: `¿Qué garantía piden para alquilar en ${barrio}?`,
    answer: `En ${barrio} se piden las mismas garantías que en el resto del país, y cada aviso dice cuáles acepta. Las más comunes son la de ANDA, la de la Contaduría General de la Nación (CGN), que cobra el alquiler descontándolo del sueldo, un seguro de fianza de una aseguradora y el depósito en garantía en el Banco Hipotecario (BHU). Conviene preguntar cuál aceptan antes de ir a ver la vivienda.`,
    link: { to: '/garantia-de-alquiler-uruguay', label: 'Garantías de alquiler' },
  })
  return items
}

/** La página del INE con las planillas de donde sale `IneBarrioRent`. */
export const INE_RENT_SERIES_URL =
  'https://www.gub.uy/instituto-nacional-estadistica/datos-y-estadisticas/estadisticas/series-historicas-indicadores-actividad-inmobiliaria-iai-alquileres'

/** Con menos contratos que éstos en un año, unos pocos alquileres mueven el promedio. */
const INE_FEW_CONTRACTS = 100

const monthFormat = new Intl.DateTimeFormat('es-UY', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
/** "2026-10" → "octubre de 2026"; `shift` corre el mes. */
function monthLabel(period: string, shift = 0): string {
  const [year, month] = period.split('-').map(Number)
  return monthFormat.format(new Date(Date.UTC(year!, month! - 1 + shift, 1)))
}

/** "18 % más que", "4 % menos que" o "lo mismo que", con la diferencia redondeada. */
function versus(value: number, reference: number): string {
  const percent = Math.round((value / reference - 1) * 100)
  if (percent === 0) return 'casi lo mismo que'
  return `${Math.abs(percent)} % ${percent > 0 ? 'más' : 'menos'} que`
}

/**
 * Lo que se firma según el INE, al lado de lo que se pide. `lead` es el dato; `notes`, lo que hay
 * que saber para no compararlo mal: es un promedio de todos los tamaños y la tabla de la página es
 * una mediana de avisos por dormitorios.
 */
export function rentalBarrioIneCopy(
  neighborhood: string,
  rent: IneBarrioRent
): { heading: string; lead: string; notes: string[] } {
  const place = rent.grouped ? rent.zone : neighborhood
  const notes: string[] = []
  if (rent.grouped)
    notes.push(`El INE publica juntos ${rent.zone}: el promedio es de toda la zona.`)
  if (rent.contracts < INE_FEW_CONTRACTS)
    notes.push('Son pocos contratos, así que unos pocos alquileres mueven el promedio.')
  notes.push(
    'No se compara directo con la tabla de avisos: el INE promedia contratos de todos los tamaños, con garantía de la Contaduría, ANDA y aseguradoras, y ubica cada uno en zonas aproximadas a los barrios.'
  )
  return {
    heading: `Lo que se firma en ${neighborhood}, según el INE`,
    lead: `Los contratos que empezaron entre ${monthLabel(rent.period, -11)} y ${monthLabel(rent.period)} en ${place} pagan ${formatUyu(rent.average)} por mes en promedio, sobre ${uyu.format(rent.contracts)} contratos. Es ${versus(rent.average, rent.montevideoAverage)} el promedio de Montevideo (${formatUyu(rent.montevideoAverage)}) y ${versus(rent.average, rent.previousAverage)} un año antes (${formatUyu(rent.previousAverage)}).`,
    notes,
  }
}
