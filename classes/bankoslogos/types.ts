// El logo de cada comercio de /descuentos-con-tarjeta-uruguay (job `currency-bankos-logos`).
// Ver docs/app/DESCUENTOS_LOGOS.md.

export type LogoSource = "instagram" | "website" | "tengui";

/** Lo que se sabe de una marca para buscarle el logo, armado por {@link buildLogoInputs}. */
export interface LogoInput {
  /** El id de la marca en el catálogo del sitio: el de Bankos, o el de Tengui si Bankos no la tiene. */
  brandId: string;
  name: string;
  /** Usuarios de Instagram que una fuente ya atribuyó a la marca (sin «@», en minúsculas). */
  instagram: string[];
  /** Sitios oficiales que una fuente ya atribuyó a la marca. */
  websites: string[];
  /** El logo que publica Tengui (en un servicio de su autor: se copia una vez, nunca se enlaza). */
  tenguiLogo: string | null;
  /** Cuántos locales tiene en el mapa: lo que más se ve, primero. */
  locations: number;
}

export type LogoStatus = "ok" | "none" | "error";

/** Un documento de `bankosbrandlogos` (APP DB). */
export interface BrandLogoRecord {
  brandId: string;
  name: string;
  status: LogoStatus;
  /** https://fotos.cambio-uruguay.com/logos/… (sólo con status "ok"). */
  url: string | null;
  source: LogoSource | null;
  /** De dónde se copió: el perfil de Instagram, la portada del sitio o la URL de Tengui. */
  sourceUrl: string | null;
  /** La huella de lo que se probó: si cambia (un Instagram nuevo, otro sitio) se vuelve a buscar. */
  inputs: string;
  /** Sin clave de la API de Instagram, la marca tenía un usuario y no se lo pudo leer. */
  instagramSkipped: boolean;
  failures: number;
  checkedAt: Date;
}
