import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ metas: [] as { _id: string; rubros?: object; readings?: object }[], steps: [] as string[] }));
vi.mock("../../classes/models/BusinessDirectory", () => ({
  BusinessMetaModel: {
    find: () => ({ lean: () => ({ exec: async () => db.metas }) }),
    deleteMany: async ({ _id }: { _id: { $in: string[] } }) => void db.steps.push(`borra ${_id.$in.join(" ")}`),
    createIndexes: async () => void db.steps.push("índice"),
  },
  BusinessPlaceModel: { createIndexes: async () => undefined },
  BusinessDirectoryModel: {},
  DentalPriceCheckModel: {},
}));
import { prepareStore } from "../../classes/negocios/store";

const used = { rubros: { dentistas: { found: 1613 } }, readings: { "2026-12-29": 186 } };

describe("el documento de los topes del mes", () => {
  beforeEach(() => {
    db.steps = [];
  });
  it("borra los repetidos vacíos antes de crear el índice único, y deja el que lleva los barridos", async () => {
    db.metas = [{ _id: "a", rubros: {}, readings: {} }, { _id: "b", ...used }, { _id: "c" }];
    await prepareStore();
    expect(db.steps).toEqual(["borra a c", "índice"]);
  });
  it.each([
    ["ninguno", []],
    ["uno en uso", [{ _id: "b", ...used }]],
    ["uno recién creado", [{ _id: "a", rubros: {}, readings: {} }]],
  ])("con %s no borra nada", async (_, metas) => {
    db.metas = metas;
    await prepareStore();
    expect(db.steps).toEqual(["índice"]);
  });
  it("con dos en uso no elige", async () => {
    db.metas = [
      { _id: "a", ...used },
      { _id: "b", ...used },
    ];
    await expect(prepareStore()).rejects.toThrow("2 documentos en uso");
    expect(db.steps).toEqual([]);
  });
});
