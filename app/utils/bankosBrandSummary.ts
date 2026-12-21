// Qué es cada comercio de /descuentos-con-tarjeta-uruguay, del lado de la página: tipos y la mezcla
// pura (sin base ni red, para testearla). Los datos los escribe el job del backend
// `currency-bankos-brands` en `bankosbrandinfos`; server/utils/bankosBrandInfo.ts los lee y cachea.

/** Lo que viaja por marca en las listas: una línea y hasta cuatro etiquetas. */
export interface BrandSummary {
  summary: string
  tags: string[]
}

export interface BrandSummaryFields {
  /** Una línea (≤ 140) que dice qué es el comercio; null si todavía no se sabe o no se encontró. */
  summary: string | null
  tags: string[]
}

/** La ficha completa de una marca, para su página y /api/bankos/brand-info/<brandId>. */
export interface BrandInfoPublic {
  brandId: string
  name: string
  summary: string
  /** 2–4 oraciones (≤ 600), o null. */
  description: string | null
  tags: string[]
  /** Sitio oficial (raíz, https). */
  website: string | null
  instagram: string | null
  /** Fotos del sitio PROPIO del comercio: se enlazan (hotlink) y se atribuyen "Foto: <sourceName>". */
  images: Array<{ url: string; sourceUrl: string; sourceName: string }>
  /** Del JSON-LD del sitio propio; nunca un teléfono. */
  address: string | null
  /** Cómo se describe el comercio en su propio sitio (≤ 300). */
  siteDescription: string | null
  /** Las páginas donde se encontró (≤ 3). */
  sources: Array<{ title: string; url: string }>
  checkedAt: string | null
}

export type BrandSummaryMap = ReadonlyMap<string, BrandSummary>

/** Le pega `summary` y `tags` a cada fila de marca; una marca sin ficha lleva `summary: null`. */
export function attachBrandSummaries<T extends { brandId: string }>(
  rows: readonly T[],
  map: BrandSummaryMap
): Array<T & BrandSummaryFields> {
  return rows.map(row => {
    const info = map.get(row.brandId)
    return { ...row, summary: info?.summary ?? null, tags: info ? [...info.tags] : [] }
  })
}

/** El mapa compacto de /api/bankos/brand-info: `{ [brandId]: { summary, tags } }`. */
export function brandSummaryRecord(map: BrandSummaryMap): Record<string, BrandSummary> {
  const out: Record<string, BrandSummary> = {}
  for (const [brandId, info] of map) out[brandId] = { summary: info.summary, tags: [...info.tags] }
  return out
}

const isHttps = (value: unknown): value is string =>
  typeof value === 'string' && /^https:\/\/\S+$/i.test(value)

/**
 * La ficha pública de un documento crudo de `bankosbrandinfos`, campo por campo: nada que no esté
 * listado acá sale a la API (ni `status`, ni `model`, ni `confidence`). Null si no es una ficha "ok".
 */
export function toBrandInfoPublic(doc: any): BrandInfoPublic | null {
  if (!doc || doc.status !== 'ok' || typeof doc.summary !== 'string' || !doc.summary.trim())
    return null
  // Las fichas guardadas antes del arreglo de `cleanProse` (classes/bankosbrands/text.ts) traen
  // «postres..» donde la búsqueda dejaba una cita entre dos puntos; los suspensivos no se tocan.
  const str = (value: unknown): string | null =>
    typeof value === 'string' && value.trim()
      ? value.trim().replace(/(^|[^.])\.\.(?!\.)/g, '$1.')
      : null
  return {
    brandId: String(doc.brandId),
    name: String(doc.name ?? ''),
    summary: str(doc.summary)!,
    description: str(doc.description),
    tags: Array.isArray(doc.tags)
      ? doc.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 4)
      : [],
    website: isHttps(doc.website) ? doc.website : null,
    instagram: isHttps(doc.instagram) ? doc.instagram : null,
    images: Array.isArray(doc.images)
      ? doc.images
          .filter((img: any) => isHttps(img?.url) && isHttps(img?.sourceUrl))
          .slice(0, 4)
          .map((img: any) => ({
            url: img.url,
            sourceUrl: img.sourceUrl,
            sourceName: String(img.sourceName || ''),
          }))
      : [],
    address: str(doc.address),
    siteDescription: str(doc.siteDescription),
    sources: Array.isArray(doc.sources)
      ? doc.sources
          .filter((s: any) => typeof s?.url === 'string' && /^https?:\/\//.test(s.url))
          .slice(0, 3)
          .map((s: any) => ({ title: String(s.title || ''), url: s.url }))
      : [],
    checkedAt: doc.checkedAt ? new Date(doc.checkedAt).toISOString() : null,
  }
}
