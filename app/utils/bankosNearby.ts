// "Estoy parado acá: ¿tengo descuento con mi tarjeta?"
//
// TRES HECHOS MEDIDOS QUE DEFINEN ESTA PANTALLA, y ninguno es obvio:
//
// 1. EL DESCUENTO ES DE LA MARCA, NO DEL LOCAL. Un local del catálogo trae seis campos —
//    `_id, locationId, brandId, location, rating, __v` — y ninguno menciona banco ni beneficio.
//    Así que no hace falta acertar la sucursal, sólo la marca. Por eso la respuesta se agrupa por
//    marca y no por punto: "Farmashop" una vez, no los tres Farmashop de la cuadra.
//
// 2. EL RADIO CORRECTO SON ~40 METROS, NO UN KILÓMETRO. Medido sobre el catálogo: parado en un
//    local, dentro de 40 m hay una mediana de 2 marcas y el 88 % de los casos tiene 6 o menos. A
//    1 km —el mínimo que permitía el control del mapa— la mediana es 50 y el 75 % pasa de 20. Una
//    lista de 50 comercios no contesta "¿acá tengo descuento?", la reemplaza por otra búsqueda.
//
// 3. EN UN SHOPPING NINGÚN GPS ALCANZA, NUNCA. Punta Carretas tiene 78 locales dentro de 30 m
//    entre sí, todos geocodificados prácticamente al mismo punto. No hay precisión que desempate
//    eso: la desambiguación es por NOMBRE. Por eso la pantalla ofrece buscar, y por eso el orden
//    por distancia se corta con el nombre cuando hay empate.
//
// PURE (sin Vue, sin I/O) para que la ruta del servidor y los tests compartan la aritmética.

import { dayRestrictionLabel } from './bankos'

/** Radios ofrecidos, en metros. El primero es el default. */
export const NEARBY_RADII = [40, 150, 500] as const

export interface NearbyPoint {
  locationId: string
  brandId: string
  brandName: string
  categories: string[]
  lat: number
  lng: number
  banks: Array<{
    bankId: string
    bankName: string
    color: string
    creditDescription: string | null
    debitDescription: string | null
    hasCredit: boolean
    hasDebit: boolean
    availableDays: number[] | null
    matchedKinds?: Array<'credit' | 'debit'>
  }>
  otherBanks?: Array<{ bankId: string; bankName: string; color: string }>
}

export interface NearbyBrand {
  brandId: string
  name: string
  categories: string[]
  /** Metros hasta el local más cercano de esa marca. Redondeado: el GPS no da para más. */
  distanceM: number
  /** Cuántos locales de la marca caen dentro del radio (un shopping puede tener varios). */
  locations: number
  /** Emisores con los que el visitante SÍ tiene el beneficio. */
  yours: Array<{
    bankId: string
    bankName: string
    color: string
    credit: string | null
    debit: string | null
    days: number[] | null
    kinds: Array<'credit' | 'debit'>
  }>
  /** Emisores que descuentan la marca pero que el visitante no tiene. */
  others: Array<{ bankId: string; bankName: string }>
  /**
   * Slug de la página de marca, o null si esa marca no tiene.
   *
   * Lo calcula el SERVIDOR sobre el catálogo completo y no la pantalla: tanto el corte como el
   * desempate de una colisión dependen del conjunto, así que un slug adivinado del nombre acá
   * sería un enlace a un 404 para el 85 % de las marcas.
   */
  pageSlug?: string | null
}

/** Metros entre dos coordenadas. Haversine: a esta escala el error es centimétrico. */
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const lat1 = toRad(aLat)
  const lat2 = toRad(bLat)
  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * Las marcas con descuento dentro del radio, ordenadas por cercanía.
 *
 * Agrupa por marca (ver el punto 1 de arriba) y se queda con el local más cercano de cada una.
 * El desempate por nombre no es cosmético: en un shopping decenas de marcas comparten
 * prácticamente la misma coordenada, y sin un criterio estable la lista se reordenaría sola entre
 * dos lecturas del GPS.
 */
