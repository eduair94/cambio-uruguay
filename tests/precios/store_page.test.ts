import { describe, expect, it } from "vitest";
import {
  buildStoreDetail,
  buildStoreIndex,
  peersAround,
  STORE_PAGE_MIN_FRESH,
  STORE_PEERS_MAX,
} from "../../classes/precios/storePage";
import type { RankedStore } from "../../classes/precios/present";
import type { PrecioStore } from "../../classes/precios/types";

const store = (over: Partial<PrecioStore> = {}): PrecioStore => ({
  id: 7,
  name: "Devoto Express- Suc. 18 de Julio IV",
  chain: "Devoto Express",
  branch: "18 de Julio IV",
  address: "18 de Julio 2160",
  lat: -34.9,
  lon: -56.17,
  locality: "Montevideo, MONTEVIDEO",
  department: "Montevideo",
  phone: "",
  web: "",
  ...over,
});

const ranked = (storeId: number, ratio: number, over: Partial<RankedStore> = {}): RankedStore => ({
  storeId,
  storeName: `Local ${storeId}`,
  department: "Montevideo",
  chain: "Devoto Express",
  address: `Calle ${storeId}`,
  ratio,
  coverage: 0.8,
  ...over,
});

const price = (articleId: number, value: number, over: Partial<any> = {}) => ({
  articleId,
  price: value,
  sourceDay: "2026-12-17",
  promo: false,
  freshness: "fresh",
  verdict: "ok",
  name: `Artículo ${articleId}`,
  unitRaw: "1 Kilogramo",
  image: `${articleId}.jpg`,
  ...over,
});

describe("buildStoreDetail", () => {
  it("compara cada precio con la mediana del país y cuenta debajo / en / encima", () => {
    const detail = buildStoreDetail({
      day: "2026-12-17",
      store: store(),
      prices: [price(1, 90), price(2, 100.5), price(3, 120)],
      stats: [
        { articleId: 1, p50: 100, n: 300 },
        { articleId: 2, p50: 100, n: 300 },
        { articleId: 3, p50: 100, n: 300 },
      ],
      rankedStores: [],
    });
    expect(detail.rows.map((row) => Math.round((row.vsMedian as number) * 1000) / 1000)).toEqual([-0.1, 0.005, 0.2]);
    expect(detail.counts).toMatchObject({ declared: 3, current: 3, belowMedian: 1, atMedian: 1, aboveMedian: 1 });
  });

  it("una fila vieja se muestra pero no cuenta como precio vigente ni en la comparación", () => {
    const detail = buildStoreDetail({
      day: "2026-12-17",
      store: store(),
      prices: [price(1, 50, { freshness: "stale", sourceDay: "2026-10-01" }), price(2, 100)],
      stats: [
        { articleId: 1, p50: 100, n: 300 },
        { articleId: 2, p50: 100, n: 300 },
      ],
      rankedStores: [],
    });
    expect(detail.counts).toMatchObject({ declared: 2, current: 1, stale: 1, belowMedian: 0, atMedian: 1 });
    expect(detail.counts.latestDay).toBe("2026-12-17");
  });

  it("no publica una fila rechazada ni un precio que no es número", () => {
    const detail = buildStoreDetail({
      day: "2026-12-17",
      store: store(),
      prices: [price(1, 90, { verdict: "reject" }), price(2, Number.NaN), price(3, 100)],
      stats: [],
      rankedStores: [],
    });
    expect(detail.rows.map((row) => row.articleId)).toEqual([3]);
    expect(detail.rows[0].median).toBeNull();
  });

  it("el nivel y los puestos salen de la misma lista que publica la canasta", () => {
    const list = [
      ranked(1, 0.85, { department: "Canelones", chain: "Tienda Inglesa" }),
      ranked(2, 0.9),
      ranked(7, 0.95),
      ranked(3, 1.02, { chain: "TA - TA" }),
    ];
    const detail = buildStoreDetail({ day: "2026-12-17", store: store(), prices: [], stats: [], rankedStores: list });
    expect(detail.level).toMatchObject({
      ratio: 0.95,
      rankNational: 3,
      rankedNational: 4,
      rankDepartment: 2,
      rankedDepartment: 3,
      rankChain: 2,
      rankedChain: 2,
    });
    expect(detail.chainPeers.map((peer) => peer.storeId)).toEqual([2, 7]);
    expect(detail.departmentPeers.map((peer) => peer.storeId)).toEqual([2, 7, 3]);
  });

  it("la cadena se une sin mayúsculas ni tildes, como el ranking", () => {
    const detail = buildStoreDetail({
      day: null,
      store: store({ id: 9, chain: "Farmashop" }),
      prices: [],
      stats: [],
      rankedStores: [ranked(4, 0.9, { chain: "Farmashop" }), ranked(9, 1, { chain: "FARMASHOP" })],
    });
    expect(detail.chainStores).toBe(2);
    expect(detail.level?.rankChain).toBe(2);
  });

  it("un local que no califica no tiene nivel: no se inventa uno parecido", () => {
    const detail = buildStoreDetail({
      day: "2026-12-17",
      store: store(),
      prices: [price(1, 90)],
      stats: [{ articleId: 1, p50: 100, n: 10 }],
      rankedStores: [ranked(2, 0.9)],
    });
    expect(detail.level).toBeNull();
  });

  it("entra al índice con suficientes precios vigentes", () => {
    const many = Array.from({ length: STORE_PAGE_MIN_FRESH }, (_, i) => price(i + 1, 100));
    const base = { day: "2026-12-17", store: store(), stats: [], rankedStores: [] };
    expect(buildStoreDetail({ ...base, prices: many }).indexable).toBe(true);
    expect(buildStoreDetail({ ...base, prices: many.slice(1) }).indexable).toBe(false);
  });
});

describe("peersAround", () => {
  it("si el local queda fuera del tope, ocupa el último lugar y conserva su puesto real en la lista", () => {
    const list = Array.from({ length: STORE_PEERS_MAX + 5 }, (_, i) => ranked(i + 1, 0.8 + i / 100));
    const peers = peersAround(list, STORE_PEERS_MAX + 3);
    expect(peers).toHaveLength(STORE_PEERS_MAX);
    expect(peers[peers.length - 1].storeId).toBe(STORE_PEERS_MAX + 3);
  });

  it("si ya está entre los primeros no cambia nada", () => {
    const list = [ranked(1, 0.8), ranked(2, 0.9)];
    expect(peersAround(list, 2).map((peer) => peer.storeId)).toEqual([1, 2]);
  });
});

describe("buildStoreIndex", () => {
  it("lista sólo locales con filas, con su conteo y si entran al índice", () => {
    const entries = buildStoreIndex(
      [store({ id: 2 }), store({ id: 1 }), store({ id: 3 })],
      [
        { storeId: 1, declared: 80, current: 70, latestDay: "2026-12-17" },
        { storeId: 2, declared: 12, current: 10, latestDay: "2026-12-16" },
      ]
    );
    expect(entries.map((entry) => [entry.id, entry.indexable])).toEqual([
      [1, true],
      [2, false],
    ]);
  });
});
