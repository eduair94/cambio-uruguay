// What a group post is, by rules (precision over recall, no language model in v1). The order
// matters: a request («busco 2 dormitorios hasta $ 25.000») carries a price and a place, so it is
// decided first, and a group's kind only breaks a tie between two rules that both matched; it never
// turns a post no rule recognises into an advert.
//
// Cars and motorbikes are recognised COARSELY here (a year with km or a car word; an engine size or
// a motorbike type with a motorbike word): the car dictionary is built from ~20.000 Mercado Libre
// adverts and does not belong in this job. The autos and motos jobs identify each post for real
// when they take it (phase 3), the same way they identify every Marketplace card.
import { kmFromText, yearFromText } from "../autos/catalog/match";
import { CORTACESPED_CATEGORIES } from "../cortacesped/registry";
import { categoryFor } from "../equipar/classify";
import { EQUIPAR_CATEGORIES } from "../equipar/registry";
import { displacementOf, motoRejection, motoTypeFromTitle } from "../motos/identify";
import { MOVILIDAD_CATEGORIES } from "../movilidad/registry";
import { parseCaption } from "../rentals/sources/social/caption";
import { hashtagsIn } from "../rentals/sources/social/post";
import type { FbGroupKind, FbGroupPostRaw, FbPostClass } from "./types";

const RETAIL = [...EQUIPAR_CATEGORIES, ...MOVILIDAD_CATEGORIES, ...CORTACESPED_CATEGORIES];

const fold = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** «Hola», «buenas tardes», «buen día gente»: what a request often opens with before saying it. */
const GREETING = String.raw`(?:(?:hola|buenas|buenos|buen|tardes|noches|dias?|gente|grupo|a todos|todo bien|que tal)\W+)*`;
const REQUEST = new RegExp(String.raw`^\W*${GREETING}(?:busco|buscamos|necesito|necesitamos|se busca|estoy buscando|estamos buscando|alguien (?:que )?(?:alquile|venda|tenga))\b`);
/** Marketplace's own title for a home: «2 dormitorios · 1 baño · Departamento/condominio». */
const HOME_TITLE = /^\d+\s+dormitorios?\s+·\s+\d+\s+baños?\s+·/i;
const SELLS = /\b(?:vend[oe]|vendemos|venta)\b/;
const RENTS = /\b(?:alquil|arriend)/;
const CAR_WORD = /\b(?:auto|autos|camioneta|pick ?up|sedan|hatch(?:back)?|utilitario|furgon)\b/;
const MOTO_WORD = /\b(?:moto|motos|motocicleta|scooter|ciclomotor|cuatriciclo)\b/;
/**
 * Brands that only make motorbikes (in Uruguay). A brand that makes cars too (Honda, Suzuki, BMW)
 * is not here: «Suzuki 2015 90.000 km» stays a car. Measured gap: «Yamaha YBR 125 2019 15.000 km»
 * names no motorbike word and fell into the car rule.
 */
const MOTO_ONLY_BRAND = /\b(?:yamaha|kawasaki|bajaj|yumbo|winner|baccio|vince|keeway|zanella|motomel|mondial|ktm|royal enfield|harley|ducati|benelli|gilera|corven|kymco|husqvarna|triumph|piaggio|vespa|tvs)\b/;

/**
 * A price as group sellers write it: «$1300», «$ 9.000», «U$S 150», «usd 80», «1500 pesos». A bare
 * number is not one (years, km, phone numbers, sizes all are bare numbers).
 */
const PRICE = /(?:\bu\$s|\bus\$|\bu\$d|\busd|\$)\s?\d|\b\d[\d.,]*\s?(?:pesos|dolares|usd)\b/;
/** What a seller writes around a price besides «vendo»: the selling words of a buy-and-sell group. */
const SELLING_HINT = /\b(?:envios?|enviamos|disponibles?|liquido|liquidamos|oferta|ofertas|consult[ae]s?|precio|impecable|como nuevo|nuevo sin uso|retirar en|retiro en|entrega en|tranzo|permuto)\b/;

