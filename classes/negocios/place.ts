// Una ficha de Places tal como llega, reducida a lo que se guarda.
import { addressParts, departmentOf } from "../desarmaderos/google";
import { fold, tidyName } from "../residenciales/text";
import { departmentAt } from "./geo";
import { FOOD_TRADE, OTHER_TRADE, type Rubro } from "./rubros";
import type { BusinessPlace, NegocioHours } from "./types";

/** El barrio del INE de un punto de Montevideo, o null. */
export type LocateBarrio = (lng: number, lat: number) => string | null;
export type PlaceFacts = Omit<BusinessPlace, "slug" | "firstSeen" | "sweep" | "details" | "phone" | "whatsapp" | "site" | "reading" | "opinions" | "unread" | "detailsRetry" | "siteRetry" | "readingRetry">;

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const number = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

const NAME_MAX = 70;
/** «Clínica X | Implantes, ortodoncia y más…»: del nombre lleno de palabras queda la primera parte. */
export function placeName(raw: string): string {
  const name = tidyName(raw.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ""));
  if (name.length <= NAME_MAX) return name;
  // Primero por lo que separa de verdad: un punto puede ser el de «Dra.» u «Odont.».
  const parts = [/\s*[|•(]/, /\s[-–—]\s/, /,\s/, /(?<=\p{L}{5})\.\s/u].map(mark => name.split(mark)[0]);
  return parts.find(part => part.length <= NAME_MAX && part.includes(" ")) ?? `${name.slice(0, name.lastIndexOf(" ", NAME_MAX))}…`;
}

/** Al sur de esto no hay frontera de tierra; más arriba, un punto a menos de 3 km de otro país es dudoso. */
const NO_BORDER_SOUTH_OF = -34.3;
const NEAR_BORDER = 0.03;
const wellInside = (lat: number, lng: number): boolean =>
  lat < NO_BORDER_SOUTH_OF || [[NEAR_BORDER, 0], [-NEAR_BORDER, 0], [0, NEAR_BORDER], [0, -NEAR_BORDER]].every(([dLat, dLng]) => departmentAt(lat + dLat, lng + dLng));

/** Departamento y localidad: los que escribe Google, y si no los dice, el contorno del departamento. */
function whereIs(place: Record<string, any>, lat: number, lng: number): { department: string; locality: string | null } | null {
  const code = text(place.plus_code?.compound_code);
  // «Concepción del Uruguay, Entre Ríos, Argentina» nombra a Uruguay: vale sólo como país, al final.
  if (code && !/, Uruguay$/.test(code)) return null;
  const written = code?.replace(/^\S+\s+/, "").replace(/, Uruguay$/, "") ?? null;
  const named = written && departmentOf(written);
  if (named) return { department: named, locality: written.includes(", ") ? addressParts(written).locality : null };
  const department = departmentAt(lat, lng);
  if (!department) return null;
  if (written) return { department, locality: written };
  // Sin código: los que van a domicilio o cargaron mal la dirección. En la frontera el contorno no alcanza.
  if (!/^\+598/.test(text(place.international_phone_number) ?? "") && !wellInside(lat, lng)) return null;
  const last = text(place.vicinity)?.split(", ").pop() ?? "";
  return { department, locality: last.length > 3 && !/[\d+]/.test(last) ? last : null };
}

/** ¿Es de este rubro? Lo dice el tipo que le puso Google o su nombre. */
export function belongsTo(rubro: Rubro, name: string, types: readonly string[]): boolean {
  const key = fold(name);
  if (key.replace(/[^a-z]/g, "").length < 3 || rubro.reject?.test(key)) return false;
  if (rubro.notTypes?.some(type => types.includes(type))) return false;
  return (!!rubro.type && types.includes(rubro.type)) || (rubro.accept.test(key) && !OTHER_TRADE.test(key) && (!!rubro.food || !FOOD_TRADE.test(key)));
}

/** null si no es de Uruguay o no es de este rubro. Un service oficial (`official`) es del rubro aunque su nombre no lo diga. */
export function placeFacts(raw: unknown, rubro: Rubro, locate: LocateBarrio, day: string, official?: ReadonlySet<string>): PlaceFacts | null {
  const place = (raw ?? {}) as Record<string, any>;
  const placeId = text(place.place_id);
  const written = text(place.name);
  const lat = number(place.geometry?.location?.lat);
  const lng = number(place.geometry?.location?.lng);
  if (!placeId || !written || lat === null || lng === null) return null;
  if (!official?.has(placeId) && !belongsTo(rubro, written, Array.isArray(place.types) ? place.types : [])) return null;
  const where = whereIs(place, lat, lng);
  if (!where) return null;
  const { street } = addressParts(`${text(place.vicinity) ?? ""}, `);
  const reviews = number(place.user_ratings_total) ?? 0;
  return {
    rubro: rubro.key,
    placeId,
    name: placeName(written),
    // «Juan L. Lacaze» sola en `vicinity` es la localidad, no la calle.
    address: street && fold(street) !== fold(where.locality ?? where.department) ? street : null,
    ...where,
    barrio: where.department === "Montevideo" ? locate(lng, lat) : null,
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    rating: reviews ? number(place.rating) : null,
    reviews,
    status: { CLOSED_PERMANENTLY: "cerrado", CLOSED_TEMPORARILY: "cerrado-por-ahora" }[String(place.business_status)] as "cerrado" | undefined ?? "abierto",
    seenAt: day,
  };
}

interface Period {
  open?: { day?: number; time?: string };
  close?: { day?: number; time?: string };
}
/** El resumen que se guarda del horario de una ficha; null si no lo tiene. */
export function hoursOf(raw: unknown, day: string): NegocioHours | null {
  const periods = (raw as { periods?: Period[] } | undefined)?.periods?.filter(period => period.open?.time && period.open.day !== undefined);
  if (!periods?.length) return null;
  // Google escribe «siempre abierto» como un solo período que abre el domingo a las 0 y no cierra.
  const open24 = periods.length === 1 && !periods[0].close;
  const on = (weekday: number): boolean => open24 || periods.some(period => period.open!.day === weekday);
  const late = periods.some(({ open, close }) => open!.day! >= 1 && open!.day! <= 5 && !!close?.time && (close.day !== open!.day || close.time >= "2200"));
  return { open24, saturday: on(6), sunday: on(0), late: open24 || late, readAt: day };
}

/** La dirección de su página, única en el rubro: el nombre, después dónde queda, después un número. */
export function slugFor(facts: Pick<PlaceFacts, "name" | "barrio" | "locality" | "department">, taken: ReadonlySet<string>): string {
  const dashed = (value: string): string => fold(value).replace(/ /g, "-");
  const name = dashed(facts.name).slice(0, 60).replace(/-+$/, "") || "negocio";
  const options = [name, `${name}-${dashed(facts.barrio ?? facts.locality ?? facts.department)}`];
  const free = options.find(option => !taken.has(option));
  if (free) return free;
  let copy = 2;
  while (taken.has(`${options[1]}-${copy}`)) copy++;
  return `${options[1]}-${copy}`;
}
