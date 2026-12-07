/**
 * The breadcrumb every page of the rental family opens with: «Inicio / Alquileres en Uruguay / …».
 *
 * Before the site audit of 2026-12-04 each page wrote its own root — «Todo Uruguay / Directorios»,
 * «Inicio / Alquileres», «Cambio Uruguay / Análisis», a bare «Inicio» — and four pages had none, so
 * moving between siblings read like moving between sites. One function, one root.
 */
export const RENTALS_HUB_PATH = '/alquileres-uruguay'

export interface RentalCrumb {
  title: string
  /** Absent on the current page, the last crumb. */
  to?: string
}

export interface RentalCrumbItem {
  title: string
  to?: string
  disabled?: boolean
}

export function rentalFamilyCrumbs(
  labels: { home: string; hub: string },
  localePath: (path: string) => string,
  trail: readonly RentalCrumb[]
): RentalCrumbItem[] {
  const items: RentalCrumbItem[] = [
    { title: labels.home, to: localePath('/') },
    { title: labels.hub, to: localePath(RENTALS_HUB_PATH) },
    ...trail.map(crumb => ({ title: crumb.title, ...(crumb.to ? { to: crumb.to } : {}) })),
  ]
  const last = items[items.length - 1]!
  items[items.length - 1] = { title: last.title, disabled: true }
  return items
}

/** The same crumbs as schema.org BreadcrumbList, so the visible trail and the JSON-LD agree. */
export function rentalCrumbsSchema(
  items: readonly RentalCrumbItem[],
  currentUrl: string,
  origin = 'https://cambio-uruguay.com'
) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.title,
      item: crumb.to ? `${origin}${crumb.to}` : currentUrl,
    })),
  }
}
