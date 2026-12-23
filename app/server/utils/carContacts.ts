// La frontera pública del teléfono de un aviso de autos. Se rearma campo por campo y se revalida
// todo —número, URL de procedencia, antigüedad, bajas— sin confiar en lo que quedó en la base.
// Política: docs/app/AUTOS_CONTACTOS.md.
import { createHash } from 'node:crypto'
import { CAR_BRANCH_RULES } from '../../utils/carBranchRules'
import { CAR_SOURCE_RULES, CAR_SOURCES_PUBLIC, carSafePermalink } from '../../utils/cars'
import type {
  PublicCarContact,
  PublicCarContactPhone,
  PublicCarSource,
} from '../../utils/carsPublic'

export const CAR_CONTACT_MAX_AGE_DAYS = 21
const VALID = /^(?:\+598(?:9[1-9]\d{6}|[24]\d{7})|0800\d{4})$/

/** Celular, fijo uruguayo o 0800: lo único que una ficha muestra (autos y viviendas). */
export const uyContactPhoneValid = (value: string): boolean => VALID.test(value)

/** Igual que classes/autos/contacts/optout.ts; un test compara las dos. */
export const carContactHash = (value: string): string =>
  createHash('sha256').update(`car-contact:${value}`).digest('hex')

/** Igual que classes/autos/contacts/phones.ts. */
export function displayCarPhone(value: string): string {
  if (/^0800\d{4}$/.test(value)) return `0800 ${value.slice(4)}`
  const national = value.replace(/^\+598/, '')
  if (/^9\d{7}$/.test(national))
    return `0${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`
  if (/^[24]\d{7}$/.test(national)) return `${national.slice(0, 4)} ${national.slice(4)}`
  return value
}

/** Un número como lo recibe una página. WhatsApp sólo para celulares, y lo decide el número. */
export const publicContactPhone = (value: string): PublicCarContactPhone => ({
  value,
  display: displayCarPhone(value),
  mobile: value.startsWith('+5989'),
})

/** Los números que se pueden mostrar de un aviso: válidos, sin los dados de baja y hasta cuatro. */
export const publicContactPhones = (
  values: readonly string[],
  optedOut: ReadonlySet<string>
): PublicCarContactPhone[] =>
  values
    .filter(value => uyContactPhoneValid(value) && !optedOut.has(carContactHash(value)))
    .slice(0, 4)
    .map(publicContactPhone)

type Loose = Record<string, any>

