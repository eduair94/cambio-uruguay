import { carBrandSlug, type CarFacet } from './cars'

/**
 * Las opciones de un filtro sumadas entre los dos catálogos de autos (usados y 0 km), de la que tiene
 * más avisos a la que tiene menos. El nombre es el del primer catálogo que trae la opción.
 */
export function mergeCarFacets(sides: readonly (readonly CarFacet[])[]): CarFacet[] {
  const merged = new Map<string, CarFacet>()
  for (const facet of sides.flat()) {
    const found = merged.get(facet.slug)
    if (found) found.count += facet.count
    else merged.set(facet.slug, { ...facet })
  }
  return [...merged.values()].sort((a, b) => b.count - a.count || (a.slug < b.slug ? -1 : 1))
}

/** Las marcas con los nombres repetidos sumados en uno, que es lo que devuelve elegirla. */
export function mergeCarBrandFacets(facets: readonly CarFacet[]): CarFacet[] {
  const own = facets.filter(({ slug }) => carBrandSlug(slug) === slug)
  const aliases = facets.filter(({ slug }) => carBrandSlug(slug) !== slug)
  return mergeCarFacets([own, aliases.map(item => ({ ...item, slug: carBrandSlug(item.slug) }))])
}
