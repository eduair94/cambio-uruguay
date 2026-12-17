// La página de UN local: qué declara, cuánto cobra contra la mediana del país y
// cómo queda contra los otros locales de su cadena y de su departamento.
//
// Módulo puro: las lecturas de Mongo viven en `store.ts` y acá sólo se arma la
// respuesta, para que la regla se pruebe sin base.
//
// Tres decisiones, las tres por la misma razón que el resto de `precios/`:
//   * el NIVEL de precios es el de la canasta emparejada (`rankedStores`) y sólo
//     existe para los locales calificados. A un local que declara menos del
//     70 % de la canasta no se le calcula otro nivel "parecido": se publica,
//     artículo por artículo, si está por debajo o por encima de la mediana, que
//     es una cuenta y no un índice;
//   * los vecinos de cadena y de departamento salen de la misma lista ordenada
//     que publica `/precios/basket`, así que el puesto de la página y el de la
//     tabla del hub son el mismo número;
//   * una fila `reject` no se muestra (nunca se guardó) y una `stale` se
//     muestra con su fecha pero no cuenta como "precio vigente".
import { chainKey } from "./catalog";
import type { RankedStore } from "./present";
import type { PrecioStore } from "./types";

/** Debajo de esto la página existe pero no entra al índice: no hay con qué compararla. */
export const STORE_PAGE_MIN_FRESH = 30;

/** Cuántos vecinos de cadena y de departamento viajan en la respuesta. */
export const STORE_PEERS_MAX = 12;

/** Dentro de ±1 % de la mediana un precio "está en la mediana", como `ratioNote`. */
const AT_MEDIAN = 0.01;

export interface StorePriceRow {
  articleId: number;
  price: number;
  sourceDay: string;
  promo?: boolean;
  freshness: string;
  verdict: string;
  name?: string;
  unitRaw?: string;
  image?: string | null;
}

export interface StoreArticleStat {
  articleId: number;
  p50: number;
  n: number;
}

export interface StorePageRow {
  articleId: number;
  name: string;
  unitRaw: string;
  image: string | null;
  price: number;
  sourceDay: string;
  promo: boolean;
  freshness: string;
  verdict: string;
  /** Mediana nacional del artículo en la lectura del día, o null si no hay estadística. */
  median: number | null;
  /** Cuántos locales del país lo declaran. */
  n: number | null;
  /** (precio / mediana) − 1; null sin mediana. */
  vsMedian: number | null;
}

export interface StorePeer {
  storeId: number;
  storeName: string;
  department: string;
  chain: string;
  address: string;
  ratio: number;
  coverage: number;
}

export interface StorePageLevel {
  ratio: number;
  coverage: number;
  /** Puesto entre todos los calificados del país (1 = el más barato). */
  rankNational: number;
  rankedNational: number;
  rankDepartment: number | null;
  rankedDepartment: number;
  rankChain: number | null;
  rankedChain: number;
}

export interface StorePageDetail {
  day: string | null;
  store: PrecioStore;
  level: StorePageLevel | null;
  rows: StorePageRow[];
  counts: {
    declared: number;
    /** Filas que no son `stale`: lo que el local declaró en las últimas dos semanas. */
    current: number;
    stale: number;
    promo: number;
    belowMedian: number;
    atMedian: number;
    aboveMedian: number;
    latestDay: string | null;
  };
  indexable: boolean;
  chainPeers: StorePeer[];
  departmentPeers: StorePeer[];
  chainStores: number;
  departmentStores: number;
}

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

const peerOf = (store: RankedStore): StorePeer => ({
  storeId: store.storeId,
  storeName: store.storeName,
  department: store.department,
  chain: store.chain,
  address: store.address,
  ratio: store.ratio,
  coverage: store.coverage,
});

/**
 * Los vecinos de una lista ya ordenada por nivel: los primeros `max`, y si el
 * local mismo quedó afuera se reemplaza el último por él, así la tabla siempre
 * lo muestra en su lugar.
 */
export function peersAround(ranked: RankedStore[], storeId: number, max = STORE_PEERS_MAX): StorePeer[] {
  const head = ranked.slice(0, max);
  if (head.some((store) => store.storeId === storeId)) return head.map(peerOf);
  const self = ranked.find((store) => store.storeId === storeId);
  if (!self) return head.map(peerOf);
  return [...head.slice(0, Math.max(0, max - 1)), self].map(peerOf);
}

const rankIn = (ranked: RankedStore[], storeId: number): number | null => {
  const index = ranked.findIndex((store) => store.storeId === storeId);
  return index < 0 ? null : index + 1;
};

