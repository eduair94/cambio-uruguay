// El logo de UNA marca, en dos tiempos. `resolveKnown` prueba lo barato, en orden, y gana el primero
// que sirve:
//
//   1. El Instagram que una fuente ya le atribuyó (la foto de perfil en tamaño completo).
//   2. Su sitio oficial: el `logo` del JSON-LD, un ícono grande, el logo del encabezado, o el
//      Instagram que enlaza.
//   3. El logo de Tengui, copiado una vez (enlazarlo gastaría la cuota del servicio de su autor).
//   4. El sitio que se adivina por el nombre (`kroser.com.uy`), si el juez dice que es el comercio.
//
// `resolveBySearch` es lo caro y va después de TODAS las marcas: buscar la cuenta de Instagram por
// nombre (hasta 2 búsquedas y 6 perfiles) y aceptarla sólo si dice Uruguay y el juez la reconoce.
//
// Lo elegido se copia al bucket propio (`logos/<marca>/<sha>.<ext>` en fotos.cambio-uruguay.com):
// las URLs de Instagram vencen en días y las demás pueden cambiar o desaparecer.
import { brandTokens, compactText, hostLabels, hostOf, labelMatchesBrand } from "../bankosbrands/text";
import type { SiteRead } from "../bankosbrands/site";
import { PUBLIC_PHOTOS_BASE } from "../media/b2";
import { acceptLogo, imageSha, isAnonymousInstagramPicture, isPlatformImage, LOGO_MAX_BYTES } from "./image";
import {
  handleOf,
  InstagramUnavailable,
  looseCandidates,
  profileSaysUruguay,
  type InstagramClient,
  type InstagramProfile,
} from "./instagram";
import type { Judge } from "./judge";
import { squareLogo } from "./raster";
import type { LogoInput, LogoSource } from "./types";

type SiteFacts = Pick<SiteRead, "website" | "logos"> & Partial<Pick<SiteRead, "title" | "description" | "address" | "instagram">>;

export interface ResolveDeps {
  /** null sin clave de la API: Instagram se saltea y se anota. */
  instagram: InstagramClient | null;
  /** Reconoce al comercio entre homónimos; sin él, lo que nadie le atribuyó no se acepta. */
  judge: Judge | null;
  fetchBytes(url: string): Promise<Buffer | null>;
  readSite(website: string, brandName: string, domainMatches: boolean): Promise<SiteFacts | null>;
  put(name: string, bytes: Buffer, type: string): Promise<void>;
}

export interface ResolveResult {
  status: "ok" | "none" | "error";
  url: string | null;
  source: LogoSource | null;
  sourceUrl: string | null;
  instagramSkipped: boolean;
  /** Para el log: qué se probó y por qué no sirvió. */
  notes: string[];
}

/** Un id de marca como carpeta del bucket: letras, números y guiones. */
export function bucketFolder(brandId: string): string {
  return brandId.toLowerCase().replace(/[^a-z0-9-]+/g, "_").slice(0, 80) || "_";
}

export function logoObjectName(brandId: string, bytes: Buffer, ext: string): string {
  return `logos/${bucketFolder(brandId)}/${imageSha(bytes)}.${ext}`;
}

/** ¿El dominio del sitio nombra a la marca? Con eso la portada no tiene que repetir el nombre. */
export function domainMatchesBrand(website: string, brandName: string): boolean {
  return hostLabels(hostOf(website)).some((label) => labelMatchesBrand(label, brandName));
}

/**
 * Los sitios que se adivinan por el nombre. Un nombre hecho sólo de palabras genéricas («Market»,
 * «La Casa») no se prueba: el dominio existe y es de otro.
 */
export function guessedSites(brandName: string): string[] {
  const host = compactText(brandName);
  if (host.length < 4 || host.length > 40 || !brandTokens(brandName).length) return [];
  return [`https://www.${host}.com.uy/`, `https://${host}.uy/`];
}

/** Una marca a medio resolver: lo que ya se probó y las fallas que se fueron juntando. */
class Attempt {
  readonly notes: string[] = [];
  instagramSkipped = false;
  failed = false;
  private readonly tried = new Set<string>();

