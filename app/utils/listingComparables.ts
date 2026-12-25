// Los avisos con los que se compara un precio: «Pide 55 % menos que la mediana de AMD Ryzen 5 5600X
// usada (6 avisos)» y cuáles son esos seis (pedido del dueño, 24/12/2026). La misma forma para todos
// los directorios que miden un precio contra una muestra; hoy computadoras y autos. La arman
// /api/computadoras/comparables y /api/cars/comparables, y la dibuja
// components/directory/ComparablesDialog.vue.

/** De dónde sale la lista de un aviso, para el botón de la vista rápida o de la ficha. */
export interface ComparablesSource {
  /** La ruta de la API que la contesta. */
  from: string
  /** Cuántos avisos son; null cuando hay una lista por pieza. */
  count: number | null
}

export interface ComparableAdvert {
  id: string
  title: string
  image: string | null
  /** Lo que pide, en la moneda del aviso. */
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  /** Dónde queda, o año y kilómetros: lo que lo hace comparable, en una línea. */
  facts: string
  sourceName: string
  /** La ficha propia, mientras el directorio lo publica. */
  to: string | null
  /** El aviso original. */
  href: string | null
  /** Sólo Facebook lo dice. */
  publishedAt: string | null
  lastSeen: string
  /** Es el mismo aviso que se está mirando: también cuenta en la mediana. */
  own: boolean
}

/** «Ver todos»: el directorio con los filtros de esa muestra. */
export interface ComparablesDirectory {
  path: string
  query: Record<string, string>
}

export interface ComparablesGroup {
  id: string
  label: string
  medianUsd: number
  n: number
  /** Del más barato al más caro. */
  items: ComparableAdvert[]
  /**
   * Los que hay publicados hoy con esos filtros. No es la muestra: ella guarda avisos que ya se
   * fueron y deja afuera precios fuera de rango. null si los filtros no encuentran al menos dos.
   */
  all?: (ComparablesDirectory & { total: number }) | null
}

export interface ComparablesResponse {
  /** Lo que pide el aviso que se mira. */
  priceUsd: number
  groups: ComparablesGroup[]
}