export function buildStoreDetail(input: {
  day: string | null;
  store: PrecioStore;
  prices: StorePriceRow[];
  stats: StoreArticleStat[];
  rankedStores: RankedStore[] | null | undefined;
}): StorePageDetail {
  const { store } = input;
  const statById = new Map(
    (input.stats || []).filter((stat) => finite(stat.p50) && stat.p50 > 0).map((stat) => [stat.articleId, stat])
  );

  const rows: StorePageRow[] = (input.prices || [])
    .filter((row) => row.verdict !== "reject" && finite(row.price) && row.price > 0)
    .map((row) => {
      const stat = statById.get(row.articleId);
      const median = stat ? stat.p50 : null;
      return {
        articleId: row.articleId,
        name: String(row.name ?? "").trim(),
        unitRaw: String(row.unitRaw ?? "").trim(),
        image: row.image ? String(row.image) : null,
        price: row.price,
        sourceDay: row.sourceDay,
        promo: Boolean(row.promo),
        freshness: row.freshness,
        verdict: row.verdict,
        median,
        n: stat ? stat.n : null,
        vsMedian: median ? row.price / median - 1 : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es") || a.articleId - b.articleId);

  const current = rows.filter((row) => row.freshness !== "stale");
  const compared = current.filter((row) => row.vsMedian !== null);
  const latestDay = rows.reduce<string | null>(
    (latest, row) => (row.sourceDay && (!latest || row.sourceDay > latest) ? row.sourceDay : latest),
    null
  );

  const ranked = Array.isArray(input.rankedStores) ? input.rankedStores : [];
  const key = chainKey(store.chain);
  const sameChain = key ? ranked.filter((other) => chainKey(other.chain) === key) : [];
  const sameDepartment = store.department ? ranked.filter((other) => other.department === store.department) : [];
  const self = ranked.find((other) => other.storeId === store.id);

  const level: StorePageLevel | null = self
    ? {
        ratio: self.ratio,
        coverage: self.coverage,
        rankNational: (rankIn(ranked, store.id) as number) || 0,
        rankedNational: ranked.length,
        rankDepartment: rankIn(sameDepartment, store.id),
        rankedDepartment: sameDepartment.length,
        rankChain: rankIn(sameChain, store.id),
        rankedChain: sameChain.length,
      }
    : null;

  return {
    day: input.day,
    store,
    level,
    rows,
    counts: {
      declared: rows.length,
      current: current.length,
      stale: rows.length - current.length,
      promo: current.filter((row) => row.promo).length,
      belowMedian: compared.filter((row) => (row.vsMedian as number) < -AT_MEDIAN).length,
      atMedian: compared.filter((row) => Math.abs(row.vsMedian as number) <= AT_MEDIAN).length,
      aboveMedian: compared.filter((row) => (row.vsMedian as number) > AT_MEDIAN).length,
      latestDay,
    },
    indexable: current.length >= STORE_PAGE_MIN_FRESH,
    chainPeers: peersAround(sameChain, store.id),
    departmentPeers: peersAround(sameDepartment, store.id),
    chainStores: sameChain.length,
    departmentStores: sameDepartment.length,
  };
}

export interface StoreIndexEntry {
  id: number;
  name: string;
  chain: string;
  branch: string;
  department: string;
  locality: string;
  declared: number;
  current: number;
  latestDay: string | null;
  indexable: boolean;
}

/**
 * Todos los locales del catálogo con cuánto declaran. Es la lista del sitemap y
 * de los enlaces del hub: un local sin ninguna fila guardada no tiene página.
 */
export function buildStoreIndex(
  stores: PrecioStore[],
  counts: Array<{ storeId: number; declared: number; current: number; latestDay: string | null }>
): StoreIndexEntry[] {
  const byId = new Map((counts || []).map((count) => [count.storeId, count]));
  return (stores || [])
    .map((store) => {
      const count = byId.get(store.id);
      return {
        id: store.id,
        name: store.name,
        chain: store.chain,
        branch: store.branch,
        department: store.department,
        locality: store.locality,
        declared: count?.declared ?? 0,
        current: count?.current ?? 0,
        latestDay: count?.latestDay ?? null,
        indexable: (count?.current ?? 0) >= STORE_PAGE_MIN_FRESH,
      };
    })
    .filter((entry) => Number.isInteger(entry.id) && entry.declared > 0)
    .sort((a, b) => a.id - b.id);
}
