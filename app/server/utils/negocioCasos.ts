// La plata de cada rubro en cada zona, para /donde-abrir-un-negocio-uruguay. La cuenta es app/utils/negocioRentabilidad.ts;
// acá sólo se hace una vez por foto: cada rubro son 140 zonas, y la portada los necesita todos.
import { economiaOf } from '../../utils/negocioEconomia'
import {
  type CaseContext,
  evaluateCase,
  type RubroEconomia,
  setupOf,
} from '../../utils/negocioRentabilidad'
import type {
  CaseMoney,
  NicheCell,
  NicheMoney,
  NichesSnapshot,
  RubroMoney,
} from '../../utils/negocioNichos'

const middle = (values: readonly number[]): number =>
  values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

export function nicheMoney(snapshot: NichesSnapshot): NicheMoney {
  const { prices, usdUyu } = snapshot
  const zones = new Map(snapshot.zones.map(zone => [zone.id, zone]))

  const moneyOf = (economia: RubroEconomia, cell: NicheCell): CaseMoney => {
    const context: CaseContext = { economia, zone: zones.get(cell.zone)!, cell, prices, usdUyu }
    const setup = setupOf(context)
    const { month, chance, entry, roiPct } = evaluateCase(context, setup)
    return {
      rentUyu: Math.round(setup.rentUyu),
      salesUyu: Math.round(setup.salesUyu),
      takesUyu: Math.round(month.takesUyu),
      profitUyu: Math.round(month.profitUyu),
      chance,
      totalUsd: Math.round(entry.totalUsd),
      roiPct: Math.round(roiPct),
    }
  }

  const known = new Map<string, ReadonlyMap<string, CaseMoney>>()
  const rubroMoney = (rubro: string): ReadonlyMap<string, CaseMoney> => {
    const cached = known.get(rubro)
    if (cached) return cached
    const economia = economiaOf(rubro)
    // Una foto anterior a los precios no los trae.
    const money = new Map(
      economia && prices
        ? snapshot.cells
            .filter(cell => cell.rubro === rubro && zones.has(cell.zone))
            .map(cell => [cell.zone, moneyOf(economia, cell)] as const)
        : []
    )
    known.set(rubro, money)
    return money
  }
  let summary: RubroMoney[] | null = null

  return {
    of: cell => rubroMoney(cell.rubro).get(cell.zone) ?? null,
    economia: economiaOf,
    rubros: () =>
      (summary ??= snapshot.rubros.flatMap(({ rubro }) => {
        const cases = snapshot.cells.flatMap(cell => {
          const money = cell.rubro === rubro ? rubroMoney(rubro).get(cell.zone) : undefined
          return money ? [{ cell, money }] : []
        })
        if (!cases.length) return []
        const of = (key: 'salesUyu' | 'takesUyu' | 'totalUsd') =>
          middle(cases.map(({ money }) => money[key]))
        const open = cases
          .filter(({ cell }) => !cell.blocked)
          .sort((a, b) => b.money.chance - a.money.chance || b.money.roiPct - a.money.roiPct)
        const best = open[0]
        return {
          rubro,
          salesUyu: of('salesUyu'),
          takesUyu: of('takesUyu'),
          totalUsd: of('totalUsd'),
          zones: open.filter(({ money }) => money.profitUyu > 0).length,
          best: best ? { zone: best.cell.zone, chance: best.money.chance } : null,
        }
      })),
  }
}
