// Desarmaderos y casas de autopartes con ficha en Google Maps, por el proxy de Places del VPS (`:2221`,
// classes/armadores/sources/google.ts, que cuenta por qué se cruzan formulaciones con centros: el
// proxy no reenvía `pagetoken` y cada consulta da 20 negocios como mucho).
//
// Medido el 22/12/2026: 93 consultas devolvieron 196 fichas, 125 con el rubro en el nombre y más de la
// tercera parte de Argentina o Brasil (Google contesta la frontera). Por eso el departamento sale de
// la DIRECCIÓN y no de la zona buscada, y sin «Departamento de …» la ficha no entra.
//
// Precisión: entra sólo lo que SE LLAMA desarmadero, autopartes o repuestos usados. Una casa de
// repuestos nuevos sale en las mismas búsquedas y no es un desarmadero.
import type { GooglePlace, GoogleSearch } from "../armadores/sources/google";
import type { DesarmaderoEntry, DesarmaderoKind } from "./types";

const WORDINGS = ["desarmadero de autos", "desarmadero", "autopartes usados"];
/** Un centro por zona grande de Montevideo y Canelones, y uno por ciudad del interior. */
const CENTERS: ReadonlyArray<readonly [string, number, number]> = [
  ["Montevideo centro", -34.88, -56.17],
  ["Montevideo oeste", -34.85, -56.26],
  ["Montevideo este", -34.81, -56.08],
  ["Montevideo norte", -34.78, -56.2],
  ["Las Piedras", -34.73, -56.22],
  ["Barros Blancos", -34.75, -56.0],
  ["Ciudad de la Costa", -34.8, -55.93],
  ["Atlántida", -34.77, -55.76],
  ["Canelones", -34.52, -56.28],
  ["Santa Lucía", -34.45, -56.39],
  ["Ciudad del Plata", -34.76, -56.38],
  ["San José", -34.34, -56.71],
  ["Maldonado", -34.9, -54.95],
  ["Rocha", -34.48, -54.33],
  ["Chuy", -33.7, -53.46],
  ["Treinta y Tres", -33.23, -54.38],
  ["Minas", -34.37, -55.24],
  ["Melo", -32.37, -54.17],
  ["Rivera", -30.9, -55.55],
  ["Tacuarembó", -31.71, -55.98],
  ["Artigas", -30.4, -56.47],
  ["Bella Unión", -30.25, -57.6],
  ["Salto", -31.39, -57.96],
  ["Paysandú", -32.32, -58.08],
  ["Fray Bentos", -33.12, -58.3],
  ["Mercedes", -33.25, -58.03],
  ["Colonia", -34.46, -57.83],
  ["Carmelo", -34.0, -58.28],
  ["Florida", -34.1, -56.21],
  ["Durazno", -33.38, -56.52],
  ["Trinidad", -33.52, -56.9],
];
export const DESARMADERO_RADIUS_M = 30_000;
export const DESARMADERO_SEARCHES: readonly GoogleSearch[] = WORDINGS.flatMap(query =>
  CENTERS.map(([, lat, lng]) => ({ query, lat, lng }))
);

const DEPARTMENTS = [
  "Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja", "Maldonado", "Montevideo",
  "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres",
] as const;

const fold = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// «Desrmadero de autos el Ruvio» existe: la vocal que falta no lo saca.
const DISMANTLES = /\bdesa?rm(ad|ader|e)|\bdesguac|\bdeshues/;
const PARTS = /auto\s?partes?\b|\b(repuestos?|partes)\b.*\busad[oa]s?\b/;
// Lo que comparte el nombre y no es de autos: el bar, las motos, los tractores, la maquinaria.
const OTHER = /\bbar\b|\bmotos?\b|\btractor|\bagr[io]|\bagoro|\bbici|\bcelular|\bmaquinaria/;

export function desarmaderoKind(name: string): DesarmaderoKind | null {
  const text = fold(name);
  if (OTHER.test(text)) return null;
  if (DISMANTLES.test(text)) return "desarmadero";
  return PARTS.test(text) ? "autopartes" : null;
}

/** El departamento uruguayo que escribe la dirección, o null (Argentina, Brasil o sin departamento). */
export function departmentOf(address: string): string | null {
  if (/\b(argentina|brasil|brazil)\s*$/i.test(address.trim())) return null;
  const last = address.split(",").pop()?.trim() ?? "";
  const named = /^Departamento de (.+)$/i.exec(last)?.[1] ?? /^(.+) Department$/i.exec(last)?.[1];
  return DEPARTMENTS.find(name => named && fold(name) === fold(named)) ?? null;
}

const PLUS_CODE = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b\s*/i;
const EMPTY_STREET = /^(unnamed road|departamento de)$/i;

/** «Ruta 8 791, 15500 Barros Blancos, Departamento de Canelones» → calle y localidad. */
export function addressParts(address: string): { street: string | null; locality: string | null } {
  const parts = address.split(", ").map(part => part.trim());
  parts.pop();
  // El código postal va siempre pegado a la localidad, que es la última parte antes del departamento.
  const locality = (parts.pop() ?? "").replace(/^[\d.\s]+/, "").trim();
  const street = parts
    .map(part => part.replace(PLUS_CODE, "").replace(/^\d{5}$/, "").trim())
    .filter(part => part && !EMPTY_STREET.test(part) && !PLUS_CODE.test(part))
    .join(", ")
    .replace(/\s*(?:\by|&)$/, "");
  return { street: /[a-záéíóúñ]{3}/i.test(street) ? street : null, locality: /[a-záéíóúñ]{3}/i.test(locality) ? locality : null };
}

export function desarmaderoEntry(
  place: GooglePlace,
  locate: (lng: number, lat: number) => string | null,
  day: string
): DesarmaderoEntry | null {
  if (place.status === "CLOSED_PERMANENTLY" || place.status === "CLOSED_TEMPORARILY") return null;
  const kind = desarmaderoKind(place.name);
  const department = departmentOf(place.address ?? "");
  if (!kind || !department) return null;
  const { street, locality } = addressParts(place.address ?? "");
  const barrio = department === "Montevideo" && street && place.lat !== null && place.lng !== null ? locate(place.lng, place.lat) : null;
  return {
    placeId: place.placeId,
    name: place.name.replace(/\s+/g, " ").trim(),
    kind,
    department,
    locality,
    barrio,
    address: street,
    rating: place.rating !== null && place.count > 0 ? { value: place.rating, count: place.count } : null,
    firstSeen: day,
    lastSeen: day,
  };
}
