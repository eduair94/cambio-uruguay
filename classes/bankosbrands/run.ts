// Una marca de punta a punta (pregunta → veredicto → sitio propio) y la corrida con presupuesto.
import { askGrounded, GEMINI_MODEL, type GroundedReply } from "../gemini";
import { BRAND_TEXT_VERSION, brandPrompt, instagramHandle, judgeReply } from "./accept";
import { readOfficialSite, type Fetcher } from "./site";
import { labelMatchesBrand } from "./text";
import type { BankosBrandInfo, BrandCandidate } from "./types";

export type AskFn = (prompt: string) => Promise<GroundedReply | null>;

export interface BrandOutcome {
  /** null = el modelo no contestó (cuota, red, timeout): no se guarda nada y cuenta para el corte. */
  info: BankosBrandInfo | null;
  reason: string;
}

export async function describeBrand(
  brand: BrandCandidate,
  opts: { ask?: AskFn; fetcher?: Fetcher; now?: Date; readSite?: boolean } = {}
): Promise<BrandOutcome> {
  const ask = opts.ask ?? askGrounded;
  const reply = await ask(brandPrompt(brand));
  if (!reply) return { info: null, reason: "no reply" };

  const verdict = judgeReply(brand, reply);
  const base: BankosBrandInfo = {
    brandId: brand.brandId,
    name: brand.name,
    status: verdict.status,
    summary: verdict.summary,
    description: verdict.description,
    tags: verdict.tags,
    website: null,
    instagram: verdict.instagram,
    images: [],
    address: null,
    siteDescription: null,
    sources: verdict.sources,
    confidence: verdict.confidence,
    model: GEMINI_MODEL,
    textVersion: BRAND_TEXT_VERSION,
    checkedAt: opts.now ?? new Date(),
  };
  if (verdict.status !== "ok") return { info: base, reason: verdict.reason };

  // El Instagram que declara el propio catálogo de Bankos vale si nombra a la marca.
  if (!base.instagram) {
    const handle = instagramHandle(brand.bankosInstagram) ?? (brand.bankosInstagram?.replace(/^@/, "").toLowerCase() || null);
    if (handle && /^[a-z0-9._]{2,30}$/.test(handle) && labelMatchesBrand(handle, brand.name)) {
      base.instagram = `https://www.instagram.com/${handle}/`;
    }
  }

  if (verdict.website && opts.readSite !== false) {
    const site = await readOfficialSite(verdict.website, brand.name, verdict.websiteDomainMatches, opts.fetcher).catch(() => null);
    if (site) {
      base.website = site.website;
      base.images = site.images;
      base.address = site.address;
      base.siteDescription = site.description;
      if (!base.instagram && site.instagram) base.instagram = site.instagram;
    } else if (verdict.websiteDomainMatches) {
      // El sitio no se pudo leer (robots, caído), pero el dominio nombra a la marca y salió de las
      // fuentes: el enlace vale; las fotos no, porque no se vieron.
      base.website = verdict.website;
    }
  } else if (verdict.website && verdict.websiteDomainMatches) {
    base.website = verdict.website;
  }

  return { info: base, reason: verdict.reason };
}

export interface RunResult {
  asked: number;
  ok: number;
  notFound: number;
  errors: number;
  noReply: number;
  stoppedEarly: boolean;
}

/**
 * Recorre `brands` con `concurrency` trabajadores. Cada resultado se entrega a `save` apenas está
 * (un corte a mitad de corrida no pierde lo hecho). Tres respuestas vacías SEGUIDAS cortan la
 * corrida: es cuota agotada o Gemini caído, y seguir sólo gasta reintentos.
 */
export async function runBrands(
  brands: BrandCandidate[],
  opts: {
    concurrency?: number;
    maxConsecutiveFailures?: number;
    describe?: (brand: BrandCandidate) => Promise<BrandOutcome>;
    save: (info: BankosBrandInfo, brand: BrandCandidate) => Promise<void>;
    log?: (line: string) => void;
  }
): Promise<RunResult> {
  const describe = opts.describe ?? ((brand: BrandCandidate) => describeBrand(brand));
  const maxFailures = opts.maxConsecutiveFailures ?? 3;
  const result: RunResult = { asked: 0, ok: 0, notFound: 0, errors: 0, noReply: 0, stoppedEarly: false };
  let next = 0;
  let consecutive = 0;

  const worker = async (): Promise<void> => {
    while (!result.stoppedEarly && next < brands.length) {
      const brand = brands[next++]!;
      result.asked++;
      let outcome: BrandOutcome;
      try {
        outcome = await describe(brand);
      } catch (error: any) {
        outcome = { info: null, reason: `threw: ${error?.message || error}` };
      }
      if (!outcome.info) {
        result.noReply++;
        consecutive++;
        opts.log?.(`[bankos-brands] ${brand.name}: sin respuesta (${outcome.reason})`);
        if (consecutive >= maxFailures) {
          result.stoppedEarly = true;
          opts.log?.(`[bankos-brands] ${consecutive} respuestas vacías seguidas: cuota o Gemini caído, se corta la corrida`);
        }
        continue;
      }
      consecutive = 0;
      if (outcome.info.status === "ok") result.ok++;
      else if (outcome.info.status === "not_found") result.notFound++;
      else result.errors++;
      await opts.save(outcome.info, brand);
    }
  };

  const workers = Math.max(1, Math.min(3, opts.concurrency ?? 2));
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return result;
}