/** El número de una sucursal sólo vale en el aviso y la zona que respaldan esa asociación. */
function verifiedBranch(doc: Loose, row: Loose) {
  if (
    row.source !== 'mercadolibre' ||
    doc.source !== row.source ||
    row.sellerType !== 'dealer' ||
    doc.sellerType !== row.sellerType ||
    doc.dealer !== null ||
    doc.accountTwins !== null ||
    typeof doc.branchId !== 'string' ||
    !Object.hasOwn(CAR_BRANCH_RULES, doc.branchId)
  )
    return null
  const permalink = carSafePermalink('mercadolibre', row.permalink)
  const id = permalink.match(/^https:\/\/[^/]+\/MLU-(\d+)(?:[-/?#]|$)/)?.[1]
  if (!id || row.key !== `ml-MLU${id}`) return null
  const rule = CAR_BRANCH_RULES[doc.branchId as keyof typeof CAR_BRANCH_RULES]
  if (
    row.dealerName !== rule.name ||
    row.department !== rule.department ||
    row.neighborhood !== rule.neighborhood ||
    doc.branchEvidence !== rule.evidence ||
    !Number.isSafeInteger(doc.branchAds) ||
    doc.branchAds < (rule.evidence === 'address' ? 10 : 1)
  )
    return null
  return rule
}

export function publicCarContact(
  doc: Loose | null,
  row: Loose | null,
  options: { now: Date; optedOut: ReadonlySet<string> }
): PublicCarContact | null {
  if (!doc || !row || typeof doc.key !== 'string' || doc.key !== row.key) return null
  const source = row.source as PublicCarSource
  // `carcontacts` no guarda números de Facebook: los de sus avisos viven en `advertcontacts` y salen
  // por server/utils/advertContacts.ts. Uno acá sería un error de la base.
  if (!CAR_SOURCES_PUBLIC.includes(source) || source === 'facebook') return null
  const observed = Date.parse(String(doc.observedAt ?? ''))
  if (
    !Number.isFinite(observed) ||
    options.now.getTime() - observed > CAR_CONTACT_MAX_AGE_DAYS * 86_400_000
  )
    return null
  const branch =
    doc.origin === 'dealer_branch' && observed <= options.now.getTime()
      ? verifiedBranch(doc, row)
      : null
  const origin =
    doc.origin === 'advert_text' ||
    doc.origin === 'dealer_site' ||
    branch ||
    (doc.origin === 'ml_session' && source === 'mercadolibre')
      ? (doc.origin as PublicCarContact['origin'])
      : null
  // "dealer_site": la página de contacto de la automotora dueña del número. Vale para los avisos de su
  // propia web y para los de Mercado Libre de una cuenta reconocida por los autos que comparte con esa
  // web, que tienen que traer esa evidencia (classes/autos/contacts/accounts.ts).
  // "ml_session": el número que Mercado Libre devolvió al tocar "Ver teléfono" con la sesión del dueño;
  // procede del mismo aviso y por eso su URL es su permalink, igual que "advert_text".
  const dealer =
    origin === 'dealer_site'
      ? CAR_SOURCES_PUBLIC.find(
          item =>
            !!CAR_SOURCE_RULES[item].contactPage &&
            CAR_SOURCE_RULES[item].contactPage === doc.sourceUrl
        )
      : undefined
  const accountTwins =
    Number.isInteger(doc.accountTwins) && doc.accountTwins > 0 ? Number(doc.accountTwins) : null
  if (origin === 'dealer_site') {
    if (!dealer) return null
    if (source !== dealer && !(source === 'mercadolibre' && accountTwins)) return null
  }
  const expectedUrl =
    origin === 'advert_text' || origin === 'ml_session'
      ? carSafePermalink(source, row.permalink)
      : dealer
        ? CAR_SOURCE_RULES[dealer].contactPage
        : branch?.url
  if (!origin || !expectedUrl || doc.sourceUrl !== expectedUrl) return null
  const phones = publicContactPhones(
    (Array.isArray(doc.phones) ? doc.phones : []).map((phone: Loose) => String(phone?.value ?? '')),
    options.optedOut
  )
  if (!phones.length) return null
  return {
    key: doc.key,
    origin,
    phones,
    sourceUrl: expectedUrl,
    observedAt: new Date(observed).toISOString(),
    dealerName: dealer ? CAR_SOURCE_RULES[dealer].name : (branch?.name ?? null),
    ...(branch ? { branchOffice: branch.office } : {}),
    accountTwins: dealer && source === 'mercadolibre' ? accountTwins : null,
  }
}

/**
 * Límite por IP en memoria. La app corre en cluster ×2 bajo pm2, así que es por proceso: frena el
 * barrido automático de la base, no pretende ser exacto.
 */
export function carContactRateOk(
  bucket: Map<string, { count: number; resetAt: number }>,
  ip: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): boolean {
  const record = bucket.get(ip)
  if (!record || record.resetAt <= now) {
    if (bucket.size > 5_000)
      for (const [key, value] of bucket) if (value.resetAt <= now) bucket.delete(key)
    bucket.set(ip, { count: 1, resetAt: now + windowMs })
    return true
  }
  record.count++
  return record.count <= limit
}

/**
 * El celular de UN aviso para el popup «Ver quién es»: sólo uno de los que la ficha ya muestra de
 * ese aviso, y sólo si es celular (WhatsApp no existe en un fijo ni en un 0800). Así el popup nunca
 * sirve para consultar un número cualquiera: la entrada se valida contra el contacto publicado.
 */
export function carContactMobile(contact: PublicCarContact | null, raw: unknown): string | null {
  if (!contact || typeof raw !== 'string') return null
  const wanted = raw.replace(/[^\d+]/g, '')
  const phone = contact.phones.find(item => item.value === wanted)
  return phone?.mobile ? phone.value : null
}
