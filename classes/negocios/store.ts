// Dónde guarda el job. `Store` es lo único que `run.ts` conoce de la base: los tests usan `memoryStore`.
import { BusinessDirectoryModel, BusinessMetaModel, BusinessPlaceModel, DentalPriceCheckModel, OfficialServiceCheckModel } from "../models/BusinessDirectory";
import type { DentalCheckDoc } from "./dentalCheck";
import type { OfficialCheckDoc } from "./officialCheck";
import type { BusinessMeta, BusinessPlace, NegociosSnapshot, RubroState } from "./types";

export const blankState = (): RubroState => ({ sweptAt: null, sweptFrom: null, found: 0, startedAt: null, state: null, plan: [], thin: null });

export interface Store {
  state(rubro: string): Promise<RubroState>;
  saveState(rubro: string, state: RubroState): Promise<void>;
  places(rubro: string): Promise<BusinessPlace[]>;
  savePlaces(places: readonly BusinessPlace[]): Promise<void>;
  /** Anota uno más y dice si entra en el tope. Se anota ANTES de pedir: lo que se cae también se paga. */
  take(counter: `readings.${string}`, max: number): Promise<boolean>;
  publish(snapshot: NegociosSnapshot): Promise<void>;
  /** La última revisión de los precios de dentista cargados a mano (dentalCheck.ts). */
  dentalCheck(): Promise<DentalCheckDoc | null>;
  saveDentalCheck(doc: DentalCheckDoc): Promise<void>;
  /** La última revisión de los services oficiales de cada marca (officialCheck.ts). */
  officialCheck(): Promise<OfficialCheckDoc | null>;
  saveOfficialCheck(doc: OfficialCheckDoc): Promise<void>;
}

const KEY = "uy";

/**
 * Los `BusinessMeta` que sobran. Tres altas a la vez el día que nació la colección dejaron tres con la misma clave, y así
 * Mongo no crea el índice único. Se queda el que lleva los barridos; si otro también lleva algo, que lo mire una persona.
 */
export function spareMetas<T extends Pick<BusinessMeta, "rubros" | "readings">>(metas: readonly T[]): T[] {
  const working = metas.filter(({ rubros, readings }) => Object.keys({ ...rubros, ...readings }).length);
  if (working.length > 1) throw new Error(`businessmetas tiene ${working.length} documentos en uso con la misma clave`);
  const keep = working[0] ?? metas[0];
  return metas.filter(meta => meta !== keep);
}

/** Antes de contar nada: sin el índice único, los barridos y las lecturas del día se pueden repartir entre dos documentos. */
export async function prepareStore(): Promise<void> {
  const spare = spareMetas(await BusinessMetaModel.find({ key: KEY }).lean<(BusinessMeta & { _id: unknown })[]>().exec());
  if (spare.length) await BusinessMetaModel.deleteMany({ _id: { $in: spare.map(meta => meta._id) } });
  await Promise.all([BusinessPlaceModel.createIndexes(), BusinessMetaModel.createIndexes()]);
}

export const mongoStore: Store = {
  async state(rubro) {
    const meta = await BusinessMetaModel.findOne({ key: KEY })
      .select({ [`rubros.${rubro}`]: 1 })
      .lean<BusinessMeta>()
      .exec();
    return { ...blankState(), ...meta?.rubros?.[rubro] };
  },
  async saveState(rubro, state) {
    await BusinessMetaModel.updateOne({ key: KEY }, { $set: { [`rubros.${rubro}`]: state } }, { upsert: true });
  },
  places: rubro => BusinessPlaceModel.find({ rubro }).select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).lean<BusinessPlace[]>().exec(),
  async savePlaces(places) {
    if (!places.length) return;
    await BusinessPlaceModel.bulkWrite(
      places.map(place => ({ updateOne: { filter: { rubro: place.rubro, placeId: place.placeId }, update: { $set: place }, upsert: true } })),
      { ordered: false }
    );
  },
  async take(counter, max) {
    const meta = await BusinessMetaModel.findOneAndUpdate({ key: KEY }, { $inc: { [counter]: 1 } }, { upsert: true, returnDocument: "after" })
      .select({ readings: 1 })
      .lean()
      .exec();
    const value = counter.split(".").reduce<any>((node, part) => node?.[part], meta);
    return Number(value) <= max;
  },
  async publish(snapshot) {
    await BusinessDirectoryModel.updateOne({ key: snapshot.key }, { $set: snapshot }, { upsert: true });
  },
  dentalCheck: () => DentalPriceCheckModel.findOne({ key: KEY }).lean<DentalCheckDoc>().exec(),
  async saveDentalCheck(doc) {
    await DentalPriceCheckModel.updateOne({ key: KEY }, { $set: doc }, { upsert: true });
  },
  officialCheck: () => OfficialServiceCheckModel.findOne({ key: KEY }).lean<OfficialCheckDoc>().exec(),
  async saveOfficialCheck(doc) {
    await OfficialServiceCheckModel.updateOne({ key: KEY }, { $set: doc }, { upsert: true });
  },
};

/** El mismo contrato en memoria, para `--dry-run` y los tests. */
export function memoryStore(
  seed: readonly BusinessPlace[] = []
): Store & { published: Map<string, NegociosSnapshot>; saved: Map<string, BusinessPlace>; counters: Map<string, number> } {
  const saved = new Map(seed.map(place => [`${place.rubro} ${place.placeId}`, place]));
  const states = new Map<string, RubroState>();
  const counters = new Map<string, number>();
  const published = new Map<string, NegociosSnapshot>();
  let checked: DentalCheckDoc | null = null;
  let official: OfficialCheckDoc | null = null;
  return {
    saved,
    counters,
    published,
    state: async rubro => structuredClone(states.get(rubro) ?? blankState()),
    saveState: async (rubro, state) => void states.set(rubro, structuredClone(state)),
    places: async rubro => [...saved.values()].filter(place => place.rubro === rubro).map(place => structuredClone(place)),
    savePlaces: async places => places.forEach(place => saved.set(`${place.rubro} ${place.placeId}`, structuredClone(place))),
    async take(counter, max) {
      counters.set(counter, (counters.get(counter) ?? 0) + 1);
      return counters.get(counter)! <= max;
    },
    publish: async snapshot => void published.set(snapshot.key, structuredClone(snapshot)),
    dentalCheck: async () => structuredClone(checked),
    saveDentalCheck: async doc => void (checked = structuredClone(doc)),
    officialCheck: async () => structuredClone(official),
    saveOfficialCheck: async doc => void (official = structuredClone(doc)),
  };
}
