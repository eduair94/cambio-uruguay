// /descuentos-con-tarjeta-uruguay/local/<id> de un local que ya no está en el catálogo.
//
// La página de un local sale del catálogo del día: cuando Bankos saca un local (cerró, se mudó, la
// marca lo dio de baja), su URL pasa a 404 aunque la marca siga con descuento en otros locales. El
// enlace viejo lo tienen Google, quien lo compartió y quien lo guardó, y el 404 no le decía que la
// marca seguía ahí. Los ids de Bankos son `<marca>-<número>` (farmaciasanroque-021), así que la
// marca se lee del id: si sigue con descuento y tiene página propia, 301 a esa página.
//
// Los ids de Tengui (`kingui-<aleatorio>`) no nombran la marca: siguen en 404. Un local que todavía
// existe nunca se redirige, y una marca sin descuento tampoco (su página también es 404).

const LOCAL_PATH_RE =
  /^((?:\/[a-z]{2}(?:-[a-z]{2})?)?)\/descuentos-con-tarjeta-uruguay\/local\/([^/]+)\/?$/
// La marca lleva los signos de su nombre (`guapa!`, `pet+`, `bbcburger&sushi`,
// `farmaciaasociacionespañola`, `100%artesanal`): con `[a-z0-9]+` esos 18 nombres quedaban en 404
// cuando un local suyo salía del catálogo. Mismos caracteres que `BANKOS_LOCATION_ID_RE`.
const BANKOS_ID_RE = /^([\p{L}\p{N}][^\s/?#\\,\p{Cc}]{0,79}?)-\d{1,4}$/u

export interface StaleLocalLookup {
  /** ¿El catálogo de hoy tiene este local? */
  hasLocation: (id: string) => boolean
  /** Slug de la página de la marca si la marca sigue con descuento; null si no. */
  brandSlug: (brandId: string) => string | null
}

/** Cheap pre-check: is this a local page path whose id could name a brand? */
export function staleLocalCandidate(path: string): { prefix: string; id: string } | null {
  const m = LOCAL_PATH_RE.exec(path)
  if (!m) return null
  let id: string
  try {
    id = decodeURIComponent(m[2]!)
  } catch {
    return null
  }
  return BANKOS_ID_RE.test(id) ? { prefix: m[1] ?? '', id } : null
}

/** Where a stale local page should go, or null to let the page answer (200 or 404). */
export function staleLocalRedirect(path: string, lookup: StaleLocalLookup): string | null {
  const candidate = staleLocalCandidate(path)
  if (!candidate || lookup.hasLocation(candidate.id)) return null
  const brandId = BANKOS_ID_RE.exec(candidate.id)![1]!
  const slug = lookup.brandSlug(brandId)
  return slug ? `${candidate.prefix}/descuentos-con-tarjeta-uruguay/marca/${slug}` : null
}
