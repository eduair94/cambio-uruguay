// Places por el proxy del VPS (`:2221`), contando cada pedido: Google cobra lo que pasa de su cupo gratis.
import type { AskNearby } from "./sweep";
import type { Rubro } from "./rubros";

/** Pide permiso para UN pedido más de este mes y lo anota; false si se llegó al tope. */
export type TakeCall = (kind: "nearby" | "details") => Promise<boolean>;

const TIMEOUT_MS = 20_000;

async function ask(base: string, path: string, params: Record<string, string>): Promise<Record<string, any> | null> {
  const url = `${base.replace(/\/+$/, "")}/${path}?${new URLSearchParams({ language: "es", ...params })}`;
  const answer = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then(response => response.json() as Promise<Record<string, any>>).catch(() => null);
  return answer?.data ?? answer;
}

/** El tope del mes corta el barrido, no lo da por fallado: `spent` lo avisa y el estado queda para mañana. */
export function nearbyAsker(base: string, rubro: Rubro, take: TakeCall): { ask: AskNearby; spent: () => boolean } {
  let spent = false;
  return {
    spent: () => spent,
    async ask(search) {
      if (spent || !(await take("nearby"))) {
        spent = true;
        return null;
      }
      const location = `${search.lat},${search.lng}`;
      const answer = await ask(
        base,
        "placesNearby",
        "token" in search
          ? { location, pagetoken: search.token }
          : { location, radius: String(search.radiusM), ...(rubro.type && { type: rubro.type }), ...(rubro.keyword && { keyword: rubro.keyword }) }
      );
      if (!/^(OK|ZERO_RESULTS)$/.test(answer?.status)) return null;
      return { results: answer!.results ?? [], next: answer!.next_page_token ?? null };
    },
  };
}

const DETAIL_FIELDS = "place_id,business_status,website,opening_hours";
export interface PlaceDetails {
  website: string | null;
  hours: unknown;
  status: string | null;
}
/** `gone` si la ficha ya no existe; null si Google no contestó. */
export async function readDetails(base: string, placeId: string): Promise<PlaceDetails | "gone" | null> {
  const answer = await ask(base, "placeDetails", { place_id: placeId, fields: DETAIL_FIELDS });
  if (answer?.status === "NOT_FOUND") return "gone";
  if (answer?.status !== "OK" || !answer.result) return null;
  return { website: answer.result.website ?? null, hours: answer.result.opening_hours, status: answer.result.business_status ?? null };
}
