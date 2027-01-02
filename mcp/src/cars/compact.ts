// One used-car advert → the compact shape every car tool returns, and its line of
// text. Prices are in US dollars; a currency the site had to infer is flagged.

import { advertSaid, advertSaidLine, type RawAdvert } from "../advertFacts.js";
import type { RawClosed } from "../closed.js";
import { compact, fmt, isoDay, money, PUBLIC_SITE, safeImage } from "../format.js";

export interface RawCar {
  closed?: RawClosed | null;
  key: string;
  source?: string;
  sourceName?: string;
  brand?: string;
  model?: string;
  marketSlug?: string;
  title?: string;
  year?: number;
  km?: number | null;
  price?: number;
  currency?: string;
  priceUsd?: number;
  currencyInferred?: boolean;
  transmission?: string | null;
  fuel?: string | null;
  fuelEconomy?: { litersPer100Km?: number | null } | null;
  /** Electric cars: range on one charge, battery and plugs, with where the range comes from. */
  ev?: { range?: { km?: number; basis?: string; cycle?: string | null } | null; battery?: { kwh?: number } | null; connectors?: string[]; charge?: { minutes?: number; speed?: string } | null } | null;
  /** How easy and how expensive the spare parts of its model and year are. */
  parts?: { ease?: string | null; cost?: string | null } | null;
  body?: { type?: string } | null;
  size?: { type?: string } | null;
  doors?: number | null;
  color?: string | null;
  engine?: string | null;
  trim?: string | null;
  department?: string | null;
  neighborhood?: string | null;
  sellerType?: string | null;
  dealerName?: string | null;
  permalink?: string;
  /** The advert's photo, already limited by the site to each source's own picture host. */
  picture?: string | null;
  firstSeen?: string;
  lastSeen?: string;
  priceDrop?: { from?: number; to?: number; at?: string; pct?: number } | null;
  risks?: Array<{ category?: string; severity?: string; quote?: string }>;
  opportunity?: { tier?: string; gap?: number; median?: number; n?: number } | null;
  advert?: RawAdvert | null;
  reference?: { priceUsd?: number; basis?: string } | null;
  /** "new" on a 0 km car; a used one does not say it. */
  condition?: string;
  /** The advert says "desde": the cheapest version, not this one. */
  priceFrom?: boolean;
  /** The same model as 0 km, on a used car. */
  newPrice?: { priceUsd?: number; year?: number; adverts?: number } | null;
  ownership?: { patente?: { annualUyu?: number } | null } | null;
}

export const RISK_LABEL: Record<string, string> = {
  deuda: "deuda",
  papeles: "papeles/título",
  siniestro: "chocado o siniestrado",
  recupero: "recupero (robado recuperado)",
  mecanica: "problema mecánico",
  reparaciones: "arreglos pendientes",
  uso_intensivo: "uso intensivo (ex taxi, remise, app)",
  chapa_extranjera: "chapa extranjera",
};

/** Where the range of an electric car comes from: real use is always less. */
const RANGE_SOURCE: Record<string, string> = {
  advert: "según el aviso",
  version: "oficial de su versión 0 km, URSEA",
  model: "oficial del modelo 0 km, URSEA",
  sellers: "según otros vendedores del modelo",
};
const PARTS_EASE: Record<string, string> = { facil: "fáciles de conseguir", regular: "regulares", dificil: "difíciles de conseguir" };

export function carSiteUrl(key: string): string {
  return `${PUBLIC_SITE}/autos-usados-uruguay/${encodeURIComponent(key)}`;
}

/** Under this share of the guide's price the figure is hardly the car's: a down payment, a wreck. */
const DOUBTFUL_SHARE = 0.6;

