// Tipos del job `currency-bankos-brands`: qué es cada comercio de /descuentos-con-tarjeta-uruguay.
// El documento que se guarda en la APP DB (`bankosbrandinfos`) es BankosBrandInfo; espejo en
// app/server/models/BankosBrandInfo.ts.

export type BrandInfoStatus = "ok" | "not_found" | "error";

export interface BrandImage {
  /** URL absoluta https de la imagen, en el sitio PROPIO del comercio. Se enlaza, nunca se re-aloja. */
  url: string;
  /** La página de donde se leyó (para el "Foto: <sourceName>"). */
  sourceUrl: string;
  sourceName: string;
}

export interface BrandSource {
  title: string;
  url: string;
}

export interface BankosBrandInfo {
  brandId: string;
  name: string;
  status: BrandInfoStatus;
  /** Una línea, ≤ 140 caracteres. Null salvo con status "ok". */
  summary: string | null;
  /** 2–4 oraciones, ≤ 600 caracteres. */
  description: string | null;
  tags: string[];
  /** Sitio oficial: sólo si salió de las fuentes de la búsqueda Y su dominio o título nombra la marca. */
  website: string | null;
  instagram: string | null;
  images: BrandImage[];
  /** Sólo del JSON-LD del sitio propio. Nunca un teléfono. */
  address: string | null;
  /** og:description / JSON-LD description del sitio propio (≤ 300), sin teléfonos. */
  siteDescription: string | null;
  sources: BrandSource[];
  confidence: "high" | "medium" | "low" | null;
  model: string;
  /** Versión de las reglas del texto con que se escribió (BRAND_TEXT_VERSION). Sin campo = 1. */
  textVersion?: number;
  checkedAt: Date;
}

/** Lo que el job sabe de una marca antes de preguntar. */
export interface BrandCandidate {
  brandId: string;
  name: string;
  categories: string[];
  keywords: string[];
  locations: number;
  /** Departamentos aproximados de sus locales (el más cercano a cada punto), de más a menos locales. */
  departments: string[];
  /** Instagram que declara el propio catálogo de origen (Bankos: 3 marcas de 2.523; o Tengui). */
  bankosInstagram: string | null;
}

/** Lo que pide el prompt, tal cual lo devuelve el modelo (sin validar). */
export interface ModelAnswer {
  found: boolean;
  summary: string | null;
  description: string | null;
  tags: string[];
  website: string | null;
  instagram: string | null;
  confidence: "high" | "medium" | "low";
}
