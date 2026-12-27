import type { PropertyCardMark } from './propertyCard'
import type { PropertySaleRentability, RentalDealWarning } from './propertyRentability'
import { rentPercent } from './propertySaleRentText'
import { propertySaleMoney } from './propertySales'

/**
 * Why a home on sale is an opportunity to rent out (classes/propertyyield/deals.ts), said once for the
 * card, the quick view and the ficha. The three have these messages in their own (`...rentalDealMessages`).
 */
export const rentalDealMessages = {
  es: {
    rentalDeals: 'Oportunidades para alquilar',
    rentalDealsHint:
      'Dejan más que lo usual en su zona, aun con el alquiler más bajo que estimamos.',
    rentalDealSort: 'Mejor para alquilar',
    rentalDealTitle: 'Por qué es una oportunidad para alquilar',
    rentalDealBefore: 'Antes de decidir',
    rentalDealAll: 'Ver todas las oportunidades',
    rentalDealLine: 'Alquilada deja {pct} neto al año; lo usual en la zona es {zone}',
    rentalDealNote:
      'Cuenta el alquiler más bajo del rango estimado, o el que paga hoy el inquilino si el aviso lo dice, menos un mes vacía, arreglos, IRPF y gastos de compra.',
    rentalDealPct: 'neto al año',
    rentalDealIncome: 'de alquiler por mes',
    rentalDealLowest: 'Es lo más bajo que estimamos: el rango va de {low} a {high}.',
    rentalDealDeclared: 'Es lo que paga hoy el inquilino, según el aviso.',
    rentalDealZone: 'Lo usual en {place} es {pct} neto.',
    rentalDealCheaper: 'Pide {pct} menos que las parecidas en venta.',
    rentalDealSame: 'Pide lo mismo que las parecidas en venta.',
    rentalDealDearer: 'Pide {pct} más que las parecidas en venta.',
    warn_price_far_below: 'Precio muy por debajo de las parecidas',
    warn_price_far_below_note:
      'Averiguá el motivo antes de señar: el estado, una deuda, quién la ocupa o un error en el aviso.',
    warn_tenant_inside: 'Con inquilino',
    warn_tenant_inside_note: 'Pedí el contrato: cuánto paga, hasta cuándo y con qué garantía.',
    warn_wants_updating: 'El aviso habla de actualizarla',
    warn_wants_updating_note: 'Sumá esa obra al precio: no está en la cuenta.',
    warn_expenses_unknown: 'No dice los gastos comunes',
    warn_expenses_unknown_note:
      'Preguntalos: si son altos, hay que pedir menos alquiler, y los pagás vos mientras está vacía.',
    warn_expenses_high: 'Gastos comunes altos para ese alquiler',
    warn_expenses_high_note: 'El inquilino mira la suma de los dos: puede costar más alquilarla.',
    warn_summer_market: 'Zona de temporada',
    warn_summer_market_note: 'La cuenta deja dos meses vacía al año, no uno.',
    warn_extra_purchase_costs: 'Tiene gastos de compra aparte del precio',
    warn_extra_purchase_costs_note: 'La cuenta suma 8 % de gastos de compra: revisá si alcanza.',
    warn_special_layout: 'Distribución o ingreso especial',
    warn_special_layout_note: 'Puede alquilarse por menos que una vivienda común.',
    warn_optional_parking: 'La cochera se paga aparte',
    warn_optional_parking_note: 'El alquiler estimado es sin cochera.',
    warn_seen_days_ago: 'Aviso leído hace varios días',
    warn_seen_days_ago_note: 'Puede haberse vendido o cambiado de precio.',
  },
  en: {
    rentalDeals: 'Opportunities to rent out',
    rentalDealsHint:
      'They leave more than is usual in their area, even at the lowest rent we estimate.',
    rentalDealSort: 'Best to rent out',
    rentalDealTitle: 'Why it is an opportunity to rent out',
    rentalDealBefore: 'Before you decide',
    rentalDealAll: 'See every opportunity',
    rentalDealLine: 'Rented out it leaves {pct} net a year; {zone} is usual in the area',
    rentalDealNote:
      'It counts the lowest rent of the estimated range, or what the tenant pays today if the listing says so, minus one empty month, repairs, income tax and buying costs.',
    rentalDealPct: 'net a year',
    rentalDealIncome: 'rent a month',
    rentalDealLowest: 'It is the lowest we estimate: the range goes from {low} to {high}.',
    rentalDealDeclared: 'It is what the tenant pays today, according to the listing.',
    rentalDealZone: '{pct} net is usual in {place}.',
    rentalDealCheaper: 'It asks {pct} less than similar homes for sale.',
    rentalDealSame: 'It asks the same as similar homes for sale.',
    rentalDealDearer: 'It asks {pct} more than similar homes for sale.',
    warn_price_far_below: 'Price far below similar homes',
    warn_price_far_below_note:
      'Find out why before paying a deposit: its condition, a debt, who lives there or a mistake in the listing.',
    warn_tenant_inside: 'With a tenant',
    warn_tenant_inside_note:
      'Ask for the lease: how much they pay, until when and with what guarantee.',
    warn_wants_updating: 'The listing mentions updating it',
    warn_wants_updating_note: 'Add that work to the price: the figures leave it out.',
    warn_expenses_unknown: 'Common expenses not stated',
    warn_expenses_unknown_note:
      'Ask: if they are high the rent has to be lower, and you pay them while it is empty.',
    warn_expenses_high: 'High common expenses for that rent',
    warn_expenses_high_note: 'Tenants look at the sum of both: it may be harder to let.',
    warn_summer_market: 'Summer holiday area',
    warn_summer_market_note: 'The figures leave it empty two months a year, not one.',
    warn_extra_purchase_costs: 'Buying costs on top of the price',
    warn_extra_purchase_costs_note:
      'The figures add 8% of buying costs: check whether it is enough.',
    warn_special_layout: 'Unusual layout or entrance',
    warn_special_layout_note: 'It may rent for less than an ordinary home.',
    warn_optional_parking: 'Parking is paid separately',
    warn_optional_parking_note: 'The estimated rent is without parking.',
    warn_seen_days_ago: 'Listing read several days ago',
    warn_seen_days_ago_note: 'It may have been sold or changed its price.',
  },
  pt: {
    rentalDeals: 'Oportunidades para alugar',
    rentalDealsHint:
      'Deixam mais que o habitual na região, mesmo com o aluguel mais baixo que estimamos.',
    rentalDealSort: 'Melhor para alugar',
    rentalDealTitle: 'Por que é uma oportunidade para alugar',
    rentalDealBefore: 'Antes de decidir',
    rentalDealAll: 'Ver todas as oportunidades',
    rentalDealLine: 'Alugada deixa {pct} líquido ao ano; o habitual na região é {zone}',
    rentalDealNote:
      'Conta o aluguel mais baixo da faixa estimada, ou o que o inquilino paga hoje se o anúncio diz, menos um mês vazia, reparos, imposto de renda e custos de compra.',
    rentalDealPct: 'líquido ao ano',
    rentalDealIncome: 'de aluguel por mês',
    rentalDealLowest: 'É o mais baixo que estimamos: a faixa vai de {low} a {high}.',
    rentalDealDeclared: 'É o que o inquilino paga hoje, segundo o anúncio.',
    rentalDealZone: 'O habitual em {place} é {pct} líquido.',
    rentalDealCheaper: 'Pede {pct} menos que as parecidas à venda.',
    rentalDealSame: 'Pede o mesmo que as parecidas à venda.',
    rentalDealDearer: 'Pede {pct} mais que as parecidas à venda.',
    warn_price_far_below: 'Preço muito abaixo das parecidas',
    warn_price_far_below_note:
      'Descubra o motivo antes de dar sinal: o estado, uma dívida, quem a ocupa ou um erro no anúncio.',
    warn_tenant_inside: 'Com inquilino',
    warn_tenant_inside_note: 'Peça o contrato: quanto paga, até quando e com que garantia.',
    warn_wants_updating: 'O anúncio fala em atualizá-la',
    warn_wants_updating_note: 'Some essa obra ao preço: não está na conta.',
    warn_expenses_unknown: 'Não informa o condomínio',
    warn_expenses_unknown_note:
      'Pergunte: se for alto, o aluguel tem de ser menor, e você paga enquanto está vazia.',
    warn_expenses_high: 'Condomínio alto para esse aluguel',
    warn_expenses_high_note: 'O inquilino olha a soma dos dois: pode ser mais difícil alugar.',
    warn_summer_market: 'Região de temporada',
    warn_summer_market_note: 'A conta deixa dois meses vazia ao ano, não um.',
    warn_extra_purchase_costs: 'Tem custos de compra além do preço',
    warn_extra_purchase_costs_note: 'A conta soma 8 % de custos de compra: veja se é suficiente.',
    warn_special_layout: 'Distribuição ou entrada especial',
    warn_special_layout_note: 'Pode ser alugada por menos que uma casa comum.',
    warn_optional_parking: 'A vaga é paga à parte',
    warn_optional_parking_note: 'O aluguel estimado é sem vaga.',
    warn_seen_days_ago: 'Anúncio lido há vários dias',
    warn_seen_days_ago_note: 'Pode ter sido vendida ou mudado de preço.',
  },
} as const

