// El PERFIL de WhatsApp de un número de las mesas de contactos: lo que la cuenta muestra a cualquiera
// que la agende (nombre, «info», foto) y, si es una cuenta de empresa, su perfil comercial (nombre
// comercial, rubro, descripción, dirección, correo, web, horario). Sale de `GET /number/{n}` del
// WhatsApp Checker y se guarda en `phonewachecks.profile`, al lado del veredicto.
//
// La proyección es una LISTA BLANCA campo por campo: lo que el checker agregue mañana no se publica
// solo. Nunca se toma `faceAnalysis` (edad, género y etnia que una IA infiere de la foto), ni las
// marcas internas del checker, ni la URL firmada de `pps.whatsapp.net` (vence en días): la foto es la
// copia estable del propio checker (`urlImage`). Ver docs/app/CONTACTOS_WHATSAPP.md.
import type { WaCheckRecord } from "./verdict";

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Un perfil se relee al mes: el nombre, la foto y la «info» cambian, el rubro casi nunca. */
export const PROFILE_REFRESH_DAYS = 30;
const PROFILE_RETRY_HOURS = [6, 24, 72];
const ABOUT_HISTORY_MAX = 5;
const TEXT_MAX = 700;
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type WeekDay = (typeof DAYS)[number];

export interface WaBusinessProfile {
  name: string | null;
  description: string | null;
  categories: string[];
  email: string | null;
  websites: string[];
  address: string | null;
  /** Lo que la empresa ubicó en el mapa de WhatsApp; null si no lo hizo (el checker manda 0,0). */
  location: { lat: number; lng: number } | null;
  /** Por día: `open_24h`, `closed`, `appointment_only` o franjas «09:00–18:00». Sin horario, null. */
  hours: Partial<Record<WeekDay, string>> | null;
  /** Desde cuándo la cuenta es de empresa (ISO). */
  memberSince: string | null;
  /** `low`/`medium`/`high` según WhatsApp; `unknown` no se guarda. */
  verifiedLevel: string | null;
  official: boolean;
  linkedToFacebook: boolean;
}

export interface WaProfile {
  /** El nombre que la persona se puso en WhatsApp. */
  name: string | null;
  about: string | null;
  aboutHistory: Array<{ about: string; date: string | null }>;
  photoUrl: string | null;
  isBusiness: boolean;
  isEnterprise: boolean;
  isVerified: boolean;
  business: WaBusinessProfile | null;
}

export interface WaProfileState {
  profile?: WaProfile | null;
  profileAt?: string | null;
  profileAttemptAt?: string | null;
  profileFailures?: number;
  profileError?: string | null;
}

type Raw = Record<string, unknown>;
const obj = (value: unknown): Raw | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : null;

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean ? clean.slice(0, TEXT_MAX) : null;
}

function isoDate(value: unknown): string | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

