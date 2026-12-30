/**
 * Llenar un grupo de `leaflet.markercluster` de una vez.
 *
 * `addLayer` recalcula los límites y redibuja TODOS los grupos con cada pin que entra. Con los
 * 4.000 pines del mapa de descuentos, elegir el nivel de una tarjeta congelaba la página: 7,6 a
 * 8,9 s por toque con CPU de teléfono, y una visita real con INP de 6,3 s que tocó 25 veces
 * creyendo que los botones no andaban (Clarity, 30/12/2026). `addLayers` hace ese trabajo una sola
 * vez, al final.
 */

/** Lo mínimo de `L.MarkerClusterGroup` que usa el mapa. */
export interface ClusterGroup<M> {
  clearLayers(): unknown
  addLayers(markers: M[]): unknown
}

/**
 * Sin carga por partes: `addLayers` con `chunkedLoading` termina en un `setTimeout`, y si la lista
 * cambia en el medio la tanda vieja sigue entrando en el grupo ya vaciado. Además el encuadre
 * inicial lee los límites del grupo apenas se llena.
 */
export const CLUSTER_LOADING = { chunkedLoading: false } as const

/** Reemplaza todo lo que hay en el grupo por `markers`. */
export function fillCluster<M>(cluster: ClusterGroup<M>, markers: M[]): void {
  cluster.clearLayers()
  cluster.addLayers(markers)
}