  constructor(
    private readonly input: LogoInput,
    private readonly deps: ResolveDeps
  ) {}

  /** Baja, valida, encuadra y copia. El nombre sale del contenido: la misma imagen no se duplica. */
  async keep(url: string, source: LogoSource, sourceUrl: string): Promise<ResolveResult | null> {
    let bytes: Buffer | null;
    try {
      bytes = await this.deps.fetchBytes(url);
    } catch {
      bytes = null;
    }
    if (!bytes) return this.note(`${source}: no se pudo bajar`);
    if (isPlatformImage(url, bytes)) return this.note(`${source}: ícono de la plataforma`);
    let drawable = bytes;
    try {
      drawable = (await squareLogo(bytes)) ?? bytes;
    } catch (error) {
      return this.note(`${source}: no se pudo dibujar (${(error as Error).message})`);
    }
    const verdict = acceptLogo(drawable);
    // `in` and not `!verdict.ok`: the backend compiles without strictNullChecks, and there a
    // boolean discriminant does not narrow the union (the deploy's tsc failed on 2026-12-21).
    if ("reason" in verdict) return this.note(`${source}: ${verdict.reason}`);
    const name = logoObjectName(this.input.brandId, drawable, verdict.ext);
    await this.deps.put(name, drawable, verdict.type);
    return { status: "ok", url: `${PUBLIC_PHOTOS_BASE}${name}`, source, sourceUrl, instagramSkipped: this.instagramSkipped, notes: this.notes };
  }

  async fromProfile(profile: InstagramProfile | null): Promise<ResolveResult | null> {
    if (!profile) return null;
    if (profile.isPrivate) return this.note(`instagram @${profile.username}: privada`);
    if (!profile.picture || isAnonymousInstagramPicture(profile.picture)) return this.note(`instagram @${profile.username}: sin foto`);
    return this.keep(profile.picture, "instagram", `https://www.instagram.com/${profile.username}/`);
  }

  /** Un perfil, una sola vez por marca. */
  async readProfile(handle: string): Promise<InstagramProfile | null> {
    if (this.tried.has(handle)) return null;
    if (!this.deps.instagram) throw new InstagramUnavailable();
    this.tried.add(handle);
    return this.deps.instagram.profile(handle);
  }

  /**
   * Un perfil que una fuente atribuye a la marca. Sin clave o con la API caída queda pendiente: la
   * marca se vuelve a probar cuando se pueda, aunque hoy salga con el logo de su sitio.
   */
  async fromHandle(handle: string): Promise<ResolveResult | null> {
    try {
      return await this.fromProfile(await this.readProfile(handle));
    } catch (error) {
      this.instagramFailed(error, `@${handle}`);
      return null;
    }
  }

  instagramFailed(error: unknown, what: string): void {
    this.instagramSkipped = true;
    if (error instanceof InstagramUnavailable) return;
    this.failed = true;
    this.note(`instagram ${what}: ${(error as Error).message}`);
  }

  /** Los logos que declara el sitio y, si ninguno sirve, el Instagram que enlaza. */
  async fromSite(site: SiteFacts): Promise<ResolveResult | null> {
    for (const logo of site.logos) {
      const done = await this.keep(logo, "website", site.website);
      if (done) return done;
    }
    const handle = handleOf(site.instagram);
    return handle ? this.fromHandle(handle) : null;
  }

  async readSite(website: string, domainMatches: boolean): Promise<SiteFacts | null> {
    try {
      return await this.deps.readSite(website, this.input.name, domainMatches);
    } catch {
      return null;
    }
  }

  note(line: string): null {
    this.notes.push(line);
    return null;
  }

  nothing(): ResolveResult {
    return {
      status: this.failed ? "error" : "none",
      url: null,
      source: null,
      sourceUrl: null,
      instagramSkipped: this.instagramSkipped,
      notes: this.notes,
    };
  }
}

