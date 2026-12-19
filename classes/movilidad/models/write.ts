// La escritura del catálogo de modelos: un upsert por slug con la serie diaria mezclada.
//
// Un modelo que deja de verse NO se borra: conserva su documento con su `lastSeen` viejo, y la API
// deja de servirlo a los 7 días (`MONOPATIN_MODEL_STALE_DAYS` en app/utils/monopatinModelos.ts). Así
// un aviso que vuelve no le cambia la URL a nadie y una corrida mala no tumba páginas.
//
// Pero mientras tanto queda RETIRADO (revisión final, 4/11): sin esto, un modelo cuya clave cambió
// (llegó la ficha de "Enxuta 45 Meenx552n" y pasó a `enxuta-meenx552n`) seguía 7 días en la tabla del
// hub, en el sitemap y como "Comparalo con" de su propio gemelo, con precios viejos.
import { mergeHistory, type ModelHistoryPoint, type MovilidadModelDoc } from "./build";

/**
 * Los modelos frescos que esta corrida no armó: fuera de la tabla, del sitemap y de los hermanos.
 * `scope` acota a una categoría (`modelCategoryFilter`, category.ts): desde el 4/11/2026 la colección
 * tiene monopatines y bicicletas, y la vuelta de una no puede retirar los de la otra.
 */
export function modelsRetireWrite(builtSlugs: string[], freshFloor: string, scope: Record<string, unknown> = {}) {
  return {
    updateMany: {
      filter: { ...scope, slug: { $nin: builtSlugs }, retired: { $ne: true }, lastSeen: { $gte: freshFloor } },
      update: { $set: { retired: true, indexable: false } },
    },
  };
}

export function modelsWrites(models: MovilidadModelDoc[], prevHistory: Map<string, ModelHistoryPoint[]>) {
  return models.map((model) => ({
    updateOne: {
      filter: { slug: model.slug },
      update: { $set: { ...model, history: mergeHistory(prevHistory.get(model.slug), model) } },
      upsert: true,
    },
  }));
}

/**
 * Los modelos que esta corrida arma con UN solo aviso no se publican, pero si su página ya existe
 * (retirada por `modelsRetireWrite`) se le refrescan los avisos, las bandas y la ficha con lo que queda
 * (19/12/2026): sin esto, un aviso que dejaba de pertenecer al modelo seguía 7 días en su ficha de
 * consenso — la Snake F500 decía 25 km por la ficha de otra bici. Nunca crea un documento y no toca
 * `lastSeen`, `firstSeen` ni la serie: la página sigue venciendo a los 7 días de la última vez que el
 * modelo se publicó.
 */
export function modelsRetiredRefreshWrites(singles: MovilidadModelDoc[], scope: Record<string, unknown> = {}) {
  return singles.map(({ lastSeen: _lastSeen, firstSeen: _firstSeen, history: _history, ...doc }) => ({
    updateOne: {
      filter: { ...scope, slug: doc.slug, retired: true },
      update: { $set: { ...doc, retired: true, indexable: false } },
    },
  }));
}
