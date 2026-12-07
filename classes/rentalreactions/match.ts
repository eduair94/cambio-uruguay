// Del aviso que el video muestra a los avisos del directorio que PODRÍAN ser ese. Puro: sin red ni
// base, así se prueba con filas armadas a mano.
//
// La regla sale de medirla (2026-12-01, Montevideo, avisos vistos desde agosto): un precio redondo
// con sus dormitorios no identifica nada — $ 21.000 y 1 dormitorio son 575 propiedades —, el precio
// MÁS los gastos comunes deja 14, y el texto del aviso original («Uruguay y Ejido») deja 1-2. Por eso
// el precio exacto y los dormitorios FILTRAN, los gastos comunes, el barrio y las palabras del aviso
// PUNTÚAN, y sin al menos una de esas señales no hay candidato: mandar 575 avisos a comparar fotos
// no es buscar, es tirar los dados. Ningún candidato se vincula por puntaje: decide la comparación
// de fotos (schema.ts, «mismo»).
import { cellSecond, type SheetLayout } from "./video";
import type { RawListing } from "./schema";
import { neighborhoodFromText } from "../rentals/neighborhoods";

/** Lo que el video dice de un aviso, ya ordenado y con segundos. */
export interface VideoListing {
  startSec: number;
  endSec: number;
  overlayText: string;
  neighborhood: string | null;
  bedrooms: number | null;
  price: number | null;
  commonExpenses: number | null;
  currency: "UYU" | "USD" | null;
  listingText: string;
  /** Segundos con el inmueble a la vista, para comparar. */
  propertySeconds: number[];
}

export interface CandidateRow {
  key: string;
  neighborhood?: string | null;
  address?: string | null;
  title?: string | null;
  description?: string | null;
  firstSeen?: string | null;
  lastSeen?: string | null;
  offers?: Array<{
    listingId?: string;
    commonExpenses?: number | null;
    image?: string | null;
    title?: string | null;
    details?: { images?: string[] | null } | null;
  }>;
}

export interface Candidate {
  key: string;
  listingIds: string[];
  score: number;
  signals: string[];
  photos: string[];
}

const DAY = 86_400_000;
/** Un aviso visto por última vez hasta 60 días antes del video todavía puede ser el que muestra. */
export const LOOKBACK_DAYS = 60;
/** Y uno que el directorio encontró hasta una semana después (las fuentes tardan). */
export const LOOKAHEAD_DAYS = 7;
/** A lo sumo tantos se comparan por foto: cada comparación es una llamada al modelo. */
export const MAX_COMPARE = 6;
const MIN_SCORE = 2;
/** Por encima de esto, un precio "en dólares" de un alquiler son pesos con el signo mal puesto. */
export const MAX_USD_RENT = 4_000;

const CLEAN_TEXT = (value: string): string =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();

/**
 * Palabras del aviso que no dicen DÓNDE ni CUÁL: no suman. "uruguay" también: Mercado Libre la pega a
 * cada dirección («Gaboto 1791, Uruguay»), y la calle Uruguay sola no ubica nada sin su esquina.
 */
const STOP = new Set(
  (
    "alquiler alquilo alquila alquileres apartamento apartamentos apto aptos casa dormitorio dormitorios dorm " +
    "monoambiente ambiente ambientes gastos comunes gasto incluidos garantia garantias aseguradora anda deposito " +
    "montevideo uruguay zona barrio excelente hermoso hermosa lindo linda amplio amplia luminoso luminosa reciclado " +
    "piso planta baja alto frente contrafrente para con sin entre esquina calle avenida pesos dolares precio " +
    "mensual mes inmobiliaria propiedades negocios disponible consultas whatsapp oportunidad nuevo nueva " +
    "cocina baño bano living comedor patio balcon terraza"
  ).split(" "),
);

/** Palabras con las que el aviso se puede buscar: ≥ 4 letras, no genéricas, no números de teléfono. */
export function placeWords(text: string): string[] {
  const out = new Set<string>();
  for (const word of CLEAN_TEXT(text).split(" ")) {
    if (word.length < 4 || STOP.has(word) || /^\d+$/.test(word)) continue;
    out.add(word);
  }
  return [...out];
}

