// Todo lo que el bloque «Cómo cambiar en <casa>» necesita de UNA entidad además de sus cotizaciones.
//
// SÓLO DEL LADO DEL SERVIDOR. Importa `casasDirectory.ts` (3.000 líneas de reputación relevada) y
// `casaAccessData.ts` (lo leído del sitio de cada entidad), que el sitio mantiene fuera de los
// paquetes de la portada y de las páginas de cotización. Lo consume
// `server/api/casa-profile/[origin].get.ts`; el componente recibe unos pocos KB de JSON.
//
// TRES FUENTES, Y NO SE MEZCLAN:
//   - el directorio de sucursales (`/api/branches`: registro del BCU más correcciones propias):
//     dónde queda, a qué hora atiende, el teléfono y el mapa. Es lo que contesta «¿dónde?» y
//     «¿cuándo?» para casi todas las entidades sin leer ningún sitio.
//   - `CASAS_REPUTATION` (puntos a favor y en contra, año de fundación): el relevamiento de la
//     comparativa `/casas-de-cambio`, con su fecha `CASAS_LAST_RESEARCHED` y sus fuentes allá.
//   - `CASA_ACCESS` (cómo se opera, requisitos, comisiones y límites): sólo lo que la propia
//     entidad publica, con el enlace y el día en que se leyó. Una entidad sin entrada no tiene
//     nada inventado: el bloque muestra los pasos genéricos de su canal y nada más.

import {
  displayableHours,
  dominantWeekdayHours,
  parseOpeningHours,
  tidy,
  type BranchPage,
} from './branches'
import { CASA_ACCESS } from './casaAccessData'
import { rankBranches, type AccessJourney, type OpeningDayWindow } from './casaHowItWorks'
import { CASAS_LAST_RESEARCHED, CASAS_REPUTATION } from './casasDirectory'
import { categoryForOrigin, type OriginCategory } from './exchangeChannel'

export interface CasaAccessSource {
  label: string
  url: string
}

/** De qué habla un dato que la entidad publica sobre cómo se opera con ella. */
export type AccessTopic =
  | 'canales'
  | 'requisitos'
  | 'clientes'
  | 'canal_digital'
  | 'horario'
  | 'medios_de_pago'
  | 'limites'
  | 'comisiones'
  | 'monedas'
  | 'contacto'
  | 'otros'

export const ACCESS_TOPICS: readonly AccessTopic[] = [
  'canales',
  'requisitos',
  'clientes',
  'canal_digital',
  'horario',
  'medios_de_pago',
  'limites',
  'comisiones',
  'monedas',
  'contacto',
  'otros',
]

/** Un dato que la entidad afirma en su propio sitio. */
export interface CasaAccessFact {
  topic: AccessTopic
  text: string
}

/** Cómo se toma el precio de una entidad, según lo que ella misma publica. */
export interface CasaAccessProfile {
  /** Pasos propios de un recorrido; reemplazan a los genéricos de ESE recorrido y de ningún otro. */
  steps?: Partial<Record<AccessJourney, string[]>>
  /**
   * El recorrido que corresponde cuando la entidad no tiene precio publicado hoy. Sólo para la que
   * publica una única clase de precio (un banco que cotiza sólo transferencia): sin esto, un día sin
   * precio mostraría los pasos de mostrador.
   */
  defaultJourney?: AccessJourney
  /** La respuesta corta a «¿cuándo?» de un canal sin mostrador («Las 24 horas, todos los días»). */
  availability?: string
  /** Lo que la entidad dice de cómo se opera: canales, requisitos, medios de pago, contacto. */
  facts: CasaAccessFact[]
  /** Comisiones y límites que rodean al cambio (cargar, retirar, transferir). */
  costs: { label: string; value: string }[]
  /** Aclaraciones que no son un dato ni un costo. */
  notes: string[]
  sources: CasaAccessSource[]
  /** Día en que se leyeron las fuentes, `AAAA-MM-DD`. */
  checkedOn: string
  /**
   * El WhatsApp de la entidad para operar o consultar, con para qué lo ofrece. Sólo un número que
   * la entidad enlaza desde su propio sitio y que es una cuenta de WhatsApp Business de la misma
   * entidad (ver la cabecera de `casaAccessData.ts`). `number` en E.164 sin «+».
   */
  whatsapp?: { number: string; purpose: string }
  /** El WhatsApp de cada sucursal, por el slug de la sucursal en el registro, cuando el sitio lo da. */
  branchWhatsapp?: Readonly<Record<string, string>>
}

