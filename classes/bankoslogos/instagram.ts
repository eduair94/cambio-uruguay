// La API de Instagram propia (igapi.checkleaked.com, una pila de cuentas que rota): la foto de
// perfil de un usuario y la búsqueda por nombre. La clave viaja sólo en `Authorization` y sale de
// `igapi_key` en la raíz (la escribe el deploy desde un secreto de CI) o de `IGAPI_KEY`; sin clave
// el job no usa Instagram y lo anota, para volver cuando la haya.
import fs from "fs";
import path from "path";
import { brandTokens, compactText, mentionsBrand, normalizeText } from "../bankosbrands/text";

export const IGAPI_BASE = "https://igapi.checkleaked.com";
/** Medido el 21/12/2026: ~2,6 s por lectura con la pila libre y hasta 55 s con la pila cargada. */
const TIMEOUT_MS = 90_000;
/** Lecturas a la vez: más no rinde más (la pila de cuentas la comparten otros proyectos). */
const CONCURRENCY = 2;
/** Tantas fallas seguidas = la API está caída: se la deja descansar… */
export const BREAKER_FAILURES = 8;
const PAUSE_MS = 10 * 60 * 1000;
/**
 * Una lectura cada 28 s, ~130 por hora. La pila son pocas cuentas y la comparten otros proyectos: el
 * 21/12/2026 este job leía ~1.200 por hora e Instagram ya había cerrado la sesión de tres. La API
 * corta a esta clave cerca de las 150 por hora.
 */
export const READ_GAP_MS = 28_000;
/** Con un 429 se espera lo que pide la API (a lo sumo una hora) y se repite la misma lectura. */
const RATE_LIMIT_TRIES = 3;
const RATE_LIMIT_MAX_MS = 60 * 60 * 1000;
/** …hasta tantas veces por corrida; después la corrida sigue sin Instagram. */
export const MAX_PAUSES = 6;

/** Lo que el job usa de un perfil. */
export interface InstagramProfile {
  username: string;
  fullName: string;
  biography: string;
  externalUrl: string | null;
  isPrivate: boolean;
  followerCount: number;
  countryCode: string | null;
  /** La foto en tamaño completo (o la chica si no hay otra). */
  picture: string | null;
}

/** Un resultado de la búsqueda de usuarios. */
export interface InstagramHit {
  username: string;
  fullName: string;
  isPrivate: boolean;
}

export interface InstagramClient {
  profile(username: string): Promise<InstagramProfile | null>;
  search(query: string): Promise<InstagramHit[]>;
}

/** La clave: el archivo que escribe el deploy, o la variable de entorno; null si no hay ninguna. */
export function instagramKey(env: NodeJS.ProcessEnv = process.env, root = process.cwd()): string | null {
  const fromEnv = (env.IGAPI_KEY || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const fromFile = fs.readFileSync(path.join(root, "igapi_key"), "utf8").trim();
    return fromFile || null;
  } catch {
    return null;
  }
}

/** Un usuario con forma de usuario de Instagram, o null. Acepta «@x», «x» y la URL del perfil. */
export function handleOf(value: string | null | undefined): string | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const fromUrl = /^https?:\/\/(?:www\.|m\.)?instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[?#].*)?$/i.exec(raw);
  const handle = (fromUrl ? fromUrl[1]! : raw.replace(/^@/, "")).toLowerCase();
  if (!/^[a-z0-9._]{2,30}$/.test(handle)) return null;
  if (["p", "reel", "reels", "explore", "stories", "accounts", "tv"].includes(handle)) return null;
  return handle;
}