export function nearbyBrands(
  points: readonly NearbyPoint[],
  lat: number,
  lng: number,
  radiusM: number
): NearbyBrand[] {
  const byBrand = new Map<string, NearbyBrand>()

  for (const point of points) {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) continue
    const distance = distanceMeters(lat, lng, point.lat, point.lng)
    if (distance > radiusM) continue

    const existing = byBrand.get(point.brandId)
    if (existing) {
      existing.locations += 1
      existing.distanceM = Math.min(existing.distanceM, Math.round(distance))
      continue
    }

    byBrand.set(point.brandId, {
      brandId: point.brandId,
      name: point.brandName,
      categories: point.categories || [],
      distanceM: Math.round(distance),
      locations: 1,
      yours: point.banks.map(bank => ({
        bankId: bank.bankId,
        bankName: bank.bankName,
        color: bank.color,
        // Sólo el texto del medio de pago que el visitante tiene. Mostrarle el de crédito a quien
        // eligió la de débito es el mismo error que tenía el mapa, un nivel más abajo.
        credit: bank.matchedKinds?.includes('credit') ? bank.creditDescription : null,
        debit: bank.matchedKinds?.includes('debit') ? bank.debitDescription : null,
        days: bank.availableDays,
        kinds: bank.matchedKinds || [],
      })),
      others: (point.otherBanks || []).map(b => ({ bankId: b.bankId, bankName: b.bankName })),
    })
  }

  return [...byBrand.values()].sort(
    (a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name, 'es')
  )
}

/**
 * El veredicto en una línea, que es lo único que se lee parado en la caja.
 *
 * Devuelve `null` cuando no hay nada que decir todavía; la pantalla decide si eso es "buscando" o
 * "no hay comercios acá".
 */