type Translate = (key: string, values?: Record<string, unknown>) => string

export interface RentalDealTexts {
  /** «5,8 %» and what it measures. */
  pct: string
  pctLabel: string
  /** «US$ 640» and what it is. */
  income: string
  incomeLabel: string
  /** Where that rent comes from, the usual of the zone and the price against similar homes. */
  basis: string
  zone: string
  price: string
  warnings: { id: RentalDealWarning; text: string; note: string }[]
  /** Everything in one line, for a card that is not showing the figures. */
  line: string
}

/** Below this, in percent, the price is «the same» as the similar homes'. */
const SAME_PRICE_PCT = 3

export function rentalDealTexts(
  estimate: PropertySaleRentability | null | undefined,
  /** Where it is: the zone is named after one of the two. */
  home: { neighborhood: string; department: string },
  t: Translate,
  locale: string
): RentalDealTexts | null {
  const deal = estimate?.deal,
    annual = estimate?.annual
  if (!deal || !annual) return null
  const pct = (value: number) => rentPercent(value, locale)
  const usd = (value: number) => propertySaleMoney(value, 'USD', locale)
  const gap = Math.round(Math.abs(deal.priceGapPct))
  const zonePct = pct(deal.zonePct)
  return {
    pct: pct(deal.score),
    pctLabel: t('rentalDealPct'),
    income: usd(deal.rentUsd),
    incomeLabel: t('rentalDealIncome'),
    basis:
      deal.basis === 'declared'
        ? t('rentalDealDeclared')
        : t('rentalDealLowest', {
            low: usd(annual.lowUsd ?? deal.rentUsd),
            high: usd(annual.highUsd ?? annual.rentUsd),
          }),
    zone: t('rentalDealZone', {
      place: (deal.zoneScope === 'barrio' && home.neighborhood) || home.department,
      pct: zonePct,
    }),
    price:
      gap < SAME_PRICE_PCT
        ? t('rentalDealSame')
        : t(deal.priceGapPct > 0 ? 'rentalDealCheaper' : 'rentalDealDearer', { pct: `${gap} %` }),
    warnings: deal.warnings.map(id => ({
      id,
      text: t(`warn_${id}`),
      note: t(`warn_${id}_note`),
    })),
    line: t('rentalDealLine', { pct: pct(deal.score), zone: zonePct }),
  }
}

/** The card already draws these from `conditions`, or in the line of common expenses. */
const DRAWN_BY_CARD: ReadonlySet<RentalDealWarning> = new Set([
  'extra_purchase_costs',
  'special_layout',
  'optional_parking',
  'expenses_unknown',
])

/** Marks of a card: its warnings when the figures are in view, one line with them when they are not. */
export function rentalDealMarks(
  deal: RentalDealTexts | null,
  shown: boolean,
  t: Translate
): PropertyCardMark[] {
  if (!deal) return []
  if (!shown)
    return [
      {
        id: 'rental-deal',
        tone: 'good',
        icon: 'mdi-key-chain-variant',
        testid: 'property-card-rental-deal',
        text: deal.line,
        note: t('rentalDealNote'),
      },
    ]
  return deal.warnings
    .filter(({ id }) => !DRAWN_BY_CARD.has(id))
    .map(({ id, text, note }) => ({ id: `rental-deal-${id}`, tone: 'warn', text, note }))
}
