// El barrio INE de Montevideo de una coordenada, sobre los trazos simplificados que ya dibuja el
// mapa de /armadores-de-muebles-montevideo (utils/armadoresMapData.ts, 62 barrios del Censo 2011,
// simplificados a ~45 m). Lo usa la búsqueda de /descuentos-con-tarjeta-uruguay: «farmacia
// pocitos» daba 0 porque ningún local dice su barrio (21/12/2026). Se carga recién cuando alguien
// busca, así que no pesa en la página.
import { ARMADOR_MAP_BARRIOS, ARMADOR_MAP_PROJECTION } from './armadoresMapData'

interface Ring {
  points: Array<[number, number]>
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** «M1 2L3 4L5 6Z M…» → los anillos del trazo, con su caja para descartar rápido. */
export function ringsOfPath(d: string): Ring[] {
  return d
    .split('M')
    .filter(Boolean)
    .map(part => {
      const points = part
        .replace(/Z/g, '')
        .split('L')
        .map(pair => pair.trim().split(/\s+/).map(Number) as [number, number])
        .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
      const xs = points.map(p => p[0])
      const ys = points.map(p => p[1])
      return {
        points,
        minX: Math.min(...xs),
        minY: Math.min(...ys),
        maxX: Math.max(...xs),
        maxY: Math.max(...ys),
      }
    })
    .filter(ring => ring.points.length >= 3)
}

/** Par-impar sobre todos los anillos: un hueco dentro del barrio queda afuera. */
function inside(rings: readonly Ring[], x: number, y: number): boolean {
  let odd = false
  for (const ring of rings) {
    if (x < ring.minX || x > ring.maxX || y < ring.minY || y > ring.maxY) continue
    const pts = ring.points
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!
      const [xj, yj] = pts[j]!
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd
    }
  }
  return odd
}

let barrios: Array<{ name: string; rings: Ring[] }> | null = null

/**
 * El barrio de un punto de Montevideo («Pocitos», «Parque Batlle, Villa Dolores»), o null fuera
 * de los 62. Cerca de un límite puede tocar el vecino: los trazos están simplificados.
 */
export function barrioOfPoint(lng: number, lat: number): string | null {
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || (lng === 0 && lat === 0)) return null
  barrios ??= ARMADOR_MAP_BARRIOS.map(b => ({ name: b.name, rings: ringsOfPath(b.d) }))
  const { minLng, maxLat, kx, scale } = ARMADOR_MAP_PROJECTION
  const x = (lng - minLng) * kx * scale
  const y = (maxLat - lat) * scale
  return barrios.find(b => inside(b.rings, x, y))?.name ?? null
}
