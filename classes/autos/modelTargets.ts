// Los modelos que leen los trabajos «por modelo» (repuestos, el modelo explicado, campañas y service):
// los del directorio de usados más los del catálogo 0 km, una fila por modelo con los avisos sumados.
// Sin los 0 km, un modelo recién llegado al país —que todavía no tiene usados— nunca entraba en la cola.
export interface CatalogModel {
  slug: string;
  brand: string;
  model: string;
  listings: number;
}

export interface CatalogModelTarget extends CatalogModel {
  /** Cuántos de esos avisos son de un 0 km. */
  newListings: number;
}

export function withNewCarModels(used: readonly CatalogModel[], fresh: readonly CatalogModel[]): CatalogModelTarget[] {
  const targets = new Map<string, CatalogModelTarget>();
  for (const { slug, brand, model, listings } of used) targets.set(slug, { slug, brand, model, listings, newListings: 0 });
  for (const { slug, brand, model, listings } of fresh) {
    // El nombre del usado manda: es el que ya usan los registros guardados de ese modelo.
    const known = targets.get(slug);
    targets.set(slug, { ...(known ?? { slug, brand, model }), listings: (known?.listings ?? 0) + listings, newListings: listings });
  }
  return [...targets.values()].filter(target => target.slug && target.brand && target.model);
}
