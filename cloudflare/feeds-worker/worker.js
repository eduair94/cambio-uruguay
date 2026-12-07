// Worker de Cloudflare en `cambio-uruguay.com/feeds/*`: los feeds RSS que lee IFTTT salen SIEMPRE
// de la última copia buena guardada en un Durable Object, nunca de esperar al origen.
//
// Por qué (ver `docs/app/LINKEDIN_FEED.md`, "El Worker de los feeds"): el 12/11/2026 y dos veces el
// 30/11/2026 IFTTT marcó el applet de LinkedIn con "The service took too long to respond". La
// caché del borde no alcanzaba: al vencer, Cloudflare va al origen y ESPERA (`EXPIRED`, no sirve la
// copia vieja), la copia es por colo (IFTTT pregunta desde Virginia, no desde donde se mide), y
// cada deploy del app hace `purge_everything`. El 30/11 el feed llegó 19 veces al origen, que en un
// VPS compartido con carga 12 tardaba hasta 4,8 s (el lunes además hace tres lecturas al backend).
//
// Cómo: un Durable Object por feed guarda el cuerpo, se refresca solo con una alarma (cada
// `s-maxage` del origen, entre 30 s y 5 min) y contesta al instante. Si el origen tarda, falla o
// devuelve algo que no es un RSS, la copia anterior sigue saliendo: lo peor que puede pasar es un
// ítem que llega unos minutos tarde, nunca un timeout. El Durable Object no lo borra ninguna purga
// y es uno solo para todo el mundo. Si el Durable Object mismo falla, el Worker pasa el pedido al
// origen como antes.
//
// JavaScript plano (sin build) para subirlo tal cual con `deploy.mjs`; los tipos de lo que exporta
// están en `worker.d.ts` y la lógica la prueba `tests/cloudflare/feeds_worker.test.ts`.

/** El único origen: nunca se arma desde el Host del pedido. */
export const ORIGIN = 'https://cambio-uruguay.com'

/** Los feeds que sirve el Durable Object. Cualquier otra ruta pasa derecho al origen. */
export const FEEDS = ['/feeds/linkedin.xml', '/feeds/x.xml', '/feeds/videos.xml']

export const MIN_REFRESH_S = 30
export const MAX_REFRESH_S = 300
/** Reintento tras una lectura fallida. */
export const RETRY_S = 60
/** Sin copia guardada (primer pedido después de subir el Worker) se espera al origen hasta esto. */
export const FIRST_FILL_TIMEOUT_MS = 9000
/** Una lectura en segundo plano puede esperar más: nadie la está esperando. */
export const REFRESH_TIMEOUT_MS = 25000

export const USER_AGENT = 'cambio-uruguay-feeds-worker/1.0 (+https://cambio-uruguay.com)'

/**
 * La lectura del Durable Object pide `cambio-uruguay.com/feeds/...`, que es la ruta de ESTE
 * Worker: sin marca vuelve a entrar, le pide al mismo Durable Object (ocupado esperándose a sí
 * mismo) y todo termina en el timeout. Medido el 30/11/2026: 9,2 s por pedido. El Worker pasa
 * derecho al origen todo pedido con esta cabecera. Que alguien la falsifique sólo le da lo que
 * tenía cualquiera antes del Worker: el feed recién calculado por el origen.
 */
export const BYPASS_HEADER = 'x-cambio-feeds-refresh'

/** Un RSS completo de verdad: un 200 con XML que abre `<rss` y cierra `</rss>`. */
export function isValidFeed(status, contentType, body) {
  if (status !== 200 || typeof body !== 'string') return false
  if (!/xml/i.test(contentType || '')) return false
  return body.includes('<rss') && body.trimEnd().endsWith('</rss>')
}

/**
 * Cada cuánto releer: el `s-maxage` que manda el origen (que ya está calculado hasta el próximo
 * cambio del feed), acotado a [30 s, 5 min]. Sin `s-maxage`, 5 min.
 */
export function refreshDelaySeconds(cacheControl) {
  const m = /s-maxage=(\d+)/i.exec(cacheControl || '')
  const s = m ? Number(m[1]) : MAX_REFRESH_S
  return Math.min(MAX_REFRESH_S, Math.max(MIN_REFRESH_S, s))
}

/**
 * Lee el feed del origen. Pasa por la Cache Rule de `/feeds/*` (la lectura vuelve a entrar a este
 * Worker, que la deja seguir con `fetch(request)`), así que mientras dure el `s-maxage` que calculó
 * el origen —"hasta el próximo cambio del feed"— la contesta el borde, y al vencer va al origen.
 * Esa espera (`EXPIRED`) ahora la sufre esta lectura en segundo plano, no IFTTT. Lanza si la
 * respuesta no es un RSS completo.
 */