/** Lo que ya se sabe de la marca, y el sitio que se adivina por su nombre. */
export async function resolveKnown(input: LogoInput, deps: ResolveDeps): Promise<ResolveResult> {
  const attempt = new Attempt(input, deps);

  for (const handle of input.instagram.slice(0, 2)) {
    const done = await attempt.fromHandle(handle);
    if (done) return done;
    if (attempt.instagramSkipped) break;
  }

  for (const website of input.websites.slice(0, 2)) {
    const site = await attempt.readSite(website, domainMatchesBrand(website, input.name));
    if (!site) {
      attempt.note(`sitio ${hostOf(website)}: no se pudo leer o no es de la marca`);
      continue;
    }
    const done = await attempt.fromSite(site);
    if (done) return done;
  }

  if (input.tenguiLogo) {
    const done = await attempt.keep(input.tenguiLogo, "tengui", input.tenguiLogo);
    if (done) return done;
  }

  if (deps.judge && !input.websites.length) {
    for (const website of guessedSites(input.name)) {
      // El dominio salió del nombre: que coincidan no prueba nada, la portada tiene que nombrarla.
      const site = await attempt.readSite(website, false);
      if (!site) continue;
      try {
        const text = [site.description, site.address].filter(Boolean).join(" · ");
        if ((await deps.judge(input, [{ id: hostOf(website), name: site.title || "", text }])) === null) {
          attempt.note(`sitio ${hostOf(website)}: es de otro`);
          continue;
        }
      } catch (error) {
        attempt.failed = true;
        attempt.note(`sitio ${hostOf(website)}: ${(error as Error).message}`);
        continue;
      }
      const done = await attempt.fromSite(site);
      if (done) return done;
      break;
    }
  }
  return attempt.nothing();
}

/** ¿Tiene sentido buscarla por nombre? Dos letras no identifican a nadie. */
export function searchable(input: LogoInput): boolean {
  return compactText(input.name).length >= 3;
}

/** Buscar la cuenta de Instagram por el nombre. `known` es lo que dejó {@link resolveKnown}. */
export async function resolveBySearch(input: LogoInput, deps: ResolveDeps, known: ResolveResult): Promise<ResolveResult> {
  const attempt = new Attempt(input, deps);
  attempt.notes.push(...known.notes);
  attempt.failed = known.status === "error";
  attempt.instagramSkipped = known.instagramSkipped;
  if (!deps.instagram || !deps.judge) {
    attempt.instagramSkipped = true;
    return attempt.nothing();
  }
  const seen = new Set(input.instagram);
  try {
    for (const query of [input.name, `${input.name} uruguay`]) {
      const hits = (await deps.instagram.search(query)).filter((hit) => !seen.has(hit.username));
      // De a una y se corta en la primera que es: cada perfil cuesta ~2,6 s de una cola compartida.
      for (const hit of looseCandidates(hits, input.name)) {
        seen.add(hit.username);
        const profile = await attempt.readProfile(hit.username);
        if (!profile || profile.isPrivate || !profileSaysUruguay(profile)) continue;
        const text = [profile.biography, profile.externalUrl].filter(Boolean).join(" · ");
        if ((await deps.judge(input, [{ id: `@${profile.username}`, name: profile.fullName, text }])) === null) {
          attempt.note(`@${profile.username}: uruguaya, pero no es el comercio`);
          continue;
        }
        const done = await attempt.fromProfile(profile);
        if (done) return done;
      }
    }
  } catch (error) {
    attempt.instagramFailed(error, "búsqueda");
  }
  return attempt.nothing();
}

/** Bajar una imagen: sólo https, con tope de tamaño y de tiempo. */
export async function fetchImageBytes(url: string, fetcher: typeof fetch = fetch): Promise<Buffer | null> {
  if (!/^https:\/\//i.test(url)) return null;
  const response = await fetcher(url, {
    headers: { Accept: "image/png,image/jpeg,image/svg+xml,image/webp;q=0.8,*/*;q=0.5" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) return null;
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > LOGO_MAX_BYTES) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.length > LOGO_MAX_BYTES ? null : bytes;
}
