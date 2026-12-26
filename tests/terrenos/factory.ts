import type { LandStored } from "../../classes/terrenos/project";
import type { LandReading } from "../../classes/terrenos/types";

export const NOW = "2026-12-26T14:00:00.000Z";

let next = 1;
/** One advert as InfoCasas publishes it; each call is another advert of another seller. */
export function reading(over: Partial<LandReading> = {}): LandReading {
  const id = over.id ?? `infocasas:${1_000 + next++}`;
  return {
    id, source: "infocasas", stream: "terrenos/maldonado", url: `https://www.infocasas.com.uy/terreno/${id.split(":")[1]}`, title: "Terreno en venta", description: "",
    rural: false, amount: 60_000, currency: "USD", declared: 600, builtM2: null,
    portal: { financing: null, swap: null, seaView: null, sea: null, frontM: null, heightM: null },
    department: "Maldonado", place: "Ocean Park", area: "Punta Ballena", address: "", geo: null, images: [], sellerName: `Agencia ${id}`, sellerKey: id,
    advertiser: { sellerType: "inmobiliaria" }, publishedAt: "2026-12-01", lastSeen: NOW, ...over,
  };
}

export const stored = (listing: LandReading, prices?: LandStored["prices"]): LandStored => ({
  listing, firstSeen: "2026-12-01T10:00:00.000Z", prices: prices ?? [{ day: "2026-12-01", amount: listing.amount, currency: listing.currency }],
});
