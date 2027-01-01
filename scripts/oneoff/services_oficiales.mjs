// Arma app/server/data/servicesOficiales.json: los services oficiales de cada marca, unidos por local y con su ficha
// de Google Maps.
//
//   node scripts/oneoff/services_oficiales.mjs <relevamiento.json>... [--write]
//
// Entrada: lo leído en el sitio de cada marca, `[{ brand, officialSite, bookingUrl, readAt, points: [{ name, address,
// locality, department, phone, service, work, sourceUrl, dataUrl, plainHttp }] }]`. Una marca que ya está se reemplaza entera;
// las demás quedan como estaban. Un punto entra sólo con `service: "yes"`: lo dice la marca. `work`: mecanica, chapa o
// ambos, si la marca lo aclara. Cómo se releva: docs/app/SERVICES_OFICIALES.md.
//
// A cada local se le busca su ficha de Google Maps. Vale con el mismo teléfono, o con la misma calle y número más el
// nombre o el rubro. Sin eso queda sin ficha: la dirección de otro negocio es peor que ninguna.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.join(ROOT, 'app/server/data/servicesOficiales.json')
/** Las marcas con página: lo único del registro que baja al navegador. */
const PAGES = path.join(ROOT, 'app/utils/officialServiceBrands.json')
const CACHE = path.join(ROOT, '.scratch/data/services-google.json')
const GOOGLE = process.env.GMAPS_URL || 'https://google-maps-proxy.checkleaked.cc'
const LANES = 10

