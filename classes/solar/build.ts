// From the shared equipar rows to the solar equipment rows and their price summary.
import { bandOf, MIN_USED_BAND_SAMPLE } from "../equipar/bands";
import { norm } from "../equipar/classify";
import type { EquiparListingRow } from "../equipar/listings";
import { percentile } from "../precios/plausibility";
import { canonicalDepartment } from "../rentals/normalize";
import {
  batteryVoltsOf,
  chemistryOf,
  energyKwhOf,
  monthlyKwhOf,
  panelWattsOf,
  powerKwOf,
  solarBrand,
  solarSystemOf,
  type SolarFicha,
} from "./specs";
import type { SolarKind, SolarListingRow, SolarSummaryRow } from "./types";

const KIND_BY_CATEGORY: Readonly<Record<string, SolarKind>> = {
  "solar-instalado": "instalado",
  "solar-kit": "kit",
  "solar-panel": "panel",
  "solar-inversor": "inversor",
  "solar-bateria": "bateria",
};

/**
 * The least each thing is really asked for, in dollars. Below it the title lies: MercadoLibre sells
 * "Kit solar inversor 10000 W 12 V 220 V con 2 paneles" at US$ 180 (measured 2026-12-21: a dozen of
 * them, all under US$ 280), while the cheapest kit that runs a house or a cabin asked US$ 1.200.
 */
export const SOLAR_FLOOR_USD: Readonly<Record<SolarKind, number>> = Object.freeze({
  panel: 40,
  inversor: 150,
  bateria: 150,
  kit: 900,
  instalado: 1_500,
});

/**
 * And the least per unit of what it does. The cheapest real ones that day: US$ 0,31 per W a 620 W
 * panel, US$ 110 per kW a pure-wave inverter, US$ 250 per kWh a battery. An "inversor 6000 W" at
 * US$ 75 is US$ 12 per kW: its power is a wish.
 */
export const SOLAR_UNIT_FLOOR_USD: Readonly<Partial<Record<SolarKind, number>>> = Object.freeze({
  panel: 0.12,
  inversor: 45,
  bateria: 60,
});

/** Smallest inverter and battery that do something for a house; the rest is for a car or an alarm. */
export const MIN_INVERTER_KW = 1;
export const MIN_BATTERY_KWH = 1;

export const solarKindOf = (category: string): SolarKind | null => KIND_BY_CATEGORY[category] ?? null;

/** What the title says, keeping only the numbers that describe that kind of thing. */
export function solarFicha(kind: SolarKind, title: string): SolarFicha {
  const whole = kind === "kit" || kind === "instalado";
  return {
    system: kind === "panel" || kind === "bateria" ? null : solarSystemOf(title),
    watts: kind === "panel" ? panelWattsOf(title) : null,
    kw: kind === "inversor" || whole ? powerKwOf(title) : null,
    kwh: kind === "bateria" || whole ? energyKwhOf(title) : null,
    volts: kind === "bateria" ? batteryVoltsOf(title) : null,
    chemistry: kind === "bateria" ? chemistryOf(title) : null,
    kwhMonth: whole ? monthlyKwhOf(title) : null,
  };
}

/** Does the advert say the one number its kind is compared by? Without it the row cannot be placed. */
function sizeDeclared(kind: SolarKind, ficha: SolarFicha): boolean {
  if (kind === "panel") return ficha.watts != null;
  if (kind === "inversor") return ficha.kw != null && ficha.kw >= MIN_INVERTER_KW;
  if (kind === "bateria") return ficha.kwh != null && ficha.kwh >= MIN_BATTERY_KWH;
  // A kit may leave its power out, but one that declares 200 W lights a shed.
  return ficha.kw == null || ficha.kw >= MIN_INVERTER_KW;
}

function unitPrice(kind: SolarKind, ficha: SolarFicha, usd: number): number | null {
  if (kind === "panel" && ficha.watts) return Math.round((usd / ficha.watts) * 100) / 100;
  if (kind === "inversor" && ficha.kw) return Math.round(usd / ficha.kw);
  if (kind === "bateria" && ficha.kwh) return Math.round(usd / ficha.kwh);
  return null;
}

export function enrichSolarRow(row: EquiparListingRow, usdUyu: number): SolarListingRow | null {
  const kind = solarKindOf(row.category);
  if (!kind || !(usdUyu > 0)) return null;
  const ficha = solarFicha(kind, row.title);
  if (!sizeDeclared(kind, ficha)) return null;
  const usd = row.priceUyu / usdUyu;
  const unitUsd = unitPrice(kind, ficha, usd);
  if (usd < SOLAR_FLOOR_USD[kind]) return null;
  if (unitUsd != null && unitUsd < (SOLAR_UNIT_FLOOR_USD[kind] ?? 0)) return null;
  const brand = solarBrand(row.brand, row.title);
  const discount = row.listPrice && row.listPrice > row.price ? Math.round((1 - row.price / row.listPrice) * 100) : null;
  return {
    ...row,
    ...ficha,
    kind,
    brand,
    brandKey: norm(brand),
    department: row.location ? canonicalDepartment(row.location) || null : null,
    priceUsd: Math.round(usd),
    discountPct: discount && discount >= 3 && discount <= 80 ? discount : null,
    unitUsd,
  };
}

/**
 * The typical asking price of each kind and variant, from the rows the page PUBLISHES, new equipment
 * only and in dollars, which is how this market prices. In registry order. The sample floor is the
 * thin-market one (5): Uruguay has a handful of solar shops, and the page prints the count.
 */
export function solarSummaryOf(rows: readonly SolarListingRow[]): SolarSummaryRow[] {
  const groups = new Map<string, SolarListingRow[]>();
  for (const row of rows) {
    if (row.suspect || row.condition !== "new" || row.variant === "sin-dato") continue;
    const key = `${row.kind}|${row.variant}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const out: Array<SolarSummaryRow & { order: number }> = [];
  for (const list of groups.values()) {
    const first = list[0]!;
    const band = bandOf(list.map((row) => row.priceUsd), MIN_USED_BAND_SAMPLE);
    if (!band) continue;
    const units = list.flatMap((row) => (row.unitUsd == null ? [] : [row.unitUsd])).sort((a, b) => a - b);
    out.push({
      order: first.rank * 100 + first.variantRank,
      kind: first.kind,
      variant: first.variant,
      label: first.variantLabel,
      medianUsd: band.median,
      p25Usd: band.p25,
      p75Usd: band.p75,
      n: band.n,
      unitUsd: units.length ? Math.round(percentile(units, 0.5) * 100) / 100 : null,
    });
  }
  return out.sort((a, b) => a.order - b.order).map(({ order: _order, ...row }) => row);
}
