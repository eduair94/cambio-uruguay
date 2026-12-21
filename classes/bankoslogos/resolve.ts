// El logo de UNA marca: se prueba en orden y gana el primero que sirve.
//
//   1. El Instagram que una fuente ya le atribuyó (la foto de perfil en tamaño completo).
//   2. Su sitio oficial: el `logo` del JSON-LD, el apple-touch-icon o un ícono declarado grande.
//   3. El logo de Tengui, copiado una vez (enlazarlo gastaría la cuota del servicio de su autor).
//   4. Una cuenta de Instagram encontrada por NOMBRE, sólo si coincide entera y dice Uruguay.
//
// Lo elegido se copia al bucket propio (`logos/<marca>/<sha>.<ext>` en fotos.cambio-uruguay.com):
// las URLs de Instagram vencen en días y las demás pueden cambiar o desaparecer.
import crypto from "crypto";
import { labelMatchesBrand, hostLabels, hostOf } from "../bankosbrands/text";
import type { SiteRead } from "../bankosbrands/site";
import { PUBLIC_PHOTOS_BASE } from "../media/b2";
import { acceptLogo, isAnonymousInstagramPicture, LOGO_MAX_BYTES } from "./image";
import { pickUruguayan, searchCandidates, type InstagramClient, type InstagramProfile } from "./instagram";
import type { LogoInput, LogoSource } from "./types";

export interface ResolveDeps {
  /** null sin clave de la API: Instagram se saltea y se anota. */
  instagram: InstagramClient | null;
  /** Llamadas a Instagram que le quedan a la corrida (compartido entre marcas, se descuenta acá). */
  instagramBudget: { left: number };
  /** ¿Se puede buscar por nombre en esta corrida? (la búsqueda cuesta hasta 1 + 3 llamadas). */
  allowSearch: boolean;
  fetchBytes(url: string): Promise<Buffer | null>;
  readSite(website: string, brandName: string, domainMatches: boolean): Promise<Pick<SiteRead, "website" | "logos"> | null>;
  put(name: string, bytes: Buffer, type: string): Promise<void>;
}

export interface ResolveResult {
  status: "ok" | "none" | "error";
  url: string | null;
  source: LogoSource | null;
  sourceUrl: string | null;
  instagramSkipped: boolean;
  /** Se gastó una búsqueda por nombre. */
  searched: boolean;
  /** Para el log: qué se probó y por qué no sirvió. */
  notes: string[];
}

/** Un id de marca como carpeta del bucket: letras, números y guiones. */
export function bucketFolder(brandId: string): string {
  return brandId.toLowerCase().replace(/[^a-z0-9-]+/g, "_").slice(0, 80) || "_";
}

export function logoObjectName(brandId: string, bytes: Buffer, ext: string): string {
  return `logos/${bucketFolder(brandId)}/${crypto.createHash("sha1").update(bytes).digest("hex").slice(0, 16)}.${ext}`;
}

/** ¿El dominio del sitio nombra a la marca? Con eso la portada no tiene que repetir el nombre. */
export function domainMatchesBrand(website: string, brandName: string): boolean {
  return hostLabels(hostOf(website)).some((label) => labelMatchesBrand(label, brandName));
}

class InstagramUnavailable extends Error {}