const DEPARTMENTS = ['Artigas', 'Canelones', 'Cerro Largo', 'Colonia', 'Durazno', 'Flores', 'Florida', 'Lavalleja', 'Maldonado', 'Montevideo', 'Paysandú', 'Río Negro', 'Rivera', 'Rocha', 'Salto', 'San José', 'Soriano', 'Tacuarembó', 'Treinta y Tres']
const fold = text => (text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const departmentOf = text => DEPARTMENTS.find(name => fold(name) === fold(text)) ?? null

/** «2411 4455 – 2418 2864 · Cel. 096 469 992» → cada número, con sus ocho cifras. */
export function phonesOf(raw) {
  const found = []
  for (const part of (raw ?? '').replace(/\bint(?:erno)?\.? ?\d+/gi, '').split(/[·/–—|;,]| - |\bo\b|\by\b|\btel|\bcel/i)) {
    let digits = part.replace(/\D/g, '').replace(/^00598|^598(?=\d{8})/, '').replace(/^0/, '')
    // Dos pegados con un guión: «2487-6895-2487-1200».
    while (digits.length >= 8) {
      found.push(digits.slice(0, 8))
      digits = digits.slice(8).replace(/^0/, '')
    }
  }
  return [...new Set(found.filter(number => /^(?:9\d|2\d|4\d)/.test(number)))]
}

const STREET_NOISE = new Set('av avda avenida bvar bv bulevar boulevard gral general dr doctor doctora calle esq esquina entre y e de del la las los el km kilometro ruta rta r casi no nro n s sn jose juan'.split(' '))
const NAME_NOISE = new Set('taller talleres automotora automotores automotriz automoviles autos auto motors motor mecanica mecanico servicio servicios service oficial autorizado centro casa central sa s a srl ltda sas y e de del la las los el chapa pintura concesionario concesionaria repuestos uruguay car'.split(' '))
const words = (text, noise) => fold(text?.replace(/['´`’]/g, '')).split(' ').filter(word => word.length > 2 && !noise.has(word))
/** El número de puerta: ni el de la ruta ni el kilómetro. */
const doorOf = address =>
  /(?<!\b(?:ruta|rta|r) ?)\b(\d{2,5})\b(?! ?(?:de|km))/.exec(fold((address ?? '').replace(/\bkm\.? ?\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)? ?km\b(?!\.? ?\d)/gi, ' ')))?.[1] ?? null
const common = (a, b) => a.filter(word => b.includes(word))

let cache = {}
try {
  cache = JSON.parse(fs.readFileSync(CACHE, 'utf8'))
} catch {}
async function google(endpoint, params) {
  const key = `${endpoint}?${new URLSearchParams({ language: 'es', ...params })}`
  if (cache[key]) return cache[key]
  for (let attempt = 0; attempt < 3; attempt++) {
    const answer = await fetch(`${GOOGLE}/${key}`, { signal: AbortSignal.timeout(20_000) }).then(r => r.json()).catch(() => null)
    const data = answer?.data ?? answer
    if (/^(OK|ZERO_RESULTS|NOT_FOUND)$/.test(data?.status)) return (cache[key] = data)
  }
  throw new Error(`Google no contestó ${key}`)
}

/** Misma puerta, otro negocio: mirados uno por uno. */
const ANOTHER_BUSINESS = new Set(['eco taller', 'taller eduardo serrano servicio oficial'])
const inDepartment = (place, department) => {
  const code = place.plus_code?.compound_code ?? place.formatted_address ?? ''
  const text = fold(`${code} ${place.formatted_address ?? ''}`)
  return /uruguay/.test(text) && text.includes(fold(department))
}
const departmentIn = place => DEPARTMENTS.find(name => inDepartment(place, `departamento de ${name}`)) ?? DEPARTMENTS.find(name => inDepartment(place, name))
const isPremises = types => types?.some(type => /^(?:car_repair|car_dealer|store|establishment|gas_station|car_wash|finance)$/.test(type))

async function resolvePlace(point) {
  const { name, address, locality, department } = point
  const phones = phonesOf(point.phone)
  const where = [locality && fold(locality) !== fold(department) ? locality : null, department, 'Uruguay'].filter(Boolean).join(', ')
  const queries = [[name, address, where], [address && `taller ${address}`, where], [name, where]].map(parts => parts.filter(Boolean).join(', '))
  const seen = new Map()
  for (const query of new Set(queries)) {
    const { results = [] } = await google('textSearch', { query })
    for (const place of results.slice(0, 6)) if (!seen.has(place.place_id) && isPremises(place.types) && inDepartment(place, 'uruguay')) seen.set(place.place_id, place)
  }
  const door = address && doorOf(address)
  const street = words(address, STREET_NOISE).filter(word => !/^\d+$/.test(word))
  const own = words(name, NAME_NOISE)
  const scored = []
  for (const place of seen.values()) {
    const at = place.formatted_address ?? ''
    const sameDoor = !!door && new RegExp(`\\b${door}\\b`).test(fold(at).replace(/\b\d{5}\b/, door.length === 5 ? '$&' : ''))
    const sameStreet = common(street, words(at, STREET_NOISE)).length > 0
    const sameName = common(own, words(place.name, NAME_NOISE)).length > 0
    const trade = place.types.some(type => /^car_(?:repair|dealer)$/.test(type))
    // El teléfono sólo está en la ficha: se pide por los que ya se parecen en algo.
    let samePhone = false
    if (phones.length && (sameName || sameStreet || sameDoor)) {
      const { result } = await google('placeDetails', { place_id: place.place_id, fields: 'international_phone_number,business_status' })
      samePhone = phonesOf(result?.international_phone_number).some(number => phones.includes(number))
    }
    const score = (samePhone ? 4 : 0) + (sameDoor && sameStreet ? 3 : 0) + (sameName ? 1.5 : 0) + (trade ? 0.5 : 0) + (place.business_status === 'CLOSED_PERMANENTLY' ? -9 : 0)
    // La marca a veces lo agrupa en el departamento de al lado: ahí sólo vale el teléfono.
    const proven = (samePhone && (sameName || sameStreet || trade)) || (sameDoor && sameStreet && (sameName || trade) && inDepartment(place, department))
    if (proven && (samePhone || !ANOTHER_BUSINESS.has(fold(name)))) scored.push({ place, score, why: { samePhone, sameDoor: sameDoor && sameStreet, sameName } })
  }
  scored.sort((a, b) => b.score - a.score || (b.place.user_ratings_total ?? 0) - (a.place.user_ratings_total ?? 0))
  return scored[0] ?? null
}

/** Sin ficha, el punto de la calle: sólo si Google encuentra esa puerta o esa esquina en ese departamento. */
async function resolvePoint({ address, locality, department }) {
  if (!address) return null
  const { results = [] } = await google('geocode', { address: [address, locality, department, 'Uruguay'].filter(Boolean).join(', ') })
  const [found] = results
  if (!found || found.partial_match || !inDepartment(found, department)) return null
  const exact = found.types?.some(type => /^(?:street_address|premise|intersection|establishment)$/.test(type))
  return exact ? found.geometry.location : null
}

/** Los slugs del directorio de autos que no salen de pasar el nombre a minúsculas. */
const SLUGS = { 'zx auto': 'zxauto', 'great wall': 'gwm', 'great wall motor gwm': 'gwm' }
const brandSlug = name => SLUGS[fold(name)] ?? fold(name).replace(/ /g, '-')
const INITIALS = /^(?:ASSE|SRL|SAS|SA|BYD|BMW|GWM|JAC|MG|CSR|JP|OV|JL|[IVX]+)$/
/** «TALLER JUAN SUGO» y «automecanica lorenzo», como se escribe un nombre. */
function tidy(raw) {
  const text = raw.replace(/\s+/g, ' ').replace(/[\s.,|-]+$/, '').trim()
  if (text !== text.toUpperCase() || !/\p{Lu}{4}/u.test(text)) return text
  return text.replace(/\p{L}[\p{L}']*/gu, (word, at) => (INITIALS.test(word) ? word : at && /^(?:de|del|y|e|la|las|los|el|en|esq|casi|entre)$/i.test(word) ? word.toLowerCase() : word[0] + word.slice(1).toLowerCase()))
}
const pretty = number => (number.startsWith('9') ? `0${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5)}` : `${number.slice(0, 4)} ${number.slice(4)}`)
/** «Florida 1234, 11100 Montevideo, Departamento de Montevideo, Uruguay» → la calle y la localidad. */
function googleAddress(formatted) {
  const parts = formatted.split(', ').filter(part => !/^(?:Uruguay|Departamento de .*)$/.test(part))
  const city = parts.findIndex(part => /^\d{5} /.test(part))
  const locality = city >= 0 ? parts[city].slice(6) : null
  const street = (city >= 0 ? parts.slice(0, city) : parts.slice(0, 1)).join(', ')
  // Google a veces sólo tiene el código del mapa, un enlace o la calle sin número: ahí dice más lo que escribió la marca.
  const usable = /\p{L}{4}/u.test(street) && !/^\w{4}\+|https?:/.test(street) && (doorOf(street) || /\bkm\b/i.test(street))
  return { street: usable ? street : null, locality: placeName(locality) }
}
/** Una localidad, y no un pedazo de dirección. */
function placeName(raw) {
  const name = raw?.split(',')[0].replace(/^(?:Ejido de|Departamento de) /, '').trim()
  return name && !/\d|\bentre\b|Seregni/i.test(name) ? name : null
}
/** La dirección como la escribe la marca, sin repetir la ciudad ni el país. */
function ownAddress({ address, locality, department }) {
  if (!address) return null
  const known = [locality, department, 'Uruguay'].map(fold)
  const parts = tidy(address.replace(/\s*\(([^)]*)\)\s*$/, (whole, inside) => (inside.split(/ ?- ?/).every(part => known.includes(fold(part))) ? '' : whole))).split(/, ?/)
  while (parts.length > 1 && known.includes(fold(parts.at(-1)).replace(/^\d{5} /, ''))) parts.pop()
  return parts.join(', ').replace(/\.$/, '')
}

const UA = 'Mozilla/5.0 (compatible; CambioUruguayBot/1.0; +https://cambio-uruguay.com/acerca)'
/** El texto de una página en una línea, igual que `flat` de classes/negocios/officialCheck.ts. */
const flat = body =>
  ` ${fold(
    body
      .replace(/\\u([0-9a-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&([aeioun])(?:acute|tilde);/gi, '$1')
      .replace(/&(?:nbsp|deg|ordm);/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\\[nrt]|<[^>]*>/g, ' ')
  )} `
/** Las páginas que contestan sin navegador, para saber a cuáles se les puede volver a preguntar cada semana. */
async function readPages(urls) {
  const pages = new Map()
  await Promise.all(
    urls.map(async url => {
      const body = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25_000) })
        .then(answer => (answer.ok ? answer.text() : null))
        .catch(() => null)
      pages.set(url, body && flat(body))
    })
  )
  return pages
}
const worksOf = list => {
  const works = new Set(list.flatMap(work => (work === 'ambos' ? ['mecanica', 'chapa'] : work ? [work] : [])))
  return works.size === 2 ? 'ambos' : ([...works][0] ?? null)
}

const within = (a, b) => a.length > 0 && b.length > 0 && (a.every(word => b.includes(word)) || b.every(word => a.includes(word)))
const sharesPhone = (a, b) => a.phones.some(phone => b.phones.includes(phone))

/** Los puntos de todas las marcas, uno por local. */
function mergePoints(rows) {
  const groups = []
  // Sin ficha, es el local de ese departamento con el mismo nombre y además el teléfono, la calle o ninguna dirección.
  const namesake = (row, group) =>
    group.some(other => other.department === row.department && within(other.own, row.own) && (sharesPhone(other, row) || common(other.street, row.street).length > 0 || !row.address || !other.address))
  const sameShop = (a, b) =>
    a.placeId || b.placeId
      ? a.placeId === b.placeId || (!!a.door && a.door === b.door && a.department === b.department && within(a.own, b.own) && common(a.street, b.street).length > 0)
      : a.department === b.department &&
        ((sharesPhone(a, b) && (!a.door || !b.door || a.door === b.door)) ||
          (!!a.door && a.door === b.door && common(a.street, b.street).length > 0))
  for (const row of [...rows].sort((a, b) => Number(!!b.placeId) - Number(!!a.placeId))) {
    // Una fila puede mostrar que dos grupos son el mismo local: se unen.
    const [same, ...also] = groups.filter(one => one.some(other => sameShop(other, row)))
    for (const other of also) same.push(...groups.splice(groups.indexOf(other), 1)[0])
    const namesakes = same || row.placeId ? [] : groups.filter(one => namesake(row, one))
    const group = same ?? (namesakes.length === 1 ? namesakes[0] : null)
    if (group) group.push(row)
    else groups.push([row])
  }
  return groups
}

async function main() {
  const files = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
  const research = files.flatMap(file => JSON.parse(fs.readFileSync(file, 'utf8')))
  const jobs = research.flatMap(brand => brand.points.filter(point => point.service === 'yes').map(point => ({ brand, point: { ...point, department: departmentOf(point.department) } })))
  const lost = jobs.filter(({ point }) => !point.department)
  if (lost.length) console.log('sin departamento:', lost.map(({ brand, point }) => `${brand.brand}: ${point.name}`))
  // El mismo local en varias marcas se busca una vez.
  const keyOf = ({ name, address, department }) => `${fold(name)}|${fold(address)}|${department}`
  const unique = new Map(jobs.filter(({ point }) => point.department).map(({ point }) => [keyOf(point), point]))
  const resolved = new Map()
  const queue = [...unique.entries()]
  await Promise.all(Array.from({ length: LANES }, async () => {
    while (queue.length) {
      const [key, point] = queue.shift()
      const match = await resolvePlace(point)
      resolved.set(key, { match, point: match ? null : await resolvePoint(point) })
    }
  }))
  fs.mkdirSync(path.dirname(CACHE), { recursive: true })
  fs.writeFileSync(CACHE, JSON.stringify(cache))
  const rows = jobs.filter(({ point }) => point.department).map(({ brand, point }) => {
    const { match, point: at } = resolved.get(keyOf(point))
    const place = match?.place
    return {
      brand: brandSlug(brand.brand),
      name: point.name,
      address: point.address,
      locality: point.locality,
      department: (place && departmentIn(place)) ?? point.department,
      phones: phonesOf(point.phone),
      door: doorOf(point.address),
      street: words(point.address, STREET_NOISE).filter(word => !/^\d+$/.test(word)),
      own: words(point.name, NAME_NOISE),
      work: point.work ?? null,
      url: point.dataUrl && !point.plainHttp ? point.dataUrl : point.sourceUrl,
      page: point.sourceUrl,
      placeId: place?.place_id ?? null,
      google: place ? { name: place.name, ...googleAddress(place.formatted_address), lat: place.geometry.location.lat, lng: place.geometry.location.lng } : null,
      at,
      why: match?.why ?? null,
    }
  })
  fs.writeFileSync(path.join(ROOT, '.scratch/data/services-resueltos.json'), JSON.stringify(rows, null, 1))

  const before = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { brands: [], points: [] }
  const fresh = new Set(research.map(brand => brandSlug(brand.brand)))
  const ids = new Map(before.points.flatMap(point => [point.placeId && [point.placeId, point.id], ...point.brands.map(one => [`${one.brand}|${fold(one.written)}`, point.id])].filter(Boolean)))
  const reserved = new Set(before.points.map(point => point.id))
  const taken = new Set()
  const round = value => Math.round(value * 1e6) / 1e6
  const points = mergePoints(rows).map(group => {
    const named = group.find(row => row.google) ?? group.find(row => row.at) ?? group[0]
    const { google: listed } = named
    // «Nissan Car One - Taller» atiende también otras marcas: el nombre no lleva la de una.
    const several = new Set(group.map(row => row.brand)).size > 1
    const name = tidy(listed?.name ?? named.name).replace(/^Nissan (?=Car One)/, whole => (several ? '' : whole))
    const address = listed?.street ?? ownAddress(named)
    // El de antes, salvo que otro local de esta corrida ya se lo haya quedado.
    const known = [named.placeId && ids.get(named.placeId), ...group.map(row => ids.get(`${row.brand}|${fold(row.address ?? row.name)}`))].find(id => id && !taken.has(id))
    const base = fold(`${name} ${listed?.locality ?? placeName(named.locality) ?? named.department}`).replace(/ /g, '-').slice(0, 70)
    let id = known ?? base
    for (let copy = 2; !known && (taken.has(id) || reserved.has(id)); copy++) id = `${base}-${copy}`
    taken.add(id)
    const at = listed ?? named.at
    return {
      id,
      name,
      address,
      locality: listed?.locality ?? placeName(named.locality && tidy(named.locality)),
      department: named.department,
      lat: at ? round(at.lat) : null,
      lng: at ? round(at.lng) : null,
      placeId: named.placeId,
      phones: [...new Set(group.flatMap(row => row.phones))].slice(0, 3).map(pretty),
      brands: [...new Set(group.map(row => row.brand))].map(brand => {
        const own = group.filter(row => row.brand === brand)
        return { brand, work: worksOf(own.map(row => row.work)), url: own[0].page, data: own[0].url === own[0].page ? null : own[0].url, written: (own[0].address ?? own[0].name).trim(), short: ownAddress(own[0])?.split(/ [–-] |,/)[0] }
      }),
    }
  })
  const sources = points.flatMap(point => point.brands)
  const pages = await readPages([...new Set(sources.map(one => one.data ?? one.url))])
  for (const one of sources) {
    const page = pages.get(one.data ?? one.url)
    const found = [one.written, one.short].find(text => text && page?.includes(` ${fold(text)} `))
    delete one.short
    one.plain = !!found
    if (found) one.written = found
  }
  const undated = research.filter(brand => !/^\d{4}-\d{2}-\d{2}$/.test(brand.readAt ?? ''))
  if (undated.length) throw new Error(`falta readAt (AAAA-MM-DD, el día en que se leyó) en: ${undated.map(brand => brand.brand).join(', ')}`)
  // Lo que ya estaba de las marcas que no se relevaron ahora.
  for (const point of before.points) {
    const kept = point.brands.filter(one => !fresh.has(one.brand))
    if (!kept.length) continue
    const same = points.find(one => one.id === point.id)
    if (same) same.brands.push(...kept)
    else points.push({ ...point, brands: kept })
  }
  const brands = [
    ...before.brands.filter(brand => !fresh.has(brand.slug)),
    ...research.map(brand => ({ slug: brandSlug(brand.brand), name: brand.brand, site: brand.officialSite ?? null, booking: brand.bookingUrl ?? null, readAt: brand.readAt })),
    // Sin lista pública queda sólo la que tiene dónde pedir hora.
  ].filter(brand => brand.booking || points.some(point => point.brands.some(one => one.brand === brand.slug)))
  points.sort((a, b) => a.id.localeCompare(b.id))
  brands.sort((a, b) => a.slug.localeCompare(b.slug))
  if (process.argv.includes('--write')) {
    fs.mkdirSync(path.dirname(OUT), { recursive: true })
    fs.writeFileSync(OUT, `{\n"brands": [\n${brands.map(one => JSON.stringify(one)).join(',\n')}\n],\n"points": [\n${points.map(one => JSON.stringify(one)).join(',\n')}\n]\n}\n`)
  }
  if (process.argv.includes('--write')) {
    const paged = brands.filter(brand => points.some(point => point.brands.some(one => one.brand === brand.slug)))
    fs.writeFileSync(PAGES, `[\n${paged.map(({ slug, name }) => `  ${JSON.stringify({ slug, name }).replace(/[{}]/g, ' $& ').replace(/":/g, '": ').replace(/,"/g, ', "').trim()}`).join(',\n')}\n]\n`)
  }
  console.log(`${brands.length} marcas, ${points.length} locales: ${points.filter(one => one.placeId).length} con ficha, ${points.filter(one => !one.placeId && one.lat !== null).length} sólo con el punto`)
  for (const brand of brands) {
    const own = points.flatMap(point => point.brands.filter(one => one.brand === brand.slug))
    const plain = own.filter(one => one.plain).length
    if (plain < own.length) console.log(`  ${brand.slug}: ${plain} de ${own.length} se pueden volver a leer solos${plain ? `; no: ${own.filter(one => !one.plain).map(one => one.written).join(' / ')}` : ''}`)
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