const isInt = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);

/** Los montos escritos en un texto: «$30.500», «30,500», «30500». */
export function amountsIn(text: string): number[] {
  return (String(text || "").match(/\d{1,3}(?:[.,]\d{3})+|\d{4,}/g) ?? []).map(raw => Number(raw.replace(/[.,]/g, "")));
}

/** De la respuesta del modelo a avisos con segundos; descarta lo que no tiene forma. */
export function normalizeListings(raw: unknown, layout: SheetLayout, sheets: number, durationSec: number): VideoListing[] {
  const perSheet = layout.cols * layout.rows;
  const list = Array.isArray((raw as { listings?: unknown })?.listings) ? ((raw as { listings: RawListing[] }).listings) : [];
  const validCell = (sheet: unknown, cell: unknown): boolean =>
    isInt(sheet) && isInt(cell) && sheet >= 0 && sheet < sheets && cell >= 0 && cell < perSheet;
  const second = (sheet: number, cell: number): number => Math.min(cellSecond(layout, sheet, cell), Math.max(0, durationSec - 0.5));
  const out: VideoListing[] = [];
  for (const item of list) {
    if (!item || !validCell(item.firstSheet, item.firstCell) || !validCell(item.lastSheet, item.lastCell)) continue;
    const startSec = second(item.firstSheet, item.firstCell);
    const endSec = Math.max(startSec, second(item.lastSheet, item.lastCell));
    const positive = (value: unknown): number | null => (isInt(value) && value > 0 && value < 100_000_000 ? value : null);
    const bedrooms = isInt(item.bedrooms) && item.bedrooms >= 0 && item.bedrooms <= 10 ? item.bedrooms : null;
    const propertySeconds = (Array.isArray(item.propertyCells) ? item.propertyCells : [])
      .filter(ref => validCell(ref?.sheet, ref?.cell))
      .map(ref => second(ref.sheet, ref.cell))
      .filter((value, index, all) => all.indexOf(value) === index)
      .slice(0, 4);
    const price = positive(item.price);
    let currency: VideoListing["currency"] = item.currency === "UYU" || item.currency === "USD" ? item.currency : null;
    // «ALQUILER U$12.900» por un monoambiente del Centro (Parte 8, medido): el aviso puso mal el signo.
    // Ningún alquiler de Montevideo cuesta más de US$ 4.000 por mes; ese número son pesos.
    if (currency === "USD" && price !== null && price > MAX_USD_RENT) currency = "UYU";
    out.push({
      startSec,
      endSec,
      overlayText: String(item.overlayText ?? "").slice(0, 200).trim(),
      neighborhood: typeof item.neighborhood === "string" && item.neighborhood.trim() ? item.neighborhood.trim().slice(0, 80) : null,
      bedrooms,
      price,
      commonExpenses: positive(item.commonExpenses),
      currency,
      // Los teléfonos no se guardan aunque el modelo los copie.
      listingText: String(item.listingText ?? "").replace(/\+?\d[\d\s.-]{6,}\d/g, " ").replace(/\s+/g, " ").slice(0, 300).trim(),
      propertySeconds: propertySeconds.length ? propertySeconds : [startSec + Math.min(2, endSec - startSec)],
    });
  }
  return out.sort((a, b) => a.startSec - b.startSec);
}

/**
 * En qué departamento buscar el aviso: el del lugar que el video ESCRIBE (etiqueta o captura del
 * aviso), si nombra uno solo sin ambigüedad; si no, el del canal. @nickhunds muestra avisos de
 * Pando y Parque del Plata (medido 2026-12-01): buscarlos en Montevideo es no encontrarlos nunca.
 * Un nombre genérico («Centro») no mueve nada: lo descarta neighborhoodFromText.
 */
export function listingDepartment(listing: VideoListing, fallback: string): string {
  const text = [listing.neighborhood ?? "", listing.overlayText, listing.listingText].join(" · ");
  return neighborhoodFromText(text, "")?.department ?? fallback;
}

