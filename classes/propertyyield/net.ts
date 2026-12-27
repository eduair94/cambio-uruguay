// What is left of a year of rent, with the assumptions the ficha's calculator starts from.
//
// Mirror of `annualReturn` with `DEFAULT_ASSUMPTIONS` (app/utils/propertyRentability.ts), so the figure
// that orders a list is the one the reader finds, and can change, in the ficha; the two are compared in
// app/tests/unit/propertyNetYieldParity.test.ts. What no advert gives stays out and the page says so:
// contribución inmobiliaria and Primaria are paid on the cadastral value.
export const NET_ASSUMPTIONS = Object.freeze({
  /** ITP, notary and agency, over the price. */
  purchaseCostsPct: 8,
  vacancyMonths: 1,
  /** In a zone with a summer market a year-round contract usually runs March to December. */
  summerMarketVacancyMonths: 2,
  /** Repairs, over the price, a year. */
  maintenancePct: 0.5,
  /** IRPF withheld on the rent, as final payment. */
  withholdingRate: 0.105,
});

export function netYieldPct(home: { priceUsd: number; rentUsd: number; expensesUsd: number | null; summerMarket: boolean }): number {
  const vacancy = home.summerMarket ? NET_ASSUMPTIONS.summerMarketVacancyMonths : NET_ASSUMPTIONS.vacancyMonths;
  const collected = home.rentUsd * (12 - vacancy);
  // The tenant pays the common expenses; the owner, only while it is empty. The calculator asks for whole dollars.
  const costs = Math.round(home.expensesUsd ?? 0) * vacancy + home.priceUsd * NET_ASSUMPTIONS.maintenancePct / 100;
  const net = collected * (1 - NET_ASSUMPTIONS.withholdingRate) - costs;
  return 100 * net / (home.priceUsd * (1 + NET_ASSUMPTIONS.purchaseCostsPct / 100));
}
