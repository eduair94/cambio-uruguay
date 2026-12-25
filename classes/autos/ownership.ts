// Lo que cuesta tener cada auto, precalculado para el catálogo: es lo que el directorio filtra y ordena.
//
// NO es un modelo de costos nuevo. Es `carOwnershipCosts` (app/utils/carAdvisor.ts), la cuenta de la
// ficha, el asesor y el comparador, corrida acá porque lo que filtra miles de avisos no se calcula en
// cada pedido. `app/tests/unit/carOwnershipParity.test.ts` corre las dos sobre los mismos autos y falla
// si alguna cifra se separa.
//
// Los kilómetros son tres (8.000, 12.000 y 20.000) y las coberturas otras tres: nueve cifras por aviso.
// La pérdida de valor queda afuera: no sale del bolsillo.
import { RENTALS_RATE_API } from "../rentals/rate";
import { fetchJson } from "../rentals/net";
import { insuranceZoneOf, newCarPatente, type PatenteIndex } from "./declaredCosts";
import type {
  PublicCarAdvisorModel, PublicCarAdvisorSnapshotData, PublicCarCostBase, PublicCarFuel, PublicCarInsuranceBand, PublicCarMonthlyKey,
  PublicCarOwnership,
} from "./publicTypes";
import type { CarListing } from "./types";

/** Espejo de `CAR_ADVISOR_FIGURES` y del consumo supuesto de `transportAssumptions.ts`. */
export const OWNERSHIP_FIGURES = {
  soaUyu: 7_238,
  maintenanceFixedUyu: 12_000,
  maintenancePerKmUyu: 2,
  evKwhPer100Km: 16,
  kwhUyu: 10.31,
  litersPer100Km: 9,
} as const;

export const OWNERSHIP_KM = [8, 12, 20] as const;

export interface CarFuelPrices {
  super95: number;
  gasoil50s: number;
}

/** Los precios de ANCAP que publica la API del sitio (`currency-combustibles`). */
export async function fetchCarFuelPrices(): Promise<CarFuelPrices | null> {
  try {
    const response = await fetchJson<{ latest?: Partial<CarFuelPrices> }>(`${RENTALS_RATE_API}/combustibles`, {
      timeoutMs: 25_000, retries: 1, unthrottled: true,
    });
    const { super95, gasoil50s } = response?.latest ?? {};
    return Number(super95) > 0 && Number(gasoil50s) > 0 ? { super95: Number(super95), gasoil50s: Number(gasoil50s) } : null;
  } catch {
    return null;
  }
}

type InsuredCar = Pick<CarListing, "priceUsd" | "year"> & { department?: string | null };

/**
 * La franja de todo riesgo de un auto, ajustada a su combustible y a la zona de su departamento si hay muestra (los
 * dos factores se multiplican). Sin departamento vale la franja del país. Espejo de `carInsuranceBand` (app).
 */
export function insuranceBandFor(costs: PublicCarCostBase, car: InsuredCar, fuel: PublicCarFuel | null): PublicCarInsuranceBand | null {
  const from = costs.insuranceFrom;
  if (from && (car.year < from.year || car.priceUsd < from.priceUsd)) return null;
  const band = costs.insuranceTotal.find(item => item.maxUsd === null || car.priceUsd < item.maxUsd);
  if (!band) return null;
  const own = fuel === "hibrido" || fuel === "electrico" ? costs.insuranceFuel?.[fuel] : undefined;
  const zone = insuranceZoneOf(car.department);
  const place = zone ? costs.insuranceZone?.[zone] : undefined;
  if (!own && !place) return band;
  const factor = (own?.factor ?? 1) * (place?.factor ?? 1);
  const scaled = (value: number): number => Math.round((value * factor) / 100) * 100;
  return {
    ...band, p25: scaled(band.p25), median: scaled(band.median), p75: scaled(band.p75),
    ...(own && { fuel: own }), ...(zone && place && { zone: { zone, ...place } }),
  };
}

const median = (values: number[]): number | null => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

/** La mediana de consumo de cada combustible entre los modelos: espejo de `carAdvisorFuelFallback`. */
export function fuelFallbackOf(models: readonly PublicCarAdvisorModel[]): Map<PublicCarFuel, number> {
  const fallback = new Map<PublicCarFuel, number>();
  for (const fuel of ["nafta", "diesel", "hibrido", "electrico"] as const) {
    const value = median(models.flatMap(model => model.variants
      .filter(variant => variant.fuel === fuel && variant.litersPer100Km !== null)
      .map(variant => variant.litersPer100Km!)));
    if (value !== null) fallback.set(fuel, Math.round(value * 10) / 10);
  }
  return fallback;
}

export interface OwnershipContext {
  patente: PatenteIndex;
  costs: PublicCarCostBase;
  fuel: CarFuelPrices | null;
  advisor: PublicCarAdvisorSnapshotData | null;
}

/** `isNew`: un 0 km, que paga la patente con otra regla; todo lo demás es la misma cuenta. */
export function createOwnership(context: OwnershipContext): (listing: CarListing, isNew?: boolean) => PublicCarOwnership {
  const models = new Map((context.advisor?.models ?? []).map(model => [model.marketSlug, model]));
  const fallback = fuelFallbackOf(context.advisor?.models ?? []);
  const figures = OWNERSHIP_FIGURES;
  return (listing, isNew = false) => {
    const model = models.get(listing.marketSlug);
    const commonFuel = model?.variants.reduce<PublicCarAdvisorModel["variants"][number] | null>(
      (best, variant) => (!best || variant.adverts > best.adverts ? variant : best), null)?.fuel;
    const fuel: PublicCarFuel = listing.fuel ?? commonFuel ?? "nafta";
    const patente = isNew ? newCarPatente(listing.priceUsd, fuel === "electrico") : context.patente.lookup({
      key: listing.key, marketSlug: listing.marketSlug, year: listing.year, electric: fuel === "electrico", priceUsd: listing.priceUsd,
    });
    if (!context.fuel) return { patente, monthly: null };
    const liters = listing.fuelEconomy?.litersPer100Km ??
      model?.variants.find(variant => variant.fuel === fuel && variant.litersPer100Km !== null)?.litersPer100Km ??
      fallback.get(fuel) ?? figures.litersPer100Km;
    const energyPerKm = fuel === "electrico"
      ? (figures.evKwhPer100Km * figures.kwhUyu) / 100
      : (liters * (fuel === "diesel" ? context.fuel.gasoil50s : context.fuel.super95)) / 100;
    const perKm = energyPerKm + figures.maintenancePerKmUyu * (model?.parts?.index ?? 1);
    const fixed = patente.annualUyu + figures.soaUyu + figures.maintenanceFixedUyu;
    const covers = {
      soa: 0,
      terceros: context.costs.insuranceTerceros?.median ?? null,
      total: insuranceBandFor(context.costs, listing, fuel)?.median ?? null,
    };
    const monthly: Partial<Record<PublicCarMonthlyKey, number>> = {};
    for (const cover of ["soa", "terceros", "total"] as const) {
      const extra = covers[cover];
      // Sin rango medido la clave no existe: filtrar por esa cobertura no encuentra nada, en vez de mentir.
      if (extra === null) continue;
      for (const km of OWNERSHIP_KM) monthly[`${cover}${km}`] = Math.round((fixed + perKm * km * 1_000 + extra) / 12);
    }
    return { patente, monthly };
  };
}