/** El filtro que va a la base (sólo campos con índice). null = este aviso no se puede buscar. */
export function candidateQuery(listing: VideoListing, department: string, videoDate: Date): Record<string, unknown> | null {
  if (listing.price === null) return null;
  // Sólo pesos: un alquiler en dólares no tiene priceUyu exacto con qué comparar.
  if (listing.currency !== null && listing.currency !== "UYU") return null;
  const from = new Date(videoDate.getTime() - LOOKBACK_DAYS * DAY).toISOString().slice(0, 10);
  const to = new Date(videoDate.getTime() + LOOKAHEAD_DAYS * DAY).toISOString().slice(0, 10);
  // La etiqueta del canal a veces lleva el TOTAL («$30.500 + $5.500 GC · $36.000») y el modelo toma
  // ése (Parte 7, medido): con gastos comunes leídos se busca también el alquiler sin ellos.
  // Sólo si la etiqueta ESCRIBE ese alquiler: si no, cada aviso sumaría candidatos a un precio que nadie dijo.
  const prices = [listing.price];
  const rentOnly = listing.commonExpenses !== null ? listing.price - listing.commonExpenses : 0;
  if (rentOnly > 0 && amountsIn(`${listing.overlayText} ${listing.listingText}`).includes(rentOnly)) prices.push(rentOnly);
  return {
    department,
    propertyType: { $in: ["apartamento", "casa"] },
    // Sin dormitorios legibles se busca igual: el índice sigue sirviendo y el puntaje exige una señal propia.
    ...(listing.bedrooms !== null ? { bedrooms: listing.bedrooms } : {}),
    priceUyu: prices.length > 1 ? { $in: prices } : listing.price,
    lastSeen: { $gte: from },
    firstSeen: { $lte: to },
  };
}

/** Puntaje de cada fila que pasó el filtro; vuelven sólo las que tienen una señal propia, mejor primero. */
export function rankCandidates(listing: VideoListing, rows: readonly CandidateRow[]): Candidate[] {
  const words = placeWords(listing.listingText);
  const hood = listing.neighborhood ? CLEAN_TEXT(listing.neighborhood) : "";
  const out: Candidate[] = [];
  for (const row of rows) {
    if (!row?.key) continue;
    const offers = Array.isArray(row.offers) ? row.offers : [];
    const signals: string[] = [];
    let score = 0;
    if (listing.commonExpenses !== null) {
      const known = offers.map(offer => offer?.commonExpenses).filter((value): value is number => typeof value === "number" && value > 0);
      if (known.some(value => value === listing.commonExpenses)) {
        score += 3;
        signals.push("gastos comunes");
      } else if (known.length && known.every(value => Math.abs(value - listing.commonExpenses!) / listing.commonExpenses! > 0.15)) {
        // El aviso dice otros gastos comunes: es otra unidad, aunque cueste lo mismo.
        continue;
      }
    }
    if (hood && CLEAN_TEXT(String(row.neighborhood ?? "")) === hood) {
      score += 2;
      signals.push("barrio");
    }
    if (words.length) {
      const haystack = ` ${CLEAN_TEXT([row.address, row.title, row.description, ...offers.map(offer => offer?.title)].filter(Boolean).join(" "))} `;
      const hits = words.filter(word => haystack.includes(` ${word} `)).slice(0, 3);
      if (hits.length) {
        score += hits.length;
        signals.push(`texto: ${hits.join(", ")}`);
      }
    }
    if (score < MIN_SCORE) continue;
    const photos: string[] = [];
    for (const offer of offers) {
      for (const url of [offer?.image, ...(offer?.details?.images ?? [])]) {
        if (typeof url === "string" && /^https:\/\//.test(url) && !photos.includes(url)) photos.push(url);
      }
    }
    if (!photos.length) continue;
    out.push({
      key: row.key,
      listingIds: offers.map(offer => offer?.listingId).filter((id): id is string => typeof id === "string" && !!id),
      score,
      signals,
      photos: photos.slice(0, 8),
    });
  }
  return out.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key)).slice(0, MAX_COMPARE);
}
