import { stripAccents } from "../rentals/normalize";

/** Lower case, no accents, straight units: the form every reader of this folder matches against. */
export function plain(value: string): string {
  return stripAccents(String(value ?? ""))
    .toLowerCase()
    .replace(/²/g, "2")
    .replace(/[“”«»]/g, '"')
    .replace(/[ \t\u00A0]+/g, " ");
}

/**
 * A measure as Uruguayan adverts write it. `.` and `,` before exactly three digits group thousands
 * ("4.488 m2" is 4488); anything else is a decimal point ("41.50", "27,2"). A leading zero is never
 * a grouped thousand ("0,500 ha" is half a hectare).
 */
export function readNumber(raw: string): number | null {
  const text = raw.replace(/\s/g, "").replace(/[.,]+$/, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  let value: number;
  if (/^[1-9]\d{0,2}(?:[.,]\d{3})+$/.test(text)) value = Number(text.replace(/[.,]/g, ""));
  else if (/^[1-9]\d{0,2}(?:\.\d{3})+,\d{1,2}$/.test(text)) value = Number(text.replace(/\./g, "").replace(",", "."));
  else if (/^[1-9]\d{0,2}(?:,\d{3})+\.\d{1,2}$/.test(text)) value = Number(text.replace(/,/g, ""));
  else if (/^\d+(?:[.,]\d+)?$/.test(text)) value = Number(text.replace(",", "."));
  else return null;
  return Number.isFinite(value) ? value : null;
}

/** Whether the words right before a match deny it ("sin saneamiento", "no cuenta con luz"). */
export function denied(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 40), index);
  return /\b(?:sin|ni|nunca|jamas|tampoco|(?:libre|fuera|lejos) de|no(?: (?:es|son|siendo|esta|se trata de|se encuentra|tiene|hay|cuenta con|posee|llega|dispone de|incluye|acepta|se aceptan?|se venden?|se|corresponden? a))?|falta(?:n|ria)?|carece de|a falta de)(?: (?:el|la|los|las|un|una|tod[oa]s?|cualquier|de|en|venta de|servicios? de|red de|conexion (?:a|de)))*\s*$/.test(before);
}
