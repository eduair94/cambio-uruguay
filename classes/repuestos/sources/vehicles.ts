// Vehículos que se venden por partes o para repuestos. No se pide nada nuevo: son avisos que
// `currency-autos` ya guarda (`carfbcards`, `carlistings`) y que /autos-usados-uruguay deja afuera porque
// no son un auto en venta. Se publica sólo el que nombra un modelo del directorio: «Vendo por partes» a
// secas no le sirve a nadie, y así también quedan afuera las motos.
import { matchPartModels } from "../../autos/catalog/match";
import type { CarDictionary } from "../../autos/catalog/dictionary";
import { parseCarLocation } from "../../autos/normalize";
import { PUBLIC_PHOTOS_BASE } from "../../media/b2";
import { cleanPartTitle, isWholeVehicle } from "../build";
import type { RawPart } from "../types";

export interface VehicleCard {
  id: string;
  title: string;
  city: string | null;
  picture: string | null;
  isSold: boolean;
  isPending: boolean;
  lastSeen: string;
}

export interface VehicleListing {
  /** «MLU123», «fb-123». */
  id: string;
  source: string;
  title: string;
  url: string;
  image: string | null;
  department: string | null;
  lastSeen: string;
}

export function vehiclesForParts(
  cards: readonly VehicleCard[], listings: readonly VehicleListing[], dictionary: CarDictionary,
): RawPart[] {
  const named = (title: string) => isWholeVehicle(title) && matchPartModels(cleanPartTitle(title), dictionary).models.length > 0;
  const base = { kind: "vehiculo" as const, condition: "usado" as const, price: null, currency: "UYU" as const, sellerName: null };
  const fromFacebook = cards
    .filter(card => /^\d{6,}$/.test(card.id) && !card.isSold && !card.isPending && named(card.title))
    .map((card): RawPart => ({
      ...base, source: "facebook", sourceId: card.id, title: card.title, seenAt: card.lastSeen,
      url: `https://www.facebook.com/marketplace/item/${card.id}/`, image: card.picture,
      department: parseCarLocation((card.city ?? "").replace(/,?\s*Uruguay\s*$/i, "")).department,
    }));
  const fromMercadoLibre = listings
    .filter(listing => listing.source === "mercadolibre" && /^MLU\d+$/.test(listing.id) && named(listing.title))
    .map((listing): RawPart => ({
      ...base, source: "mercadolibre", sourceId: listing.id, title: listing.title, seenAt: listing.lastSeen, url: listing.url, image: listing.image, department: listing.department,
    }));
  return [...fromFacebook, ...fromMercadoLibre];
}

/**
 * La foto de la tarjeta de Facebook vence a los ~4 días; la que `currency-fb-photos` copió al bucket propio,
 * no. `names`: las fotos copiadas de cada aviso (`loadItemPhotos`).
 */
export function withCopiedPhotos(parts: readonly RawPart[], names: ReadonlyMap<string, readonly string[]>): RawPart[] {
  return parts.map(part => {
    const cover = part.source === "facebook" ? names.get(part.sourceId)?.[0] : undefined;
    return cover ? { ...part, image: PUBLIC_PHOTOS_BASE + cover } : part;
  });
}
