// An advert the site still shows but that is no longer on offer: the detail tools answer with its last
// copy, and the model has to say so before anything else.

import { compact, fmt, isoDay } from "./format.js";

/** The `closed` block of a detail page; absent while the advert is published. */
export interface RawClosed {
  state?: string;
  since?: string;
  days?: number | null;
  /** `days` counts from the portal's own date; otherwise from the day the site first saw it. */
  exact?: boolean;
}

const WHAT: Record<string, string> = {
  reserved: "el vendedor lo marcó como reservado",
  paused: "el vendedor lo pausó",
};

/** The warning line and its data; null for an advert that is still on offer. */
export function closedNotice(closed: RawClosed | null | undefined, sold = "vendido") {
  if (!closed?.state) return null;
  const isSold = closed.state === "sold";
  // Only the publisher can say it was sold: an advert that disappeared proves nothing.
  const what = isSold ? `el aviso figura como ${sold}` : (WHAT[closed.state] ?? "el aviso ya no está publicado y no se sabe por qué");
  const since = isoDay(closed.since);
  const days =
    typeof closed.days === "number"
      ? ` Estuvo publicado ${fmt(closed.days)} ${closed.days === 1 ? "día" : "días"}${closed.exact ? "" : " o más"}.`
      : "";
  return {
    line: `YA NO SE OFRECE: ${what}${since ? ` (${since})` : ""}.${days} Lo que sigue es lo último que decía; no lo recomiendes como disponible.`,
    data: compact({ state: closed.state, sold: isSold, since, days: closed.days ?? undefined, daysExact: closed.exact }),
  };
}