/** Un enlace de WhatsApp listo para mostrar: `https://wa.me/…` y el número escrito para leer. */
export interface WhatsAppLink {
  href: string
  label: string
}

/** Una sucursal, con lo justo para ir: dónde, cuándo, a qué número llamar y el mapa. */
export interface CasaBranchCard {
  /** Slug de su página `/sucursal/<slug>`. */
  slug: string
  name: string
  address: string
  dept: string
  locality: string
  /** Horario como lo publica el registro, o `''` si no es un horario. */
  hours: string
  phone: string
  /** `tel:` sólo cuando el campo trae UN número; dos números pegados no se marcan. */
  tel: string | null
  /** Enlace al mapa, o `''`. */
  mapUrl: string
  /** Las franjas leídas del horario, para decir si está abierta ahora. */
  windows: OpeningDayWindow[]
  /** El WhatsApp de ESTA sucursal, cuando la entidad lo publica. */
  whatsapp: WhatsAppLink | null
}

export interface CasaBranchSummary {
  total: number
  /** Departamentos donde tiene sucursal, del que más tiene al que menos. */
  departments: string[]
  /** Las que se muestran: la central, después Montevideo, después el resto. */
  shown: CasaBranchCard[]
  /** La franja de lunes a viernes que comparte al menos la mitad, o null. */
  weekday: { opens: string; closes: string; matching: number; total: number } | null
}

/** Lo que el bloque necesita de una entidad además de sus cotizaciones. */
export interface CasaProfile {
  origin: string
  category: OriginCategory
  /** Año de fundación, o null si el relevamiento no lo encontró. */
  founded: string | null
  strengths: string[]
  weaknesses: string[]
  /** Fecha del relevamiento de puntos a favor y en contra; null si no hay ninguno. */
  researchedOn: string | null
  access: CasaAccessProfile | null
  /** Sitio oficial y ficha del BCU, o `''`. */
  website: string
  bcu: string
  /** Monedas que cotiza hoy, por código. */
  currencies: string[]
  branches: CasaBranchSummary
  /** El WhatsApp de la entidad para operar o consultar, y para qué lo ofrece; null si no publica. */
  whatsapp: (WhatsAppLink & { purpose: string }) | null
}

/** Lo que se toma del directorio de sucursales (`/api/branches`). */
export interface CasaDirectorySlice {
  branches: readonly BranchPage[]
  casas: Readonly<Record<string, { website?: string; bcu?: string }>>
  quotes?: Readonly<Record<string, readonly string[]>>
}

/** Cuántos puntos de cada lado se muestran: el resto está en la comparativa. */
const MAX_POINTS = 4

/** Cuántas sucursales se muestran con su ficha: las demás están en el directorio. */
export const MAX_BRANCHES_SHOWN = 3

/**
 * Un monto no se parte entre el signo y la cifra: en un teléfono «$ 1.500» quedaba con el «$» al
 * final de un renglón y el número en el siguiente. El espacio pasa a ser de no separación al
 * armar el perfil, así los textos relevados se siguen leyendo y editando con espacios comunes.
 */
const keepAmounts = (text: string): string => text.replace(/(\$) (?=\d)/g, '$1\u00A0')

