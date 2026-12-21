// Qué se sabe de cada marca para buscarle el logo, juntado de las tres fuentes que ya tiene el
// sitio, bajo el MISMO id que usa el catálogo de la página (`mergeDiscountSources` en el app: el de
// Bankos, o el de Tengui cuando Bankos no la tiene).
//
// - Bankos: nombre, locales y, a veces, el Instagram que declara.
// - `bankosbrandinfos` (job `currency-bankos-brands`): Instagram y sitio citados por una búsqueda
//   y verificados contra la marca.
// - Tengui: Instagram, sitio y su propio logo.
import { handleOf } from "./instagram";
import type { LogoInput } from "./types";

export interface BankosBrandRow {
  name?: string;
  instagram?: string | null;
  categories?: string[];
}

export interface BrandInfoRow {
  brandId?: string;
  instagram?: string | null;
  website?: string | null;
  summary?: string | null;
}

export interface KinguiBrandRow {
  id?: string;
  bankosBrandId?: string | null;
  name?: string;
  logoUrl?: string | null;
  website?: string | null;
  instagram?: string | null;
  category?: string | null;
  subcategory?: string | null;
  points?: unknown[];
}

const PLACES_MAX = 2;

/** Hasta dos direcciones escritas de los puntos de Tengui. */
function addressesOf(points: unknown): string[] {
  if (!Array.isArray(points)) return [];
  return points
    .map((point) => (point as { address?: unknown } | null)?.address)
    .filter((address): address is string => typeof address === "string" && address.trim().length > 0)
    .slice(0, PLACES_MAX);
}

const httpsUrl = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

/** Un sitio que es en realidad una red social o un agregador no es «el sitio oficial». */
const NOT_A_SITE = /(^|\.)(instagram|facebook|fb|tiktok|twitter|x|linktr|linkin|wa|whatsapp|google|goo|maps|youtube|mercadolibre|pedidosya|rappi)\.[a-z.]+$/i;

function siteOf(value: unknown): string | null {
  const url = httpsUrl(value);
  if (!url) return null;
  return NOT_A_SITE.test(new URL(url).hostname) ? null : url;
}

const pushUnique = (list: string[], value: string | null): void => {
  if (value && !list.includes(value)) list.push(value);
};

/** Una entrada por marca, las de más locales primero. */
export function buildLogoInputs(sources: {
  bankosBrands: Record<string, BankosBrandRow>;
  brandLocations: Record<string, unknown[]>;
  brandInfos: BrandInfoRow[];
  kinguiBrands: KinguiBrandRow[];
}): LogoInput[] {
  const byId = new Map<string, LogoInput>();
  const entry = (brandId: string, name: string): LogoInput => {
    let input = byId.get(brandId);
    if (!input) {
      input = { brandId, name, instagram: [], websites: [], tenguiLogo: null, locations: 0, category: "", about: "", places: [] };
      byId.set(brandId, input);
    }
    return input;
  };

  for (const [brandId, brand] of Object.entries(sources.bankosBrands || {})) {
    if (!brandId || !brand?.name) continue;
    const input = entry(brandId, brand.name);
    input.locations = Math.max(input.locations, (sources.brandLocations?.[brandId] || []).length);
    pushUnique(input.instagram, handleOf(brand.instagram));
    input.category = (brand.categories || []).join(", ");
  }
  const infoById = new Map((sources.brandInfos || []).filter((row) => row?.brandId).map((row) => [row.brandId!, row]));
  for (const brand of sources.kinguiBrands || []) {
    const brandId = brand?.bankosBrandId || brand?.id;
    if (!brandId || !brand.name) continue;
    const input = entry(brandId, brand.name);
    input.locations = Math.max(input.locations, Array.isArray(brand.points) ? brand.points.length : 0);
    pushUnique(input.instagram, handleOf(brand.instagram));
    pushUnique(input.websites, siteOf(brand.website));
    if (!input.tenguiLogo) input.tenguiLogo = httpsUrl(brand.logoUrl);
    if (!input.category) input.category = [brand.category, brand.subcategory].filter(Boolean).join(", ");
    if (!input.places.length) input.places = addressesOf(brand.points);
  }
  for (const input of byId.values()) {
    const info = infoById.get(input.brandId);
    if (!info) continue;
    // Lo verificado por el job de fichas va primero: está citado y nombra a la marca.
    const handle = handleOf(info.instagram);
    if (handle) input.instagram = [handle, ...input.instagram.filter((h) => h !== handle)];
    const site = siteOf(info.website);
    if (site) input.websites = [site, ...input.websites.filter((w) => w !== site)];
    input.about = info.summary || "";
  }
  return [...byId.values()].sort((a, b) => b.locations - a.locations || a.brandId.localeCompare(b.brandId));
}

/** La huella de lo que se puede probar: si cambia, la marca se vuelve a buscar aunque no le toque. */
export function inputsKey(input: LogoInput): string {
  return JSON.stringify([input.name, input.instagram, input.websites, input.tenguiLogo ? 1 : 0]);
}
