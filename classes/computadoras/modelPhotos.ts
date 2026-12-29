// Una foto de producto por pieza, para el modelo que hoy sólo se vende en Marketplace: las fotos de ahí
// vencen, se borran o no muestran la pieza. Se recuerda la de una tienda o de Mercado Libre mientras
// la hubo, y la que nunca la tuvo se busca en Mercado Libre de otro país, donde sí la venden.
//
// Precisión sobre recall: se acepta sólo si el título, leído por el mismo lector que los avisos, es de
// esa pieza y de ninguna otra. No sale ningún precio de esas búsquedas.
import { sleep } from "../facebook/browser";
import { isSinglePart } from "./offers";
import { partIdentityOf } from "./parts";
import { bridgeFetcher, type MlPageFetcher } from "./sources/mercadolibre";
import { readComputerSpecs } from "./specs";
import { norm } from "./text";
import type { PartOffer, PartRole } from "./types";

export const MODEL_PHOTOS_ID = "uy-computadoras-fotos";

export interface ModelPhoto {
  image: string;
  /** Cuándo se la vio publicada, o se comprobó que carga. */
  day: string;
  /** Buscada afuera, y no de un aviso de Uruguay. */
  searched: boolean;
}
export interface ModelPhotoBook {
  /** Por `slug` de la pieza (`gpu:rtx-3060-12gb`). */
  photos: Record<string, ModelPhoto>;
  /** Qué día se buscó sin suerte cada una. */
  tried: Record<string, string>;
}

/** De qué piezas se guarda: «gabinete básico» o «cooler de aire» son cien aparatos distintos. */
const ROLES: ReadonlySet<PartRole> = new Set(["cpu", "gpu", "motherboard", "ram", "storage", "psu"]);
const COUNTRIES = ["AR", "MX"] as const;
/** Las categorías llevan el mismo número en cada país, menos las placas de video de México. */
const CATEGORY_ALIAS: Record<string, string> = { MLM9761: "MLU1658" };
const RETRY_DAYS = 30;
/** Una buscada se vuelve a comprobar pasados estos días. */
const RECHECK_DAYS = 14;

/** Qué pieza dice un título, por su clave. */
function slugIn(title: string, mlCategory?: string): string | null {
  const specs = readComputerSpecs({ title, mlCategory });
  return (specs.kind && !specs.faults.length && partIdentityOf(specs, title)[0]?.slug) || null;
}
const isPhoto = (url: string | null | undefined): url is string => /^https:\/\/\S+$/.test(url ?? "");
const daysOld = (day: string, today: string): number => (Date.parse(today) - Date.parse(day)) / 86_400_000;
type Photographed = Pick<PartOffer, "slug" | "role" | "label" | "title" | "source" | "condition" | "image">;

/** Suma las fotos de tiendas y Mercado Libre de hoy: primero la de una tienda, y nueva. */
export function rememberPhotos(book: ModelPhotoBook, offers: readonly Photographed[], day: string): ModelPhotoBook {
  const rank = (offer: Photographed) => (ACCESSORY.test(norm(offer.title)) ? 2 : 0) + (offer.source === "store" ? 0 : 1) + (offer.condition === "new" ? 0 : 0.5);
  const best = new Map<string, Photographed>();
  for (const offer of offers) {
    if (offer.source === "facebook" || !ROLES.has(offer.role) || !isPhoto(offer.image)) continue;
    // Una oferta guardada antes de corregir el lector no deja su foto en la pieza equivocada.
    if ((slugIn(offer.title) ?? offer.slug) !== offer.slug) continue;
    const known = best.get(offer.slug);
    if (!known || rank(offer) < rank(known)) best.set(offer.slug, offer);
  }
  const photos = { ...book.photos };
  const tried = { ...book.tried };
  for (const [slug, offer] of best) {
    photos[slug] = { image: offer.image!, day, searched: false };
    delete tried[slug];
  }
  return { photos, tried };
}

