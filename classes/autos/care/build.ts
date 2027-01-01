// Lo que hay que saber de cada modelo antes de comprarlo: campañas de retiro, service y correa. Un
// documento por modelo en `carcares` (pública), que la ficha y la página del modelo leen tal cual.
import { RECALLS_BASE, isCarRecall, recallModels, type CareModel, type RecallNotice } from "./recalls";
import { ELECTRIC_UMBRELLA_MODELS, type CareElectric } from "./electric";
import type { CareOfficial } from "./official";
import type { CareService } from "./services";

export interface CarRecall {
  title: string;
  url: string;
  publishedAt: string | null;
  failure: string | null;
  defect: string | null;
  units: number | null;
  yearFrom: number | null;
  yearTo: number | null;
}

export interface CarCareRecord {
  marketSlug: string;
  brand: string;
  model: string;
  updatedAt: string;
  /** El service estándar de un taller independiente, cada 10.000 km. */
  service: CareService | null;
  /** Cambio de correa de distribución, en los modelos que el taller la ofrece. */
  belt: CareService | null;
  /** Batería y autonomía homologadas de sus versiones eléctricas (URSEA). */
  electric: CareElectric | null;
  /** La lista de service del representante por kilómetro, en dólares (Peugeot, Opel, BYD). */
  official: CareOfficial | null;
  recalls: CarRecall[];
}

/** «Alerta/Recall Automóvil Nissan modelos Versa N18…» dicho sin el rótulo de la lista. */
export const recallTitle = (title: string): string =>
  title.replace(/^(?:Alerta\s*\/?\s*Recall\s*\/?|Campaña de (?:Alerta|Recall))[\s\-–,:]*/i, "").replace(/\s+/g, " ").trim();

const publicRecall = (notice: RecallNotice): CarRecall => ({
  title: recallTitle(notice.title),
  url: `${RECALLS_BASE}${notice.path}`,
  publishedAt: notice.publishedAt,
  failure: notice.failure,
  defect: notice.defect,
  units: notice.units,
  yearFrom: notice.yearFrom,
  yearTo: notice.yearTo,
});

export function buildCareRecords(
  models: readonly CareModel[],
  notices: readonly RecallNotice[],
  sources: {
    pack: ReadonlyMap<string, CareService>;
    belt: ReadonlyMap<string, CareService>;
    electric: ReadonlyMap<string, CareElectric>;
    official: ReadonlyMap<string, CareOfficial>;
  },
  updatedAt: string,
  /** Modelos eléctricos con pocos avisos: entran sólo con su batería y su autonomía. */
  electricOnly: readonly CareModel[] = [],
): CarCareRecord[] {
  const recalls = new Map<string, RecallNotice[]>();
  for (const notice of notices.filter(isCarRecall))
    for (const slug of recallModels(notice, models)) recalls.set(slug, [...(recalls.get(slug) ?? []), notice]);
  const known = new Set(models.map(model => model.marketSlug));
  return [...models, ...electricOnly.filter(model => !known.has(model.marketSlug))]
    .map(model => ({
      ...model,
      updatedAt,
      service: sources.pack.get(model.marketSlug) ?? null,
      belt: sources.belt.get(model.marketSlug) ?? null,
      // Acá y no al leer: URSEA se relee los domingos y los demás días viene lo guardado.
      electric: ELECTRIC_UMBRELLA_MODELS.has(model.marketSlug) ? null : sources.electric.get(model.marketSlug) ?? null,
      official: sources.official.get(model.marketSlug) ?? null,
      recalls: (recalls.get(model.marketSlug) ?? [])
        .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
        .map(publicRecall),
    }))
    .filter(record => record.service || record.belt || record.electric || record.official || record.recalls.length);
}
