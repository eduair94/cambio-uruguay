// Una oferta contra el precio de su pieza: si es creíble y cuánto menos pide que la mediana.
import type { PartOffer, PartRow } from "./types";

type Table = ReadonlyMap<string, PartRow>;

const rowsOf = (offer: PartOffer, table: Table): PartRow[] => offer.slugs.map((slug) => table.get(slug)).filter((row): row is PartRow => !!row);

/** Qué parte de la mediana de su pieza tiene que pedir una oferta para que el armado la elija solo. */
export const CREDIBLE_SHARE = { new: 0.7, case: 0.4, used: 0.5, usedAgainstNew: 0.25 } as const;

/**
 * Una oferta que se puede recomendar sin mirarla: con mediana publicada de su pieza y un precio que no
 * sea demasiado bueno. Un señuelo o una moneda mal puesta es siempre «la más barata».
 */
export function isCredible(offer: PartOffer, table: Table): boolean {
  if (offer.currencyInferred) return false;
  const rows = rowsOf(offer, table);
  const fresh = rows.find((row) => row.new)?.new;
  if (offer.condition === "new") return !!fresh && offer.priceUsd >= fresh.medianUsd * (offer.role === "case" || offer.role === "cooler" ? CREDIBLE_SHARE.case : CREDIBLE_SHARE.new);
  const used = rows.find((row) => row.used)?.used;
  if (used) return offer.priceUsd >= used.medianUsd * CREDIBLE_SHARE.used;
  return !!fresh && offer.priceUsd >= fresh.medianUsd * CREDIBLE_SHARE.usedAgainstNew;
}

/** «Gabinete» y «Cooler» juntan productos muy distintos: ahí la mediana no dice si una oferta es buena. */
const NOT_COMPARABLE: ReadonlySet<PartOffer["role"]> = new Set(["case", "cooler"]);

/** La oferta con lo que se sabe de su precio: si cierra, la mediana de su pieza y cuánto menos pide. */
export function withPricing(offer: PartOffer, table: Table): PartOffer {
  const credible = isCredible(offer, table);
  const state = offer.condition === "new" ? "new" : "used";
  const medianUsd = NOT_COMPARABLE.has(offer.role) ? null : (rowsOf(offer, table).find((row) => row[state])?.[state]?.medianUsd ?? null);
  return { ...offer, credible, medianUsd, belowPct: credible && medianUsd ? Math.round((1 - offer.priceUsd / medianUsd) * 100) : null };
}