function keepAccessAmounts(access: CasaAccessProfile): CasaAccessProfile {
  const steps: CasaAccessProfile['steps'] = {}
  for (const [journey, list] of Object.entries(access.steps ?? {})) {
    steps[journey as AccessJourney] = (list ?? []).map(keepAmounts)
  }
  return {
    ...access,
    steps,
    // Por tema, en el orden de `ACCESS_TOPICS`, y dentro de un tema en el orden en que se escribieron:
    // el bloque agrupa los que llegan seguidos.
    facts: access.facts
      .map((fact, index) => ({ fact, index, rank: ACCESS_TOPICS.indexOf(fact.topic) }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map(({ fact }) => ({ topic: fact.topic, text: keepAmounts(fact.text) })),
    costs: access.costs.map(cost => ({ label: cost.label, value: keepAmounts(cost.value) })),
    notes: access.notes.map(keepAmounts),
  }
}

/** Palabras que en una dirección o un nombre van en minúscula salvo al principio. */
const SMALL_WORDS = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'el',
  'y',
  'e',
  'a',
  'al',
  'en',
  'esq',
  'entre',
])

/**
 * El registro escribe media red en mayúsculas («SUCURSAL APARICIO SARAVIA», «AV. 18 DE JULIO
 * 1046»): se lee mejor con mayúscula inicial. Un texto que ya trae minúsculas no se toca.
 */
function readableCase(text: string): string {
  const clean = tidy(text)
  if (!clean || clean !== clean.toLocaleUpperCase('es') || !/\p{L}{4}/u.test(clean)) return clean
  return clean
    .toLocaleLowerCase('es')
    .split(' ')
    .map((word, index) => {
      if (index > 0 && SMALL_WORDS.has(word.replace(/[.,]/g, ''))) return word
      return word.replace(/\p{L}/u, letter => letter.toLocaleUpperCase('es'))
    })
    .join(' ')
}

const httpUrl = (value: string | undefined | null): string =>
  /^https?:\/\//i.test(String(value ?? '').trim()) ? String(value).trim() : ''

/** Una línea uruguaya escrita como se escribe: `2902 0229`, `2600-6002`, `18965152`. */
const LANDLINE_RE = /^[124]\d{3}[ -]?\d{4}$/
/** Un celular: `099 102 277`, `99102277`. */
const MOBILE_RE = /^0?9\d ?\d{3} ?\d{3}$/

/**
 * Un `tel:` sólo cuando el campo es UN número uruguayo con forma de número. El registro trae
 * también dos números pegados, internos («2622 1218 int. 8394») y cosas como «954060-61», y marcar
 * los dígitos que queden llama a cualquier lado: ésos se muestran como texto, sin enlace.
 */
function singleTel(phone: string): string | null {
  const clean = phone.trim()
  if (!LANDLINE_RE.test(clean) && !MOBILE_RE.test(clean)) return null
  return `tel:+598${clean.replace(/\D/g, '').replace(/^0+/, '')}`
}

/**
 * Un número uruguayo en E.164 sin «+» (`59899045303`) como enlace y como se lee:
 * `+598 99 045 303` un celular, `+598 2400 4577` una línea. null si no tiene esa forma.
 */
export function whatsappLink(number: string | undefined | null): WhatsAppLink | null {
  const digits = String(number ?? '').replace(/\D/g, '')
  const mobile = /^598(9\d)(\d{3})(\d{3})$/.exec(digits)
  const line = /^598([24]\d{3})(\d{4})$/.exec(digits)
  if (!mobile && !line) return null
  const label = mobile
    ? `+598 ${mobile[1]} ${mobile[2]} ${mobile[3]}`
    : `+598 ${line![1]} ${line![2]}`
  return { href: `https://wa.me/${digits}`, label }
}

