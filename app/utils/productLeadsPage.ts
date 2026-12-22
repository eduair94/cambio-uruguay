import type { PageSeo } from './pageSeo'
import { LEAD_DESK_PATH } from './propertyLeads'

/** /contactos-productos-uruguay: the desk itself is components/LeadDesk.vue. */
export const PRODUCT_LEADS_PAGE: PageSeo = {
  path: LEAD_DESK_PATH.productos,
  type: 'website',
  title: 'Contactos de vendedores de productos en Uruguay',
  crumb: 'Contactos de productos',
  description:
    'Teléfonos de quienes venden motos, computadoras y artículos para la casa en Uruguay, por rubro, zona y precio. Con el plan Completo se ven enteros.',
  graph: [
    {
      '@type': 'Dataset',
      name: 'Contactos de vendedores de productos en Uruguay',
      description:
        'Teléfonos que los vendedores escribieron en sus avisos públicos de motos, computadoras, artículos para la casa y otros productos en Uruguay, por rubro, estado, lugar y precio.',
      spatialCoverage: 'Uruguay',
      isAccessibleForFree: true,
      creator: { '@type': 'Organization', name: 'Cambio Uruguay' },
    },
  ],
}