function rentalLike(lines: string[], text: string, title: string | null): boolean {
  if (title && HOME_TITLE.test(title)) return true;
  return parseCaption(lines, hashtagsIn(text)).rejected === null;
}

function vehicleKind(text: string, title: string): "auto" | "moto" | null {
  const words = fold(text);
  if (motoRejection(title) === null && MOTO_WORD.test(words) && (displacementOf(text) !== null || motoTypeFromTitle(title) !== null || yearFromText(text, new Date().getUTCFullYear() + 1) !== null)) {
    return "moto";
  }
  const dated = yearFromText(text, new Date().getUTCFullYear() + 1) !== null;
  if (MOTO_ONLY_BRAND.test(words) && !CAR_WORD.test(words) && motoRejection(title) === null && (dated || kmFromText(text) !== null)) return "moto";
  if (dated && (kmFromText(text) !== null || CAR_WORD.test(words))) return "auto";
  return null;
}

/**
 * Bump on every rule change: the next run sorts every stored post again (store.reclassifyPosts).
 * 2 (2026-12-12): anything offered for a price in a selling post is a `producto`.
 */
export const CLASSIFY_VERSION = 2;

export function classifyPost(post: FbGroupPostRaw, groupKind: FbGroupKind): FbPostClass {
  const title = (post.attachmentTitle ?? "").trim();
  const body = (post.text ?? "").trim();
  const text = [title, body].filter(Boolean).join("\n");
  if (!text) return { kind: "otro", reason: "sin texto" };
  const folded = fold(text);
  const firstLine = title && !HOME_TITLE.test(title) ? title : body.split("\n")[0] ?? "";

  if (REQUEST.test(fold(body)) || REQUEST.test(fold(title))) return { kind: "busco", reason: "pedido" };

  const lines = text.split("\n");
  const home = rentalLike(lines, text, post.attachmentTitle);
  const homeSale = !home && SELLS.test(folded) && !RENTS.test(folded) && /\b(?:apartamento|apto|casa|terreno|dormitorios?|monoambiente|padron)\b/.test(folded);
  if (home) {
    if (SELLS.test(folded) && !RENTS.test(folded)) return { kind: "vivienda-venta", reason: "vivienda en venta" };
    const productToo = categoryFor(firstLine, body, RETAIL);
    if (!productToo || groupKind === "alquiler" || HOME_TITLE.test(title)) return { kind: "alquiler", reason: HOME_TITLE.test(title) ? "título de vivienda de Marketplace" : "leyenda de alquiler" };
  }
  if (homeSale) return { kind: "vivienda-venta", reason: "vivienda en venta" };

  const vehicle = vehicleKind(text, firstLine);
  if (vehicle) return { kind: vehicle, reason: vehicle === "moto" ? "moto: palabra y cilindrada, tipo o año" : "auto: año con km o palabra de auto" };

  const category = categoryFor(firstLine, body, RETAIL);
  if (category) return { kind: "producto", reason: `categoría ${category.key}`, category: category.key };
  if (home) return { kind: "alquiler", reason: "leyenda de alquiler" };
  // Anything else offered for a price: what most buy-and-sell posts are («mesa de vidrio $1300»,
  // «farol $500, lámpara $500»). No category (the retail directories take it only once they
  // recognise it); the price has to come with a reason to read it as a sale, never on its own.
  if (post.sale?.priceText) return { kind: "producto", reason: "aviso de Marketplace con precio" };
  if (PRICE.test(folded) && (SELLS.test(folded) || SELLING_HINT.test(folded) || groupKind === "compraventa")) {
    return { kind: "producto", reason: "precio en un aviso de venta" };
  }
  return { kind: "otro", reason: "ninguna regla" };
}
