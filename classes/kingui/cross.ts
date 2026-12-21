import type { MarkersAndBrandsData } from "../bankos/client";
import { normalizeBrandIdentity } from "./parse";
import type {
  KinguiCatalog,
  KinguiCrossResult,
  KinguiCrossStats,
  KinguiOffer,
} from "./types";

function distanceSquared(a: [number, number], b: [number, number]): number {
  const longitude = (a[0] - b[0]) * Math.cos(((a[1] + b[1]) * Math.PI) / 360);
  const latitude = a[1] - b[1];
  return longitude * longitude + latitude * latitude;
}

export function crossKinguiWithBankos(
  catalog: KinguiCatalog,
  bankos: MarkersAndBrandsData | null | undefined,
): KinguiCrossResult {
  if (!bankos?.brands || !bankos.bankBrands || !bankos.locations) {
    throw new Error("El catálogo Bankos es necesario para cruzar Kingui");
  }
  const byName = new Map<string, string | null>();
  for (const [id, brand] of Object.entries(bankos.brands)) {
    const key = normalizeBrandIdentity(brand.name || "");
    if (!key) continue;
    byName.set(key, byName.has(key) ? null : id);
  }
  const usedBankosBrandIds = new Set<string>();
  for (const brand of catalog.brands) {
    const id = byName.get(normalizeBrandIdentity(brand.name));
    if (id) usedBankosBrandIds.add(id);
  }
  const stats: KinguiCrossStats = {
    totalBrands: catalog.brands.length,
    matchedBrands: 0,
    newBrands: 0,
    totalOffers: 0,
    matchedOffers: 0,
    newOffers: 0,
    matchedLocations: 0,
    byBank: {},
    byCategory: {},
  };
  const brands = catalog.brands.map((brand) => {
    let bankosBrandId = byName.get(normalizeBrandIdentity(brand.name)) || null;
    if (!bankosBrandId && brand.points.length) {
      const kinguiName = normalizeBrandIdentity(brand.name);
      const candidates = new Set<string>();
      if (
        kinguiName.length >= 5 &&
        !["anima", "dhouse", "lapanalera"].includes(kinguiName)
      ) {
        for (const point of brand.points) {
          for (const location of Object.values(bankos.locations)) {
            if (
              distanceSquared(
                [point.longitude, point.latitude],
                location.location.coordinates,
              ) >
              0.0001 ** 2
            )
              continue;
            const candidateId = location.brandId;
            if (usedBankosBrandIds.has(candidateId)) continue;
            const candidateName = normalizeBrandIdentity(
              bankos.brands[candidateId]?.name || "",
            );
            if (
              candidateName.length < 5 ||
              ["anima", "dhouse", "lapanalera"].includes(candidateName)
            )
              continue;
            if (
              kinguiName.includes(candidateName) ||
              candidateName.includes(kinguiName)
            )
              candidates.add(candidateId);
          }
        }
      }
      if (candidates.size === 1) bankosBrandId = [...candidates][0] || null;
    }
    if (bankosBrandId) usedBankosBrandIds.add(bankosBrandId);
    const bankosLocationIds = new Set<string>();
    if (bankosBrandId) {
      const locationIds = bankos.brandLocations?.[bankosBrandId] || [];
      for (const locationId of locationIds) {
        const location = bankos.locations[locationId];
        if (!location) continue;
        if (
          brand.points.some(
            (point) =>
              distanceSquared(
                [point.longitude, point.latitude],
                location.location.coordinates,
              ) <=
              0.0001 ** 2,
          )
        ) {
          bankosLocationIds.add(locationId);
        }
      }
    }
    const offers = brand.offers.map((offer: KinguiOffer) => {
      // El job guarda Club El País como `elpais`; Bankos, como `clubelpais`.
      const bankosBankId = offer.bankId === "elpais" ? "clubelpais" : offer.bankId;
      const bankosOffer = !!(
        bankosBrandId && bankos.bankBrands[bankosBankId]?.[bankosBrandId]
      );
      stats.totalOffers++;
      stats.byBank[offer.bankId] ||= { matched: 0, new: 0 };
      stats.byCategory[brand.category] ||= { matched: 0, new: 0 };
      if (bankosOffer) {
        stats.matchedOffers++;
        stats.byBank[offer.bankId].matched++;
        stats.byCategory[brand.category].matched++;
      } else {
        stats.newOffers++;
        stats.byBank[offer.bankId].new++;
        stats.byCategory[brand.category].new++;
      }
      return { ...offer, bankosOffer };
    });
    if (bankosBrandId) stats.matchedBrands++;
    else stats.newBrands++;
    stats.matchedLocations += bankosLocationIds.size;
    return {
      ...brand,
      offers,
      bankosBrandId,
      bankosLocationIds: [...bankosLocationIds],
    };
  });
  return { ...catalog, brands, stats };
}
