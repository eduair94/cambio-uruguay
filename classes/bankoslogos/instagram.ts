// La API de Instagram propia (igapi.checkleaked.com, una pila de cuentas que rota): la foto de
// perfil de un usuario y la búsqueda por nombre. La clave viaja sólo en `Authorization` y sale de
// `igapi_key` en la raíz (la escribe el deploy desde un secreto de CI) o de `IGAPI_KEY`; sin clave
// el job no usa Instagram y lo anota, para volver cuando la haya.
import fs from "fs";
import path from "path";
import { compactText, normalizeText } from "../bankosbrands/text";

export const IGAPI_BASE = "https://igapi.checkleaked.com";
const TIMEOUT_MS = 25_000;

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

/** Los candidatos de una búsqueda que vale la pena leer: nombre entero, públicos, los «uy» primero. */
export function searchCandidates(hits: InstagramHit[], brandName: string): InstagramHit[] {
  return hits
    .filter((hit) => !hit.isPrivate && hitMatchesBrand(hit, brandName))
    .sort((a, b) => Number(URUGUAY_IN_HANDLE.test(b.username)) - Number(URUGUAY_IN_HANDLE.test(a.username)))
    .slice(0, SEARCH_PROFILES_MAX);
}

/** De los perfiles leídos, el uruguayo; con más de uno, el de más seguidores. Null si ninguno. */
export function pickUruguayan(profiles: InstagramProfile[]): InstagramProfile | null {
  const local = profiles.filter((profile) => !profile.isPrivate && profileSaysUruguay(profile));
  if (!local.length) return null;
  return local.sort((a, b) => b.followerCount - a.followerCount)[0]!;
}
