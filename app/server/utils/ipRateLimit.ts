// Límite de pedidos por IP, por instancia (pm2 cluster ×2: cada worker cuenta lo suyo). Lo usan los
// formularios sin cuenta que mandan un correo: la alerta de cotización y los avisos de descuentos.
// Es la primera guarda barata, no la única: detrás vienen la prueba de trabajo y los topes por
// dirección y por día.

import { type H3Event, getRequestHeader, getRequestIP } from 'h3'
import { clientNetwork } from './clientNetwork'

/**
 * La red de quien pide, para contar sus pedidos. Sale de `X-Real-IP`, que nginx escribe siempre: la de
 * `CF-Connecting-IP` si el pedido se lo entregó Cloudflare y la de la conexión si no. Las otras
 * cabeceras las puede mandar cualquiera: con un `X-Forwarded-For` inventado por pedido, ningún límite
 * frenaba (medido en producción el 29/12/2026 en los teléfonos de los avisos), y el servidor también
 * contesta sin pasar por Cloudflare, donde `CF-Connecting-IP` se inventa igual.
 */
export const visitorIp = (event: H3Event): string =>
  clientNetwork(getRequestHeader(event, 'x-real-ip')?.trim() || getRequestIP(event) || '') ||
  'unknown'

export interface IpRateLimitOptions {
  /** Pedidos aceptados por IP dentro de la ventana. */
  max: number
  windowMs: number
  /** Más IPs que esto en memoria y se empieza de cero (un barrido no la hace crecer sin fin). */
  maxKeys?: number
}

/** `true` si el pedido de `ip` en `now` entra en el límite. */
export function createIpRateLimit(options: IpRateLimitOptions) {
  const hits = new Map<string, { count: number; resetAt: number }>()
  const maxKeys = options.maxKeys ?? 10_000
  return (ip: string, now: number): boolean => {
    const rec = hits.get(ip)
    if (!rec || now > rec.resetAt) {
      if (hits.size > maxKeys) hits.clear()
      hits.set(ip, { count: 1, resetAt: now + options.windowMs })
      return true
    }
    rec.count += 1
    return rec.count <= options.max
  }
}