/** Las piezas publicadas que no tienen ninguna foto de producto, la de más avisos primero. */
export function photosWanted(book: ModelPhotoBook, offers: readonly Photographed[], day: string): Photographed[] {
  const counts = new Map<string, { offer: Photographed; count: number }>();
  for (const offer of offers) {
    if (!ROLES.has(offer.role) || book.photos[offer.slug]) continue;
    const tried = book.tried[offer.slug];
    if (tried && daysOld(tried, day) < RETRY_DAYS) continue;
    const row = counts.get(offer.slug);
    if (row) row.count++;
    else counts.set(offer.slug, { offer, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).map(({ offer }) => offer);
}

/** «Caja vacía RTX 3080», «Disipador memoria RAM»: nombra la pieza y es otra cosa. */
const ACCESSORY = /^caja\b|\b(?:bloque|\w*block|backplate|(?<!con )disipador|(?<!con |doble |triple |dual |\d )ventilador(?:es)?|(?<!con )cooler(?! master)|soporte|adaptador|cable|caja vacia|solo caja|empty box|puente|sli|chapita|io shield|pads?|contact frame|marco|pila|bateria|tapa|funda|sticker|llavero)\b/;
/** «Bloque para RX 5700 XT»: a estas piezas las nombra lo que se les compra. */
const SERVES_ANOTHER = /\b(?:para|for|compatible)\b/;
const NAMED_BY_OTHERS: ReadonlySet<PartRole> = new Set(["cpu", "gpu", "motherboard"]);

/** ¿Ese título es de esa pieza, y de ninguna otra? */
export function isPhotoOf(slug: string, title: string, category: string | undefined): boolean {
  const known = category && (CATEGORY_ALIAS[category] ?? category.replace(/^ML[A-Z]/, "MLU"));
  const role = slug.split(":")[0] as PartRole;
  if (slugIn(title, known) !== slug || !isSinglePart(title, role)) return false;
  const said = norm(title);
  return !ACCESSORY.test(said) && !(NAMED_BY_OTHERS.has(role) && SERVES_ANOTHER.test(said));
}

/** ¿La imagen sigue estando? Sin respuesta no se sabe, y no se la tira. */
export type PhotoCheck = (url: string) => Promise<boolean | null>;
const headCheck: PhotoCheck = async (url) => {
  try {
    const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
    return response.ok ? true : [404, 410].includes(response.status) ? false : null;
  } catch {
    return null;
  }
};

/**
 * Recuerda las de hoy, comprueba las buscadas hace tiempo y, con `search`, busca las que faltan. Buscar
 * es sólo de la corrida diaria: la horaria no usa el puente de Mercado Libre, que a esa hora es de otros.
 */
export async function refreshModelPhotos(
  previous: ModelPhotoBook | null,
  offers: readonly Photographed[],
  day: string,
  options: { search?: boolean; max?: number; gapMs?: number; deadlineAt?: number; fetcher?: MlPageFetcher; check?: PhotoCheck } = {}
): Promise<{ book: ModelPhotoBook; found: number; missed: number }> {
  const { search = true, max = 70, gapMs = 1_500, deadlineAt = Infinity, fetcher = bridgeFetcher, check = headCheck } = options;
  const book = rememberPhotos({ photos: previous?.photos ?? {}, tried: previous?.tried ?? {} }, offers, day);
  const onSale = new Set(offers.map((offer) => offer.slug));
  const stale = Object.entries(book.photos).filter(([slug, photo]) => onSale.has(slug) && daysOld(photo.day, day) >= RECHECK_DAYS);
  const checked = await Promise.all(stale.slice(0, max).map(async (entry) => [...entry, await check(entry[1].image)] as const));
  for (const [slug, photo, alive] of checked) {
    if (alive) book.photos[slug] = { ...photo, day };
    else if (alive === false) delete book.photos[slug];
  }

  if (!search) return { book, found: 0, missed: 0 };
  let found = 0;
  let missed = 0;
  let silent = 0;
  for (const { slug, label } of photosWanted(book, offers, day).slice(0, max)) {
    let answered = 0;
    let image: string | null = null;
    for (const country of COUNTRIES) {
      // El puente caído, o el reloj: se sigue en la próxima corrida, sin anotar que se buscó.
      if (silent >= 2 || Date.now() >= deadlineAt) return { book, found, missed };
      const response = await fetcher({ q: label.replace(/\s*\(.*?\)/g, ""), country });
      if (gapMs) await sleep(gapMs);
      if (!response) {
        silent++;
        continue;
      }
      silent = 0;
      answered++;
      const match = (response.results ?? []).find((row) => isPhoto(row.image) && isPhotoOf(slug, row.title ?? "", row.category_id));
      if (match) {
        image = match.image!;
        break;
      }
    }
    if (image) {
      book.photos[slug] = { image, day, searched: true };
      delete book.tried[slug];
      found++;
    } else if (answered === COUNTRIES.length) {
      book.tried[slug] = day;
      missed++;
    }
  }
  return { book, found, missed };
}
