// Lectura de `hechasenuyapps` para /apps-hechas-en-uruguay y sus fichas. Proyección CAMPO POR CAMPO
// (nunca el documento entero: `history` y la salud cruda no salen), un snapshot en memoria del proceso
// para cuando Mongo no contesta, y la normalización del slug que comparten API y página.
import type { AppUyDoc, HechaEnUyPublic, HechaEnUyShot } from '../../utils/appsHechasEnUruguay'

/** Con más de 14 días caída: aviso, fuera del sitemap y noindex (classes/apps-uy/capture.ts). */
export const APPS_HECHAS_STALE_DAYS = 14
const DAY_MS = 86_400_000

/** Minúsculas, sin barras ni espacios: `/Subtitio/` y `subtitio` son la misma ficha. */
export function normalizeSlug(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
}

export function appsHechasShotSrc(slug: string, kind: string, hash: string): string {
  return `/api/apps-hechas/shot/${slug}/${kind}-${hash}.webp`
}

export function isAppStale(health: AppUyDoc['health'], now: number = Date.now()): boolean {
  if (!health?.downSince) return false
  return now - Date.parse(health.downSince) > APPS_HECHAS_STALE_DAYS * DAY_MS
}

/** La ficha pública: la tarjeta de siempre (`id`, `what`) + lo que dibuja la página. */
export function toPublicApp(doc: AppUyDoc, now: number = Date.now()): HechaEnUyPublic {
  const shots: HechaEnUyShot[] = (doc.shots ?? []).map(shot => ({
    kind: shot.kind,
    src: appsHechasShotSrc(doc.slug, shot.kind, shot.hash),
    w: shot.w,
    h: shot.h,
    alt: `Captura de ${doc.name} en ${shot.kind === 'mobile' ? 'el celular' : 'la computadora'}`,
  }))
  const out: HechaEnUyPublic = {
    id: doc.slug,
    name: doc.name,
    platforms: doc.platforms ?? [],
    category: doc.category,
    what: doc.summary,
    tagline: doc.tagline,
    uruguayBy: doc.uruguayBy,
    origin: doc.origin,
    source: doc.sources?.[0]?.url ?? doc.url ?? '',
    verifiedAt: doc.verifiedAt,
    howItWorks: (doc.howItWorks ?? []).map(step => ({ title: step.title, text: step.text })),
    features: [...(doc.features ?? [])],
    audience: doc.audience ?? '',
    priceKind: doc.priceKind ?? null,
    faq: (doc.faq ?? []).map(item => ({ q: item.q, a: item.a })),
    sources: (doc.sources ?? []).map(s => ({ label: s.label, url: s.url, readAt: s.readAt })),
    shots,
    stale: isAppStale(doc.health, now),
    listedAt: doc.listedAt,
    updatedAt: doc.updatedAt,
  }
  // Opcionales: sólo si el documento los trae (la tarjeta distingue "no publica precio" de "gratis").
  if (doc.url) out.url = doc.url
  if (doc.urlLabel) out.urlLabel = doc.urlLabel
  if (doc.docs) out.docs = doc.docs
  if (doc.android?.id) out.android = { id: doc.android.id }
  if (doc.ios?.id) out.ios = { id: doc.ios.id }
  if (doc.price) out.price = doc.price
  if (doc.publisher) out.publisher = doc.publisher
  if (doc.originSource) out.originSource = doc.originSource
  if (doc.note) out.note = doc.note
  return out
}

/** Lo que la lista proyecta de Mongo: todo menos `history` (los bytes de las capturas viven aparte). */
export const APPS_HECHAS_PROJECTION = { _id: 0, history: 0 } as const

let snapshot: HechaEnUyPublic[] | null = null

/**
 * Las fichas publicadas, ordenadas por nombre. Si Mongo falla sirve el último snapshot de este
 * proceso; sin snapshot (arranque en frío) devuelve `[]` con `unavailable: true` y la página lo dice.
 */
export async function loadPublishedApps(
  fetchDocs: () => Promise<AppUyDoc[]>
): Promise<{ items: HechaEnUyPublic[]; unavailable: boolean }> {
  try {
    const docs = await fetchDocs()
    const items = docs
      .map(doc => toPublicApp(doc))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    snapshot = items
    return { items, unavailable: false }
  } catch (error) {
    console.warn('[apps-hechas] Mongo no contestó:', (error as Error).message)
    if (snapshot) return { items: snapshot, unavailable: false }
    return { items: [], unavailable: true }
  }
}

/** Sólo para tests. */
export function resetAppsHechasSnapshot(): void {
  snapshot = null
}