export function verdictFor(brand: NearbyBrand | null | undefined, weekday?: number): string | null {
  if (!brand) return null
  const withBenefit = brand.yours.filter(y => y.credit || y.debit)
  if (withBenefit.length) {
    // Con el día: un beneficio «de viernes a domingo» un lunes no es un «Sí» (21/12/2026).
    const today =
      weekday === undefined
        ? withBenefit
        : withBenefit.filter(y => !y.days?.length || y.days.includes(weekday))
    const first = today[0] ?? withBenefit[0]!
    const kind = first.debit ? 'débito' : 'crédito'
    if (today.length) return `Sí, con tu ${first.bankName} ${kind}`
    return `Hoy no. Con tu ${first.bankName} ${kind}, ${dayRestrictionLabel(first.days)}`
  }
  if (brand.others.length) {
    const names = brand.others.map(o => o.bankName)
    const list =
      names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} o ${names.at(-1)}`
    return `Con tus tarjetas no. Acá descuenta ${list}`
  }
  return 'Sin descuento publicado en este comercio'
}

/** Metros al local más cercano de la lista (redondeados), o null si ninguno tiene coordenada. */
export function nearestDistanceM(
  points: readonly NearbyPoint[],
  lat: number,
  lng: number
): number | null {
  let best = Infinity
  for (const point of points) {
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) continue
    best = Math.min(best, distanceMeters(lat, lng, point.lat, point.lng))
  }
  return Number.isFinite(best) ? Math.round(best) : null
}

/** A más de esto el local más cercano no está «por acá»: es otra ciudad, o se está fuera del país. */
export const NEARBY_FAR_M = 50_000

/**
 * Qué decir cuando no hay nada en el radio y se sabe dónde está el local más cercano. Sin esto,
 * quien abría la página en el interior o fuera de Uruguay leía «probá con un radio más grande» y,
 * en el radio más grande, lo mismo sin salida. Null mientras el radio más grande alcance: ahí
 * sirve el botón de agrandarlo.
 */
export function nothingNearText(nearestM: number | null | undefined): string | null {
  const widest = NEARBY_RADII[NEARBY_RADII.length - 1]
  if (nearestM == null || nearestM <= widest) return null
  const km = nearestM / 1000
  const far = km >= 10 ? `a ${Math.round(km).toLocaleString('es-UY')} km` : distanceLabel(nearestM)
  const where = `El comercio con descuento más cercano para tus tarjetas está ${far}.`
  return nearestM >= NEARBY_FAR_M ? `${where} El catálogo es de comercios en Uruguay.` : where
}

/** El próximo radio que vale la pena ofrecer: el que alcanza al más cercano, si se sabe; 0 si ninguno. */
export function nextRadius(current: number, nearestM: number | null | undefined): number {
  return NEARBY_RADII.find(r => r > current && (nearestM == null || r >= nearestM)) ?? 0
}

/** "a 12 m" / "a 150 m". Nunca decimales: el GPS de un teléfono no los sostiene. */
export function distanceLabel(meters: number): string {
  if (meters < 1000) return `a ${Math.round(meters)} m`
  return `a ${(meters / 1000).toFixed(1).replace('.', ',')} km`
}

// ── Aviso mientras caminás ──────────────────────────────────────────────────────────────────────
//
// Con la página abierta y el aviso prendido, el teléfono sigue la posición y vuelve a consultar
// cuando el visitante se movió lo suficiente como para que cambie qué comercios caen en el radio.
// Avisa una sola vez por marca y por día: pasar dos veces por la puerta del mismo local no es
// noticia. Sin la página abierta no hay aviso (eso necesitaría una app instalada), y se dice.

/** Metros que hay que moverse para volver a consultar: el radio más chico, menos no cambia nada. */
export const NEARBY_WATCH_STEP_M = NEARBY_RADII[0]
/** Mínimo entre dos consultas aunque el GPS salte de un lado al otro. */
export const NEARBY_WATCH_MIN_INTERVAL_MS = 15_000
/** Una lectura peor que esto es la antena, no la vereda: no mueve la consulta. */
export const NEARBY_WATCH_MAX_ACCURACY_M = 150
/** El aviso se apaga solo después de este tiempo, por la batería. */
export const NEARBY_WATCH_MAX_MS = 45 * 60_000

export interface WatchFix {
  lat: number
  lng: number
  /** Precisión de la lectura en metros, como la da el navegador. */
  accuracy: number
  /** Milisegundos (Date.now()). */
  at: number
}

/**
 * ¿Esta lectura justifica otra consulta? Sí la primera; después, sólo una lectura precisa, a
 * `NEARBY_WATCH_STEP_M` o más de la última consultada y pasado el intervalo mínimo.
 */
export function shouldRequery(last: WatchFix | null, now: WatchFix): boolean {
  if (!last) return true
  if (now.accuracy > NEARBY_WATCH_MAX_ACCURACY_M) return false
  if (now.at - last.at < NEARBY_WATCH_MIN_INTERVAL_MS) return false
  return distanceMeters(last.lat, last.lng, now.lat, now.lng) >= NEARBY_WATCH_STEP_M
}

/** ¿Alguna de tus tarjetas descuenta acá HOY? `weekday` es ISO (1 = lunes … 7 = domingo). */
export function benefitToday(brand: NearbyBrand, weekday: number): boolean {
  return brand.yours.some(
    y => Boolean(y.credit || y.debit) && (!y.days || !y.days.length || y.days.includes(weekday))
  )
}

/**
 * Las marcas que merecen aviso: descuento tuyo hoy y sin aviso anterior en el día.
 * `alerted` es marca → día (AAAA-MM-DD) del último aviso. Ordenadas de la más cercana a la más lejana.
 */
export function brandsToAlert(
  brands: NearbyBrand[],
  alerted: Record<string, string>,
  today: string,
  weekday: number
): NearbyBrand[] {
  return brands
    .filter(b => alerted[b.brandId] !== today && benefitToday(b, weekday))
    .sort((a, b) => a.distanceM - b.distanceM)
}

/** Lo avisado hoy más lo nuevo; lo de otros días se olvida para que la lista no crezca sin fin. */
export function markAlerted(
  alerted: Record<string, string>,
  brandIds: string[],
  today: string
): Record<string, string> {
  const next: Record<string, string> = {}
  for (const [id, day] of Object.entries(alerted)) if (day === today) next[id] = day
  for (const id of brandIds) next[id] = today
  return next
}

/** El texto del aviso: la marca más cercana con su distancia, y cuántas más hay. */
export function alertMessage(brands: NearbyBrand[]): { title: string; body: string } | null {
  const first = brands[0]
  if (!first) return null
  const title = `Tenés descuento en ${first.name}, ${distanceLabel(first.distanceM)}`
  const rest = brands.length - 1
  const body = rest
    ? `${verdictFor(first)}. Y ${rest === 1 ? 'otro comercio' : `${rest} comercios más`} cerca.`
    : `${verdictFor(first)}.`
  return { title, body }
}

/**
 * Lo que dice el interruptor «Avisame mientras camino» prendido. Prometía «te aviso» y «la pantalla
 * queda encendida» aunque el navegador negara las notificaciones o el bloqueo de pantalla: quien
 * cambiaba de app esperando el aviso no lo recibía nunca (21/12/2026). Sin permiso el aviso sale
 * igual, pero sólo con la página a la vista (cartel y vibración), y eso se dice.
 */
export function watchStatusText(input: {
  radius: number
  screenKept: boolean
  systemNotify: boolean
}): string {
  const head = `Prendido: cuando pases a ${input.radius} m de un comercio con descuento hoy, te aviso.`
  const screen = input.screenKept
    ? ' La pantalla queda encendida y se apaga solo en 45 minutos.'
    : ' Se apaga solo en 45 minutos.'
  const notify = input.systemNotify
    ? ''
    : ' Sin permiso para notificaciones, el aviso sale sólo con esta página a la vista.'
  return head + screen + notify
}