export function compactCar(c: RawCar) {
  const guide = c.reference?.priceUsd;
  return compact({
    key: c.key,
    title: c.title,
    // For clients that draw cards; carLine never prints it.
    image: safeImage(c.picture),
    brand: c.brand,
    model: c.model,
    modelSlug: c.marketSlug,
    trim: c.trim ?? undefined,
    engine: c.engine ?? undefined,
    year: c.year,
    km: c.km ?? undefined,
    priceUsd: c.priceUsd,
    listedAs: c.currency && c.currency !== "USD" ? money(c.price, c.currency) : undefined,
    currencyInferred: c.currencyInferred || undefined,
    fuel: c.fuel ?? undefined,
    transmission: c.transmission ?? undefined,
    body: c.body?.type,
    size: c.size?.type,
    doors: c.doors ?? undefined,
    color: c.color ?? undefined,
    litersPer100Km: c.fuelEconomy?.litersPer100Km ?? undefined,
    rangeKm: c.ev?.range?.km,
    rangeFrom: c.ev?.range?.basis ? (RANGE_SOURCE[c.ev.range.basis] ?? undefined) : undefined,
    rangeCycle: c.ev?.range?.cycle ?? undefined,
    batteryKwh: c.ev?.battery?.kwh,
    chargePlugs: c.ev?.connectors?.length ? c.ev.connectors : undefined,
    chargeMinutes: c.ev?.charge?.minutes,
    partsEase: c.parts?.ease ?? undefined,
    partsCost: c.parts?.cost ?? undefined,
    department: c.department ?? undefined,
    seller: c.sellerType === "dealer" ? `automotora${c.dealerName ? ` ${c.dealerName}` : ""}` : c.sellerType === "private" ? "particular" : undefined,
    source: c.sourceName ?? c.source,
    listingUrl: c.permalink,
    siteUrl: carSiteUrl(c.key),
    firstSeen: isoDay(c.firstSeen),
    priceDrop: c.priceDrop ?? undefined,
    opportunity: c.opportunity?.gap
      ? { gapPct: Math.round(c.opportunity.gap * 100), cohortMedianUsd: c.opportunity.median, comparables: c.opportunity.n, tier: c.opportunity.tier }
      : undefined,
    guidePriceUsd: guide,
    isNew: c.condition === "new" || undefined,
    priceFrom: c.priceFrom || undefined,
    newPriceUsd: c.newPrice?.priceUsd,
    patenteUyuPerYear: c.ownership?.patente?.annualUyu,
    doubtfulPrice: (guide && c.priceUsd && c.priceUsd < guide * DOUBTFUL_SHARE) || undefined,
    advertSays: advertSaid(c.advert),
    declaredRisks: c.risks?.length
      ? c.risks.map((r) => compact({ what: RISK_LABEL[r.category ?? ""] ?? r.category, severity: r.severity, quote: r.quote }))
      : undefined,
  });
}

export type CompactCar = ReturnType<typeof compactCar>;

/** "Peugeot 208 1.5 Allure 2017 · 112.000 km · US$ 7.900 · manual nafta 7,2 L/100 · Salto · particular" */
export function carLine(c: CompactCar): string {
  const head = [c.title || `${c.brand ?? ""} ${c.model ?? ""}`.trim(), c.year].filter(Boolean).join(" ");
  const bits = [
    c.isNew ? "0 km" : c.km !== undefined ? `${fmt(c.km)} km` : "km s/d",
    `${c.priceFrom ? "desde " : ""}${money(c.priceUsd, "USD")}${c.currencyInferred ? " (moneda deducida)" : ""}`,
    [c.transmission, c.fuel].filter(Boolean).join(" "),
    c.litersPer100Km ? `${fmt(c.litersPer100Km, 1)} L/100 km` : "",
    c.rangeKm ? `autonomía ${fmt(c.rangeKm)} km (${c.rangeFrom ?? "estimada"})` : "",
    c.batteryKwh ? `batería ${fmt(c.batteryKwh, Number.isInteger(c.batteryKwh) ? 0 : 1)} kWh` : "",
    c.department ?? "",
    c.seller ?? "",
    c.source ?? "",
  ].filter(Boolean);
  const flags = [
    c.opportunity ? `oportunidad: ${c.opportunity.gapPct} % bajo su cohorte (mediana ${money(c.opportunity.cohortMedianUsd, "USD")})` : "",
    c.priceDrop ? "bajó de precio" : "",
    c.guidePriceUsd ? `guía ML ${money(c.guidePriceUsd, "USD")}` : "",
    c.newPriceUsd ? `el modelo 0 km desde ${money(c.newPriceUsd, "USD")}` : "",
    c.patenteUyuPerYear ? `patente ~${money(c.patenteUyuPerYear)} por año` : "",
    c.partsEase ? `repuestos: ${PARTS_EASE[c.partsEase] ?? c.partsEase}` : "",
    advertSaidLine(c.advertSays),
    c.doubtfulPrice ? "⚠ precio muy por debajo de la guía: puede ser la entrega o un auto con problemas" : "",
    c.declaredRisks?.length ? `⚠ declara: ${c.declaredRisks.map((r) => r.what).join(", ")}` : "",
  ].filter(Boolean);
  return `${head} · ${bits.join(" · ")}${flags.length ? ` · ${flags.join(" · ")}` : ""}\n  ${c.listingUrl ?? ""}\n  ficha: ${c.siteUrl}`;
}