export async function resolveLogo(input: LogoInput, deps: ResolveDeps): Promise<ResolveResult> {
  const notes: string[] = [];
  let instagramSkipped = false;
  let failed = false;
  let searched = false;

  const instagramCall = async <T>(call: (client: InstagramClient) => Promise<T>): Promise<T> => {
    if (!deps.instagram || deps.instagramBudget.left <= 0) throw new InstagramUnavailable();
    deps.instagramBudget.left--;
    return call(deps.instagram);
  };

  /** Baja, valida y copia. El nombre del objeto sale del contenido: la misma imagen no se duplica. */
  const keep = async (url: string, source: LogoSource, sourceUrl: string): Promise<ResolveResult | null> => {
    let bytes: Buffer | null;
    try {
      bytes = await deps.fetchBytes(url);
    } catch {
      bytes = null;
    }
    if (!bytes) {
      notes.push(`${source}: no se pudo bajar`);
      return null;
    }
    const verdict = acceptLogo(bytes);
    // `in` and not `!verdict.ok`: the backend compiles without strictNullChecks, and there a
    // boolean discriminant does not narrow the union (the deploy's tsc failed on 2026-12-21).
    if ("reason" in verdict) {
      notes.push(`${source}: ${verdict.reason}`);
      return null;
    }
    const name = logoObjectName(input.brandId, bytes, verdict.ext);
    await deps.put(name, bytes, verdict.type);
    return { status: "ok", url: `${PUBLIC_PHOTOS_BASE}${name}`, source, sourceUrl, instagramSkipped, searched, notes };
  };

  const fromProfile = async (profile: InstagramProfile | null): Promise<ResolveResult | null> => {
    if (!profile) return null;
    if (profile.isPrivate) {
      notes.push(`instagram @${profile.username}: privada`);
      return null;
    }
    if (!profile.picture || isAnonymousInstagramPicture(profile.picture)) {
      notes.push(`instagram @${profile.username}: sin foto`);
      return null;
    }
    return keep(profile.picture, "instagram", `https://www.instagram.com/${profile.username}/`);
  };

  // 1. Instagram ya atribuido.
  for (const handle of input.instagram.slice(0, 2)) {
    try {
      const done = await fromProfile(await instagramCall((ig) => ig.profile(handle)));
      if (done) return done;
    } catch (error) {
      // Sin clave, sin cupo o con la API caída, el Instagram queda pendiente: la marca vuelve a
      // probarse cuando se pueda, aunque hoy salga con el logo de su sitio.
      instagramSkipped = true;
      if (!(error instanceof InstagramUnavailable)) {
        failed = true;
        notes.push(`instagram @${handle}: ${(error as Error).message}`);
      }
      break;
    }
  }

  // 2. Sitio oficial.
  for (const website of input.websites.slice(0, 2)) {
    let site: Pick<SiteRead, "website" | "logos"> | null = null;
    try {
      site = await deps.readSite(website, input.name, domainMatchesBrand(website, input.name));
    } catch {
      site = null;
    }
    if (!site) {
      notes.push(`sitio ${hostOf(website)}: no se pudo leer o no es de la marca`);
      continue;
    }
    for (const logo of site.logos.slice(0, 3)) {
      const done = await keep(logo, "website", site.website);
      if (done) return done;
    }
  }

  // 3. Tengui.
  if (input.tenguiLogo) {
    const done = await keep(input.tenguiLogo, "tengui", input.tenguiLogo);
    if (done) return done;
  }

  // 4. Instagram por nombre: la última, la más cara y la de más riesgo.
  if (deps.allowSearch && !instagramSkipped) {
    try {
      const hits = await instagramCall((ig) => ig.search(input.name));
      searched = true;
      const profiles: InstagramProfile[] = [];
      for (const hit of searchCandidates(hits, input.name)) {
        if (input.instagram.includes(hit.username)) continue; // ya se probó arriba
        const profile = await instagramCall((ig) => ig.profile(hit.username));
        if (profile) profiles.push(profile);
      }
      const chosen = pickUruguayan(profiles);
      if (!chosen && profiles.length) notes.push(`búsqueda: ${profiles.length} con el nombre, ninguna dice Uruguay`);
      const done = await fromProfile(chosen);
      if (done) return done;
    } catch (error) {
      if (error instanceof InstagramUnavailable) instagramSkipped = true;
      else {
        failed = true;
        notes.push(`búsqueda: ${(error as Error).message}`);
      }
    }
  }

  return { status: failed ? "error" : "none", url: null, source: null, sourceUrl: null, instagramSkipped, searched, notes };
}

/** Bajar una imagen: sólo https, con tope de tamaño y de tiempo. */
export async function fetchImageBytes(url: string, fetcher: typeof fetch = fetch): Promise<Buffer | null> {
  if (!/^https:\/\//i.test(url)) return null;
  const response = await fetcher(url, {
    headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) return null;
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > LOGO_MAX_BYTES) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.length > LOGO_MAX_BYTES ? null : bytes;
}
