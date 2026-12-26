// Una visita a un elemento de un directorio: quién cuenta, y una sola vez por persona y por día.
// docs/app/MAS_VISTOS.md.
import { createHmac, randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import { DirectoryViewDayModel, DirectoryViewSeenModel } from '../models/DirectoryViews'
import { MODEL_PREFIX, type MostViewedKey } from '../../utils/mostViewed'
import { clientNetwork } from './clientNetwork'
import { derivedToken } from './derivedToken'

export const VISIT_KINDS = ['visita', 'salida'] as const
export type VisitKind = (typeof VISIT_KINDS)[number]

type Lookup = readonly [collection: string, filter: (id: string) => Record<string, unknown>]
/** Los avisos y los modelos de monopatines o de bicicletas: comparten colecciones. */
const mobility = (category: string, stored: unknown): readonly Lookup[] => [
  ['movilidadlistings', id => ({ listingId: id, category })],
  [
    'movilidadmodels',
    id => ({
      slug: id.startsWith(MODEL_PREFIX) ? id.slice(MODEL_PREFIX.length) : { $in: [] },
      category: stored,
    }),
  ],
]
/** Dónde vive cada elemento, para no contar uno que no existe. */
const CATALOGS: Readonly<Record<MostViewedKey, readonly Lookup[]>> = {
  autos: [['carcatalog', id => ({ key: id })]],
  motos: [['motocatalog', id => ({ key: id })]],
  alquileres: [['rentallistings', id => ({ key: id })]],
  viviendas: [['propertysalecatalog', id => ({ key: id })]],
  terrenos: [['landcatalog', id => ({ key: id })]],
  computadoras: [['computercatalog', id => ({ slug: id })]],
  equipar: [['equiparlistings', id => ({ listingId: id })]],
  // Un modelo sin categoría es de monopatín (docs/app/MOVILIDAD.md).
  monopatines: mobility('monopatin-electrico', { $in: ['monopatin-electrico', null] }),
  bicicletas: mobility('bicicleta-electrica', 'bicicleta-electrica'),
  cortadoras: [['cortacespedlistings', id => ({ listingId: id })]],
  repuestos: [['carpartlistings', id => ({ listingId: id })]],
  celulares: [['phonemodels', id => ({ slug: id })]],
  sillas: [['chaircatalogproducts', id => ({ slug: id })]],
  tiendas: [['storeprofiles', id => ({ key: id })]],
  inmobiliarias: [['agencydirectorysnapshots', id => ({ key: 'uy:v1', 'rows.agency.key': id })]],
  emprendimientos: [['emprendimientolistings', id => ({ handle: id })]],
  apps: [['hechasenuyapps', id => ({ slug: id })]],
  residenciales: [['residencialessnapshots', id => ({ key: 'uy', 'entries.slug': id })]],
}

async function exists(directory: MostViewedKey, id: string): Promise<boolean> {
  const db = mongoose.connection.db
  if (!db) return false
  const found = await Promise.all(
    CATALOGS[directory].map(([collection, filter]) =>
      db.collection(collection).findOne(filter(id), { projection: { _id: 1 }, maxTimeMS: 3_000 })
    )
  )
  return found.some(Boolean)
}

const montevideo = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' })
export const visitDay = (date: Date): string => montevideo.format(date)
export const daysBack = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/** Un id de cualquier catálogo: texto corto, sin espacios ni signos de una consulta. PURA. */
export const visitItem = (value: unknown): string | null =>
  typeof value === 'string' && /^[^\s$\p{C}]{1,120}$/u.test(value) ? value : null

/** Un programa que se anuncia no es una persona. PURA. */
export const isProgram = (userAgent: string): boolean =>
  !userAgent || /bot|crawl|spider|slurp|headless|python|curl|wget|audit|lighthouse/i.test(userAgent)

/**
 * La red de quien mira, o null si el pedido no pasó por Cloudflare con la dirección que dice. nginx deja
 * en `X-Real-IP` la de `CF-Connecting-IP` sólo cuando se lo entrega Cloudflare; a quien le pega directo
 * al servidor le pone la suya, y una inventada no coincide. PURA.
 */
export function visitorNetwork(realIp: string | undefined, cloudflareIp: string | undefined) {
  if (!realIp || !cloudflareIp) return null
  const network = clientNetwork(cloudflareIp.trim())
  return network && network === clientNetwork(realIp.trim()) ? network : null
}

/** Sin la clave del servidor (desarrollo) vale una al azar: las huellas no salen del proceso. */
const fallbackKey = randomBytes(32).toString('hex')
/** Detrás de una misma conexión puede haber una familia o una oficina: hasta tres navegadores distintos. */
const PEOPLE_PER_ADDRESS = 3

/**
 * La huella de una persona frente a un elemento, un día. No se guarda la IP ni el navegador: sólo este
 * resumen con clave, que cambia cada día y se borra a los dos.
 */
export function visitPrints(
  key: string,
  parts: {
    day: string
    network: string
    userAgent: string
    directory: string
    item: string
    kind: string
  }
): { address: string; browser: string } {
  const print = (...values: string[]) =>
    createHmac('sha256', key).update(values.join('\n')).digest('base64url')
  const { day, network, userAgent, directory, item, kind } = parts
  return {
    address: print(day, network, directory, item, kind),
    // También con el elemento adentro: dos huellas de la misma persona no se pueden juntar.
    browser: print(day, network, userAgent, directory, item, kind).slice(0, 12),
  }
}

const isDuplicate = (error: unknown): boolean => (error as { code?: number })?.code === 11000
/** Una fila por elemento y por día, también con dos visitas a la vez. El mismo de classes/directoryviews/types.ts. */
export const visitDocId = (directory: string, day: string, item: string): string =>
  `${directory}|${day}|${item}`

/** Cuenta la visita (o la salida). false si ya estaba contada o el elemento no existe. */
export async function countVisit(
  adminToken: string,
  visit: {
    directory: MostViewedKey
    item: string
    kind: VisitKind
    network: string
    userAgent: string
  },
  now: Date
): Promise<boolean> {
  const { directory, item, kind } = visit
  if (!(await exists(directory, item))) return false
  const day = visitDay(now)
  const { address, browser } = visitPrints(
    derivedToken(adminToken, 'directory-visits') ?? fallbackKey,
    { ...visit, day }
  )
  try {
    // El que ya está, o el cuarto navegador de esa dirección, no cumple el filtro: el alta choca con el
    // documento que existe y ese choque es la respuesta «ya contada».
    await DirectoryViewSeenModel.collection.updateOne(
      {
        _id: address,
        seen: { $ne: browser },
        [`seen.${PEOPLE_PER_ADDRESS - 1}`]: { $exists: false },
      } as Record<string, unknown>,
      { $push: { seen: browser }, $setOnInsert: { at: now } } as Record<string, unknown>,
      { upsert: true }
    )
  } catch (error) {
    if (isDuplicate(error)) return false
    throw error
  }
  const add = () =>
    DirectoryViewDayModel.collection.updateOne(
      { _id: visitDocId(directory, day, item) } as Record<string, unknown>,
      {
        $setOnInsert: { directory, item, day },
        $inc: kind === 'visita' ? { visits: 1 } : { visits: 0, exits: 1 },
      },
      { upsert: true }
    )
  // Dos personas a la vez en el primer minuto del día: la segunda alta choca y ya encuentra la fila.
  await add().catch(error => {
    if (isDuplicate(error)) return add()
    throw error
  })
  return true
}
