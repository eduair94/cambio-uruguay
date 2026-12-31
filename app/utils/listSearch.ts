// La búsqueda de un directorio que el servidor tiene entero en memoria: texto libre, filtros de varias
// opciones y cuántos quedan en cada una. Puro; lo usan residenciales y negocios.
import { foldSearchText } from './bankosSearch'
import { distanceKm } from './branches'
import { multiFilterLabel, multiFilterList } from './multiFilter'

export interface ListOption {
  value: string
  label: string
  count: number
}
/** Un filtro como lo dibuja `<DirectoryFilterFields>`. */
export interface DirectoryFilterField {
  key: string
  label: string
  hint?: string
  /** Qué se escribe en un campo largo, que también busca. */
  example?: string
}
export type ListFacets<Key extends string> = Record<Key, ListOption[]>

export interface ListFilter<Entry, Key extends string> {
  key: Key
  /** Todo lo elegido a la vez («jardín» y «enfermería»), en vez de una cosa o la otra. */
  all?: boolean
  valuesOf: (entry: Entry) => { value: string; label: string }[]
  /** El orden de las opciones; sin él, de la A a la Z. */
  order?: readonly string[]
  /** El nombre de una opción elegida, aunque nadie la tenga. */
  labelOf?: (value: string) => string | undefined
}
type Chosen<Key extends string> = Readonly<Record<Key, string>> & { readonly q: string }

export function searchList<Entry, Key extends string>(
  entries: readonly Entry[],
  filters: readonly ListFilter<Entry, Key>[],
  query: Chosen<Key>,
  textOf: (entry: Entry) => string
): { found: Entry[]; facets: () => ListFacets<Key> } {
  const words = foldSearchText(query.q).split(' ').filter(Boolean)
  const named = (entry: Entry) => {
    const text = foldSearchText(textOf(entry))
    return words.every(word => text.includes(word))
  }
  const rows = (words.length ? entries.filter(named) : entries).map(entry => ({
    entry,
    values: new Map(filters.map(filter => [filter.key, filter.valuesOf(entry)])),
  }))
  type Row = (typeof rows)[number]
  const chosen = filters
    .filter(({ key }) => query[key])
    .map(({ key, all }) => ({ key, all, wanted: multiFilterList(query[key]) }))
  const passes = (row: Row, except?: Key): boolean =>
    chosen.every(({ key, all, wanted }) => {
      if (key === except) return true
      const has = (value: string) => row.values.get(key)!.some(item => item.value === value)
      return all ? wanted.every(has) : wanted.some(has)
    })

  const optionsOf = ({ key, all, order, labelOf, valuesOf }: ListFilter<Entry, Key>) => {
    const options = new Map<string, ListOption>()
    // Lo elegido se sigue ofreciendo aunque otro filtro lo deje en cero: si no, no se podría sacar.
    for (const value of multiFilterList(query[key])) {
      const label =
        labelOf?.(value) ?? entries.flatMap(valuesOf).find(item => item.value === value)?.label
      if (label) options.set(value, { value, label, count: 0 })
    }
    for (const row of rows) {
      // Los que se suman cuentan cuántos quedan si además se elige ése.
      if (!passes(row, all ? undefined : key)) continue
      for (const item of row.values.get(key)!) {
        const option = options.get(item.value) ?? { ...item, count: 0 }
        option.count++
        options.set(item.value, option)
      }
    }
    return [...options.values()].sort((a, b) =>
      order ? order.indexOf(a.value) - order.indexOf(b.value) : a.label.localeCompare(b.label, 'es')
    )
  }

  return {
    found: rows.filter(row => passes(row)).map(row => row.entry),
    facets: () =>
      Object.fromEntries(filters.map(filter => [filter.key, optionsOf(filter)])) as ListFacets<Key>,
  }
}

export interface ListChip<Key extends string> {
  key: string
  label: string
  keys: ('q' | Key)[]
}
/** Los filtros puestos, cada uno con su nombre: «Pocitos o Buceo», «Limpieza + Implantes». */
export function listChips<Key extends string>(
  filters: readonly { key: Key; all?: boolean }[],
  query: Chosen<Key>,
  facets: ListFacets<Key>
): ListChip<Key>[] {
  const chips: ListChip<Key>[] = query.q ? [{ key: 'q', label: `«${query.q}»`, keys: ['q'] }] : []
  for (const { key, all } of filters) {
    if (!query[key]) continue
    const name = (value: string) =>
      facets[key].find(option => option.value === value)?.label ?? value
    chips.push({
      key,
      label: all
        ? multiFilterList(query[key]).map(name).join(' + ')
        : multiFilterLabel(query[key], name),
      keys: [key],
    })
  }
  return chips
}

/** Los más cercanos a un punto, en línea recta. */
export function nearestTo<Entry extends { lat: number; lng: number }>(
  entries: readonly Entry[],
  from: { lat: number; lng: number },
  limit: number
): { entry: Entry; km: number }[] {
  return entries
    .map(entry => ({ entry, km: distanceKm(from.lat, from.lng, entry.lat, entry.lng) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit)
}