function branchCard(branch: BranchPage, whatsapp?: string): CasaBranchCard {
  // El registro deja a veces un separador colgando al final («13 a 18 hs. -»).
  const hours = displayableHours(branch.hoursLabel).replace(/[\s\-–]+$/, '')
  return {
    slug: branch.slug,
    name: readableCase(branch.name),
    address: readableCase(branch.addressLabel),
    dept: branch.deptLabel,
    locality: readableCase(branch.locality),
    hours,
    phone: tidy(branch.phoneLabel),
    tel: singleTel(tidy(branch.phoneLabel)),
    mapUrl: httpUrl(branch.mapUrl),
    windows: hours ? parseOpeningHours(hours) : [],
    whatsapp: whatsappLink(whatsapp),
  }
}

/** Las sucursales de una entidad, resumidas: cuántas, dónde, las tres que se muestran y la franja. */
export function buildBranchSummary(
  origin: string,
  branches: readonly BranchPage[] | undefined | null,
  branchWhatsapp: Readonly<Record<string, string>> = {}
): CasaBranchSummary {
  const own = (branches ?? []).filter(branch => branch.origin === origin)
  const perDept = new Map<string, number>()
  for (const branch of own) {
    if (branch.deptLabel) perDept.set(branch.deptLabel, (perDept.get(branch.deptLabel) ?? 0) + 1)
  }
  const departments = [...perDept]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
    .map(([dept]) => dept)
  return {
    total: own.length,
    departments,
    shown: rankBranches(own)
      .slice(0, MAX_BRANCHES_SHOWN)
      .map(branch => branchCard(branch, branchWhatsapp[branch.slug])),
    weekday: dominantWeekdayHours(own.map(branch => branch.hoursLabel)),
  }
}

/**
 * El perfil de una entidad. Nunca falla: un origen que el relevamiento no conoce devuelve su
 * categoría (una casa de cambio, salvo que `ORIGIN_CATEGORY` diga otra cosa) y listas vacías, y sin
 * directorio de sucursales devuelve cero sucursales. El bloque se dibuja igual con lo que haya.
 */
/**
 * Whether anything the site keeps knows this origin. `buildCasaProfile` answers for any string, so
 * `/api/casa-profile/zzz` returned a profile with category «casa» for an entity that does not exist
 * (measured 2026-12-21). With no directory (the branch API did not answer) only the curated data can
 * vouch for it, and an origin that only lives in the directory is then let through, not refused.
 */
export function isKnownCasaOrigin(origin: string, directory?: CasaDirectorySlice | null): boolean {
  if (CASAS_REPUTATION.some(entry => entry.code === origin) || CASA_ACCESS[origin]) return true
  if (!directory) return true
  return Boolean(
    directory.casas[origin] ||
    directory.quotes?.[origin]?.length ||
    directory.branches.some(branch => branch.origin === origin)
  )
}

export function buildCasaProfile(
  origin: string,
  directory?: CasaDirectorySlice | null
): CasaProfile {
  const reputation = CASAS_REPUTATION.find(entry => entry.code === origin)
  const strengths = (reputation?.strengths ?? []).slice(0, MAX_POINTS)
  const weaknesses = (reputation?.weaknesses ?? []).slice(0, MAX_POINTS)
  const access = CASA_ACCESS[origin]
  const casa = directory?.casas[origin]
  return {
    origin,
    category: reputation?.category ?? categoryForOrigin(origin),
    founded: reputation?.founded ?? null,
    strengths,
    weaknesses,
    researchedOn: strengths.length || weaknesses.length ? CASAS_LAST_RESEARCHED : null,
    access: access ? keepAccessAmounts(access) : null,
    website: httpUrl(casa?.website),
    bcu: httpUrl(casa?.bcu),
    currencies: [...(directory?.quotes?.[origin] ?? [])],
    branches: buildBranchSummary(origin, directory?.branches, access?.branchWhatsapp),
    whatsapp: entityWhatsapp(access),
  }
}

function entityWhatsapp(access: CasaAccessProfile | undefined) {
  const link = whatsappLink(access?.whatsapp?.number)
  return link && access?.whatsapp ? { ...link, purpose: access.whatsapp.purpose } : null
}