/** El cliente HTTP. Un error de red o un 5xx tira: el job lo cuenta como falla, no como «no tiene». */
export function createInstagramClient(key: string, fetcher: typeof fetch = fetch): InstagramClient {
  const get = async (route: string, query: Record<string, string>): Promise<any | null> => {
    const url = `${IGAPI_BASE}${route}?${new URLSearchParams(query)}`;
    const response = await fetcher(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // 404: el usuario no existe. Cualquier otro 4xx es nuestro (clave, parámetros): también tira.
    if (response.status === 404) return null;
    if (response.status === 429) throw new InstagramRateLimited(Number(response.headers.get("retry-after")) * 1000 || PAUSE_MS);
    if (!response.ok) throw new Error(`igapi ${route} ${response.status}`);
    const body = (await response.json()) as { data?: unknown };
    return body?.data ?? null;
  };
  return {
    async profile(username) {
      const data = await get("/api/user/info", { username });
      if (!data || typeof data !== "object") return null;
      return {
        username: String(data.username || username).toLowerCase(),
        fullName: String(data.fullName || ""),
        biography: String(data.biography || ""),
        externalUrl: typeof data.externalUrl === "string" ? data.externalUrl : null,
        isPrivate: Boolean(data.isPrivate),
        followerCount: Number(data.followerCount) || 0,
        countryCode: typeof data.businessAddress?.countryCode === "string" ? data.businessAddress.countryCode : null,
        picture:
          (typeof data.hdProfilePicUrl === "string" && data.hdProfilePicUrl) ||
          (typeof data.profilePicUrl === "string" && data.profilePicUrl) ||
          null,
      };
    },
    async search(query) {
      const data = await get("/api/search/users", { q: query });
      const users = Array.isArray(data) ? data : Array.isArray(data?.users) ? data.users : [];
      return users
        .filter((u: any) => u && typeof u.username === "string")
        .map((u: any) => ({ username: u.username.toLowerCase(), fullName: String(u.fullName || ""), isPrivate: Boolean(u.isPrivate) }));
    },
  };
}

// ── Elegir la cuenta de una búsqueda ────────────────────────────────────────────────────────────
//
// «ola poke» devuelve veinte cuentas: Palma de Mallorca, Paraguay, Chile, Calgary, Hamburgo… y
// `olapoke.uy`. Precisión antes que cobertura: una cuenta encontrada por nombre sólo vale si el
// nombre coincide ENTERO y algo de la propia cuenta dice Uruguay. Si no, la marca queda sin logo.

/** Lo que el usuario puede agregar al nombre pegado sin dejar de ser la marca («olapoke.uy»). */
const HANDLE_SUFFIX = /^(uy|uru|uruguay|mvd|montevideo|oficial|official|ok|store|shop|tienda)?$/;
const URUGUAY_IN_HANDLE = /(^|[._])(uy|uru|uruguay|mvd)([._]|$)|uruguay|montevideo|uy$/;
/** Lugares que sólo existen en Uruguay (o casi): «Colonia», «Florida» o «Rosario» no cuentan. */
const URUGUAY_IN_TEXT =
  /\b(uruguay|uruguaya|uruguayo|montevideo|punta del este|piriapolis|atlantida|jose ignacio|colonia del sacramento|paysandu|tacuarembo|canelones|ciudad de la costa|pocitos|punta carretas|maldonado uy)\b|\+ ?598|\.uy\b/;

/** La API caída, o cortada por fallas seguidas. No es una falla de la marca. */
export class InstagramUnavailable extends Error {}

/** La clave pasó su tope por hora: no es una falla, es «volvé en `waitMs`». */
export class InstagramRateLimited extends Error {
  constructor(readonly waitMs: number) {
    super(`igapi 429, esperar ${Math.round(waitMs / 1000)} s`);
  }
}

/**
 * El cliente con a lo sumo `concurrency` lecturas a la vez, y un corte: tras {@link BREAKER_FAILURES}
 * fallas seguidas espera diez minutos antes de la próxima, y tras {@link MAX_PAUSES} esperas tira
 * {@link InstagramUnavailable} sin llamar, para no quemar horas de tiempos agotados. Entre el
 * comienzo de una lectura y el de la siguiente pasan al menos `gapMs`.
 */
export function gatedInstagram(
  client: InstagramClient,
  concurrency = CONCURRENCY,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  gapMs = READ_GAP_MS
): InstagramClient & { calls(): number } {
  let running = 0;
  let calls = 0;
  let failuresInARow = 0;
  let pauses = 0;
  let resting: Promise<void> | null = null;
  let nextStart = 0;
  /** El turno de la próxima lectura: se reserva antes de esperar, así dos a la vez no salen juntas. */
  const paced = async (): Promise<void> => {
    if (!gapMs) return;
    const wait = nextStart - Date.now();
    nextStart = Math.max(nextStart, Date.now()) + gapMs;
    if (wait > 0) await sleep(wait);
  };
  const rest = (ms: number): void => {
    resting ??= sleep(ms).then(() => {
      failuresInARow = 0;
      resting = null;
    });
  };
  const waiting: Array<() => void> = [];
  const gate = async <T>(call: () => Promise<T>): Promise<T> => {
    if (running >= concurrency) await new Promise<void>((resolve) => waiting.push(resolve));
    else running++;
    try {
      if (failuresInARow >= BREAKER_FAILURES && !resting) {
        if (pauses >= MAX_PAUSES) throw new InstagramUnavailable("Instagram cortado por fallas seguidas");
        pauses++;
        rest(PAUSE_MS);
      }
      for (let attempt = 1; ; attempt++) {
        while (resting) await resting;
        await paced();
        calls++;
        try {
          const value = await call();
          failuresInARow = 0;
          return value;
        } catch (error) {
          if (!(error instanceof InstagramRateLimited) || attempt >= RATE_LIMIT_TRIES) throw error;
          rest(Math.min(error.waitMs, RATE_LIMIT_MAX_MS));
        }
      }
    } catch (error) {
      if (!(error instanceof InstagramUnavailable)) failuresInARow++;
      throw error;
    } finally {
      // El turno pasa directo al que espera; si no hay nadie, se libera.
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
  return {
    profile: (username) => gate(() => client.profile(username)),
    search: (query) => gate(() => client.search(query)),
    calls: () => calls,
  };
}

/** ¿El nombre de la cuenta es el de la marca? Entero, sin contar mayúsculas, tildes ni signos. */
export function hitMatchesBrand(hit: Pick<InstagramHit, "username" | "fullName">, brandName: string): boolean {
  const brand = compactText(brandName);
  if (brand.length < 4) return false;
  if (compactText(hit.fullName.replace(/\p{Extended_Pictographic}/gu, "")) === brand) return true;
  const user = hit.username.replace(/[._]/g, "");
  return user.startsWith(brand) && HANDLE_SUFFIX.test(user.slice(brand.length));
}

/** ¿La cuenta dice Uruguay? En el usuario, el nombre, la biografía, su enlace o su dirección. */
export function profileSaysUruguay(profile: Pick<InstagramProfile, "username" | "fullName" | "biography" | "externalUrl" | "countryCode">): boolean {
  if (profile.countryCode && profile.countryCode.toUpperCase() === "UY") return true;
  if (URUGUAY_IN_HANDLE.test(profile.username)) return true;
  const text = normalizeText(`${profile.fullName} ${profile.biography}`);
  if (URUGUAY_IN_TEXT.test(` ${text} `)) return true;
  if (/\+ ?598/.test(profile.biography)) return true;
  try {
    return profile.externalUrl ? new URL(profile.externalUrl).hostname.toLowerCase().endsWith(".uy") : false;
  } catch {
    return false;
  }
}

/** Cuántos perfiles de candidatos se leen por búsqueda, a lo sumo. */
export const SEARCH_PROFILES_MAX = 3;

/**
 * Los candidatos «parecidos»: el nombre de la cuenta nombra a la marca con algo más alrededor
 * («Kroser Ferretería», `benoit_audifonos.uy`). Nunca valen solos: los lee el juez (judge.ts).
 */
export function looseCandidates(hits: InstagramHit[], brandName: string, max = SEARCH_PROFILES_MAX): InstagramHit[] {
  const brand = compactText(brandName);
  if (brand.length < 3) return [];
  const tokens = brandTokens(brandName);
  const similar = (hit: InstagramHit): boolean => {
    const user = hit.username.replace(/[._]/g, "");
    if (brand.length >= 5 && user.includes(brand)) return true;
    if (mentionsBrand(hit.fullName, brandName)) return true;
    return tokens.length >= 2 && tokens.every((token) => user.includes(token));
  };
  const score = (hit: InstagramHit): number =>
    Number(URUGUAY_IN_HANDLE.test(hit.username) || URUGUAY_IN_TEXT.test(` ${normalizeText(hit.fullName)} `)) * 2 + Number(hitMatchesBrand(hit, brandName));
  return hits
    .filter((hit) => !hit.isPrivate && similar(hit))
    .sort((a, b) => score(b) - score(a))
    .slice(0, max);
}
