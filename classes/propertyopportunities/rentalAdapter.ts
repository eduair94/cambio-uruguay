import type { RentalProperty } from "../rentals/types";
import type { OpportunityListing } from "./types";

/**
 * The fields `loadRentalMarket` (store.ts) reads for `rentalOpportunityListings`. Mongo returns only
 * these, so a guard below that reads a field missing here never fires in production, while every
 * test that hands the adapter a whole object still passes. Add the field here in the same change.
 */
export const RENTAL_OPPORTUNITY_SELECT: Record<string, 0 | 1> = {
  // The point of the home, for the rent of the next streets (propertyyield/askingModel.ts).
  _id: 0, key: 1, latitude: 1, longitude: 1, "offers.identity": 1, "offers.source": 1, "offers.listingId": 1,
  "offers.title": 1, "offers.url": 1, "offers.image": 1, "offers.sellerName": 1,
  "offers.price": 1, "offers.currency": 1, "offers.currencyInferred": 1, "offers.stayPriceSuspect": 1, "offers.commonExpenses": 1, "offers.commonExpensesCurrency": 1,
  // Both were read below and never loaded: the gastos comunes read from the text (#279) entered the rent
  // snapshot as the portal's figure, and the winter-only guard (#110) never ran.
  "offers.commonExpensesSource": 1, "offers.terms": 1,
  "offers.lastSeen": 1, "offers.publishedAt": 1, "offers.parkingSpaces": 1, "offers.furnished": 1,
  "offers.details.description": 1, "offers.details.builtArea": 1, "offers.details.totalArea": 1,
  "offers.details.landArea": 1, "offers.details.amenities": 1,
};

/** Portal zeroes may be defaults. Only the advert's explicit statement supports no expenses. */
function explicitNoExpenses(title: string, description: string): boolean {
  const own = `${title}\n${description}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\bsin\s+(?:gastos comunes|gc)\b|\b(?:gastos comunes|gc)\s*(?:(?:son|de|:|=)\s*){0,3}(?:\$|uyu|uy\$)?\s*0(?:[.,]0+)?(?![\d.,])\b/.test(own);
}

/** Never reconstruct a legacy advert's physical facts from the canonical property. */
export function rentalOpportunityListings(
  properties: readonly (Pick<RentalProperty, "key" | "offers"> & Partial<Pick<RentalProperty, "latitude" | "longitude">>)[],
): OpportunityListing[] {
  const result: OpportunityListing[] = [];
  for (const property of properties) {
    const { latitude, longitude } = property;
    const geo = typeof latitude === "number" && typeof longitude === "number"
      ? { lat: latitude, lng: longitude, precision: "approximate" as const } : null;
    for (const offer of property.offers) {
      const own = offer.identity;
      if (!own || own.version !== 1 || !["apartamento", "casa"].includes(own.propertyType)) continue;
      // A currency the market inferred (rentals/currency.ts) is a reading, not the advert's own fact:
      // an opportunity compared on it would only measure our correction.
      if (offer.currencyInferred === true) continue;
      // A probable per-night price would read as the cheapest "opportunity" of its zone.
      if (offer.stayPriceSuspect === true) continue;
      // A winter-only contract is off-season rent: beside year-round homes it would always look cheap.
      if (offer.terms?.includes("invernal") && !offer.terms.includes("anual")) continue;
      const details = offer.details;
      const description = own.description ?? details?.description ?? "";
      const area = details?.builtArea != null && details.builtArea > 0
        ? { value: details.builtArea, basis: "built" as const }
        : details?.totalArea != null && details.totalArea > 0
          ? { value: details.totalArea, basis: "total" as const }
          : own.area != null && own.area > 0 ? { value: own.area, basis: "reported" as const } : null;
      // A figure read from the advert's description (RENTALS_GC_FROM_TEXT, rentals/textFacts.ts) is our
      // reading of the prose, not the portal's field: compared as one, the engine's "the text agrees
      // with the field" check would measure the text against itself. Only the portal's figure enters.
      const portalExpenses = offer.commonExpensesSource === "description" ? null : offer.commonExpenses;
      const expenses = portalExpenses != null && (portalExpenses !== 0 || explicitNoExpenses(offer.title, description)) &&
        (portalExpenses === 0 || offer.commonExpensesCurrency === "UYU" || offer.commonExpensesCurrency === "USD")
        ? { amount: portalExpenses, currency: offer.commonExpensesCurrency || "UYU" as const } : null;
      result.push({
        id: `rent:${offer.source}:${offer.listingId.replace(new RegExp(`^${offer.source}:`), "")}`,
        operation: "rent", propertyKey: property.key, source: offer.source, listingId: offer.listingId,
        title: offer.title, url: offer.url, image: offer.image, sellerName: offer.sellerName,
        department: own.department, neighborhood: own.neighborhood,
        locality: own.locality?.trim() || (own.department.trim().toLowerCase() === "montevideo" ? "Montevideo" : ""),
        propertyType: own.propertyType as "apartamento" | "casa", bedrooms: own.bedrooms, bathrooms: own.bathrooms,
        area, price: { amount: offer.price, currency: offer.currency }, expenses,
        lastSeen: offer.lastSeen, publishedAt: offer.publishedAt,
        description, geo,
        parkingSpaces: offer.parkingSpaces, furnished: offer.furnished === true ? true : null,
        landArea: details?.landArea ?? null,
        amenities: details?.amenities ?? [],
        ...(own.propertyType === "apartamento" && details?.builtArea && details?.totalArea &&
          details.builtArea > details.totalArea * 1.05 && details.builtArea - details.totalArea > 2
          ? { riskFlags: ["attribute_conflict" as const] } : {}),
        ...(!own.addressHidden && own.address ? { address: own.address } : {}),
      });
    }
  }
  return result;
}