export async function fetchFeed(path, timeoutMs, now = Date.now) {
  const res = await fetch(ORIGIN + path, {
    headers: {
      'user-agent': USER_AGENT,
      accept: 'application/rss+xml, application/xml',
      [BYPASS_HEADER]: '1',
    },
    signal: AbortSignal.timeout(timeoutMs),
  })
  const body = await res.text()
  const contentType = res.headers.get('content-type') || ''
  if (!isValidFeed(res.status, contentType, body)) {
    throw new Error(`origen ${res.status} ${contentType || 'sin content-type'} (${body.length} B)`)
  }
  const fetchedAt = now()
  return {
    body,
    contentType,
    robots: res.headers.get('x-robots-tag') || 'noindex',
    fetchedAt,
    refreshAt: fetchedAt + refreshDelaySeconds(res.headers.get('cache-control')) * 1000,
  }
}

function feedResponse(entry, meta, method, now) {
  const headers = {
    'content-type': entry.contentType,
    'x-robots-tag': entry.robots,
    // El Worker contesta siempre; que nada más abajo guarde una copia propia.
    'cache-control': 'no-cache',
    'x-feed-source': 'durable-object',
    'x-feed-age': String(Math.max(0, Math.round((now - entry.fetchedAt) / 1000))),
    'x-feed-fetched-at': new Date(entry.fetchedAt).toISOString(),
  }
  if (meta?.lastError) {
    headers['x-feed-last-error'] = String(meta.lastError).slice(0, 200)
    headers['x-feed-last-error-at'] = new Date(meta.lastErrorAt).toISOString()
  }
  return new Response(method === 'HEAD' ? null : entry.body, { status: 200, headers })
}

/** Un Durable Object por feed (`idFromName(path)`). Almacenamiento: `entry`, `meta`, `path`. */
export class FeedStore {
  constructor(ctx, env, now = Date.now) {
    this.ctx = ctx
    this.env = env
    this.now = now
    this.inflight = null
  }

  async fetch(request) {
    const url = new URL(request.url)
    const path = url.pathname
    if (!FEEDS.includes(path)) return new Response('feed desconocido', { status: 404 })
    await this.ctx.storage.put('path', path)

    let entry = await this.ctx.storage.get('entry')
    if (!entry) {
      entry = await this.refresh(path, FIRST_FILL_TIMEOUT_MS)
      if (!entry) return new Response('sin copia del feed', { status: 503 })
    } else if (this.now() >= entry.refreshAt) {
      // Vencida: se sirve igual y se relee sin esperar. La alarma también lo haría; esto cubre
      // una alarma perdida.
      this.ctx.waitUntil(this.refresh(path, REFRESH_TIMEOUT_MS))
    }
    if ((await this.ctx.storage.getAlarm()) == null) {
      await this.ctx.storage.setAlarm(Math.max(entry.refreshAt, this.now() + MIN_REFRESH_S * 1000))
    }
    const meta = await this.ctx.storage.get('meta')
    return feedResponse(entry, meta, request.method, this.now())
  }

  async alarm() {
    const path = await this.ctx.storage.get('path')
    if (path) await this.refresh(path, REFRESH_TIMEOUT_MS)
  }

  /** Relee el origen; si falla, conserva la copia y reintenta en `RETRY_S`. Nunca lanza. */
  refresh(path, timeoutMs) {
    if (!this.inflight) {
      this.inflight = this.doRefresh(path, timeoutMs).finally(() => {
        this.inflight = null
      })
    }
    return this.inflight
  }

  async doRefresh(path, timeoutMs) {
    try {
      const entry = await fetchFeed(path, timeoutMs, this.now)
      await this.ctx.storage.put('entry', entry)
      await this.ctx.storage.put('meta', { lastOkAt: entry.fetchedAt })
      await this.ctx.storage.setAlarm(entry.refreshAt)
      return entry
    } catch (err) {
      const meta = (await this.ctx.storage.get('meta')) || {}
      await this.ctx.storage.put('meta', {
        ...meta,
        lastError: err?.message || String(err),
        lastErrorAt: this.now(),
      })
      await this.ctx.storage.setAlarm(this.now() + RETRY_S * 1000)
      return null
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const served =
      FEEDS.includes(url.pathname) &&
      ['GET', 'HEAD'].includes(request.method) &&
      !request.headers.has(BYPASS_HEADER)
    if (served && env.FEEDS) {
      try {
        const stub = env.FEEDS.get(env.FEEDS.idFromName(url.pathname))
        const res = await stub.fetch(new Request(`https://feed-store${url.pathname}`, {
          method: request.method,
        }))
        if (res.ok) return res
      } catch {
        // Cae al origen, como antes de existir el Worker.
      }
    }
    // Un subpedido a la misma zona va al origen (no vuelve a entrar a este Worker).
    return fetch(request)
  },
}