/** Sólo una URL https: el campo lo escribe la empresa y llega cualquier cosa («brickellprop.uy@gmail.com»). */
function httpsUrl(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function email(value: unknown): string | null {
  const raw = text(value);
  return raw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : null;
}

/** «09:00–18:00» a partir de minutos desde la medianoche, el formato de WhatsApp. */
const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

function hoursOf(raw: Raw | null): WaBusinessProfile["hours"] {
  const config = obj(raw?.config);
  if (!config) return null;
  const out: Partial<Record<WeekDay, string>> = {};
  for (const day of DAYS) {
    const entry = obj(config[day]);
    const mode = typeof entry?.mode === "string" ? entry.mode : null;
    if (!mode) continue;
    if (mode === "specific_hours") {
      const spans = (Array.isArray(entry?.hours) ? entry.hours : [])
        .map(span => {
          const s = obj(span);
          const open = Number(s?.open_time ?? s?.openTime);
          const close = Number(s?.close_time ?? s?.closeTime);
          return Number.isFinite(open) && Number.isFinite(close) ? `${clock(open)}–${clock(close)}` : null;
        })
        .filter((span): span is string => Boolean(span));
      // «specific_hours» sin franjas es lo que guarda WhatsApp cuando nadie cargó el horario.
      if (spans.length) out[day] = spans.join(", ");
    } else out[day] = mode;
  }
  return Object.keys(out).length ? out : null;
}

function locationOf(raw: Raw): WaBusinessProfile["location"] {
  const lat = Number(raw.latitude);
  const lng = Number(raw.longitude);
  // El checker manda 0,0 cuando la empresa no ubicó nada, y su `location` es un geocodificado
  // de la dirección escrita: no es lo que la empresa marcó, no se publica como si lo fuera.
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

function businessOf(raw: Raw | null): WaBusinessProfile | null {
  if (!raw) return null;
  const categories = (Array.isArray(raw.categories) ? raw.categories : [])
    .map(item => text(obj(item)?.localized_display_name) ?? text(obj(item)?.id))
    .filter((item): item is string => Boolean(item));
  const websites = (Array.isArray(raw.website) ? raw.website : [raw.website])
    .map(httpsUrl)
    .filter((item): item is string => Boolean(item));
  const memberSinceTs = Number(raw.memberSinceTs);
  const level = text(raw.verifiedLevel);
  return {
    name: text(raw.displayName),
    description: text(raw.description),
    categories: [...new Set(categories)],
    email: email(raw.email),
    websites: [...new Set(websites)],
    address: text(raw.address),
    location: locationOf(raw),
    hours: hoursOf(obj(raw.businessHours)),
    memberSince: Number.isFinite(memberSinceTs) && memberSinceTs > 0 ? new Date(memberSinceTs * 1000).toISOString() : null,
    verifiedLevel: level && level !== "unknown" ? level : null,
    official: raw.isOfficial === true,
    linkedToFacebook: raw.linkedToFacebook === true,
  };
}

/** La respuesta de `/number/{n}` → lo que se guarda. `null` si el número no existe en WhatsApp. */
export function pickProfile(raw: unknown): WaProfile | null {
  const entry = obj(raw);
  if (!entry || entry.exists === false) return null;
  const history = (Array.isArray(entry.aboutHistory) ? entry.aboutHistory : [])
    .map(item => ({ about: text(obj(item)?.about), date: isoDate(obj(item)?.date) }))
    .filter((item): item is { about: string; date: string | null } => Boolean(item.about))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, ABOUT_HISTORY_MAX);
  const isBusiness = entry.isBusiness === true;
  const photo = entry.hasUrlImage === false ? null : httpsUrl(entry.urlImage);
  return {
    name: text(entry.pushname) ?? text(entry.shortName),
    about: text(entry.about),
    aboutHistory: history,
    photoUrl: photo,
    isBusiness,
    isEnterprise: entry.isEnterprise === true,
    isVerified: entry.isVerified === true,
    business: isBusiness ? businessOf(obj(entry.businessProfile)) : null,
  };
}

/** Cuándo toca (re)leer el perfil: sólo de números con WhatsApp. */
export function profileDueAt(record: (WaCheckRecord & WaProfileState) | undefined): number {
  if (!record || record.status !== "yes") return Number.POSITIVE_INFINITY;
  const failures = record.profileFailures ?? 0;
  if (failures > 0) {
    const attempt = Date.parse(record.profileAttemptAt ?? "") || 0;
    return attempt + PROFILE_RETRY_HOURS[Math.min(failures, PROFILE_RETRY_HOURS.length) - 1]! * HOUR;
  }
  const at = Date.parse(record.profileAt ?? "");
  return Number.isFinite(at) ? at + PROFILE_REFRESH_DAYS * DAY : 0;
}

/** Los perfiles para esta corrida: primero los nunca leídos, después los más viejos. */
export function pickProfilesDue(
  records: Iterable<WaCheckRecord & WaProfileState>,
  now: number,
  limit: number
): string[] {
  return [...records]
    .map(record => ({ phone: record.phone, due: profileDueAt(record) }))
    .filter(item => item.due <= now)
    .sort((a, b) => a.due - b.due || a.phone.localeCompare(b.phone))
    .slice(0, limit)
    .map(item => item.phone);
}

/** El estado después de una lectura. Una falla nunca borra el perfil guardado. */
export function nextProfileState(
  previous: WaProfileState | undefined,
  result: { profile: WaProfile | null } | { error: string },
  nowIso: string
): WaProfileState {
  if ("error" in result) {
    return {
      profile: previous?.profile ?? null,
      profileAt: previous?.profileAt ?? null,
      profileAttemptAt: nowIso,
      profileFailures: (previous?.profileFailures ?? 0) + 1,
      profileError: result.error.slice(0, 200),
    };
  }
  return { profile: result.profile, profileAt: nowIso, profileAttemptAt: nowIso, profileFailures: 0, profileError: null };
}
