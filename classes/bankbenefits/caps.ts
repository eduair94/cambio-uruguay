// Lee la frase del tope en las bases de un beneficio. Precisión antes que cobertura: lo que se
// publica es la frase del banco, y el monto sólo cuando la frase trae uno solo.
import type { CapKind, OfficialCap } from "./types";

/** Más largo que esto no es una frase de tope: es un párrafo de bases, y cortarlo cambia lo que dice. */
export const CAP_TEXT_MAX = 200;

/** El HTML de las bases a texto plano; un `<br>` es un corte de frase. */
export function legalToText(html: string): string {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .replace(/\.\s*\./g, ".")
    .trim();
}

/**
 * Frases de un texto de bases. Un punto corta sólo si sigue una mayúscula: «$10.000» y «S.A» no
 * cortan. «…por compra.No aplica…» (sin espacio) sí, cuando el punto viene detrás de minúscula.
 */
export function sentences(text: string): string[] {
  return String(text || "")
    .replace(/([a-záéíóúñ)])\.(?=[A-ZÁÉÍÓÚÑ][a-záéíóúñ])/g, "$1. ")
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/)
    .map((part) => part.trim())
    .filter(Boolean);
}

const MONEY_SOURCE = String.raw`(USD|U\$S|U\$D|US\$|\$)\s*(\d{1,3}(?:\.\d{3})+|\d+)`;
/** Para recorrer todos los montos (matchAll/replace). Nunca con .test: es global y guarda posición. */
const MONEY_ALL = new RegExp(MONEY_SOURCE, "gi");
const HAS_MONEY = new RegExp(MONEY_SOURCE, "i");
/** «(pesos uruguayos diez mil)», «(mil quinientos pesos uruguayos)»: el monto repetido en letras. */
const AMOUNT_IN_WORDS = /\s*\((?=[^)\d]*(?:pesos|d[oó]lares))[^)\d]*\)/gi;

function kindOf(sentence: string, amountAt: number): CapKind {
  const lower = sentence.toLowerCase();
  const tope = lower.indexOf("tope");
  const head = lower.slice(tope, amountAt);
  const tail = lower.slice(amountAt);
  if (/^tope\s+(?:m[aá]ximo\s+)?de\s+(?:compra|factura)/.test(head)) return "purchase";
  if (/descuento|devoluci[oó]n|reintegro/.test(head)) return "discount";
  if (/^[^a-z]*de\s+(?:descuento|devoluci[oó]n|reintegro)/.test(tail.replace(MONEY_ALL, ""))) return "discount";
  return "unspecified";
}

/**
 * Sobre qué se cuenta el tope, con las palabras del banco reducidas a una lista cerrada. Lo que no
 * está en la lista queda en null: la frase entera sigue en `text`.
 */
const PER: Array<[RegExp, string]> = [
  [/por mes y por cuenta|por cuenta y por mes|mensual(?:es)? por cuenta/, "por mes y por cuenta"],
  [/por mes y por tarjeta|por tarjeta y por mes|mensual(?:es)? por tarjeta/, "por mes y por tarjeta"],
  [/por mes|mensual/, "por mes"],
  [/por compra|por factura|por ticket/, "por compra"],
  [/por cuenta/, "por cuenta"],
  [/por tarjeta/, "por tarjeta"],
];

function perOf(sentence: string): string | null {
  const lower = sentence.toLowerCase();
  return PER.find(([pattern]) => pattern.test(lower))?.[1] ?? null;
}

export interface CapReading {
  cap: OfficialCap | null;
  noCap: boolean;
}

/**
 * El tope de unas bases. Con una sola frase de tope, esa frase (y su monto si trae uno). Con varias
 * frases de tope —uno por tipo de tarjeta, uno por compra y otro por mes— van juntas mientras
 * entren en `CAP_TEXT_MAX`; si no entran, no se publica ninguna: media frase de bases engaña.
 */
export function readCap(legalHtml: string): CapReading {
  // «…en el Establecimiento Tope de descuento por compra $ 1.500»: las bases suelen pegar la frase
  // del tope sin punto. Un «Tope» con mayúscula en medio de una frase abre otra.
  const plain = legalToText(legalHtml).replace(/([^.!?\s])\s+(?=Tope\s)/g, "$1. ");
  const all = sentences(plain).filter((s) => /\btopes?\b/i.test(s));
  const without = all.filter((s) => /\bsin\s+topes?\b/i.test(s) && !HAS_MONEY.test(s));
  const withCap = all.filter((s) => !without.includes(s));
  if (!withCap.length) return { cap: null, noCap: without.length > 0 };

  // La misma frase repetida (una por tipo de tarjeta, con el mismo monto) es una sola.
  const clean = [
    ...new Set(
      withCap.map((s) => s.replace(AMOUNT_IN_WORDS, "").replace(/\s+/g, " ").replace(/\s+([.,;])/g, "$1").replace(/[.;,\s-]+$/, ""))
    ),
  ];
  const text = clean.join(". ");
  if (text.length > CAP_TEXT_MAX) return { cap: null, noCap: false };

  const amounts = [...text.matchAll(MONEY_ALL)];
  if (!amounts.length) return { cap: null, noCap: false };
  if (amounts.length > 1 || clean.length > 1) {
    return { cap: { text, amount: null, currency: null, kind: "unspecified", per: null }, noCap: false };
  }
  const hit = amounts[0]!;
  const amount = Number(hit[2]!.replace(/\./g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return { cap: null, noCap: false };
  return {
    cap: {
      text,
      amount,
      currency: hit[1] === "$" ? "UYU" : "USD",
      kind: kindOf(text, hit.index ?? 0),
      per: perOf(text),
    },
    noCap: false,
  };
}
