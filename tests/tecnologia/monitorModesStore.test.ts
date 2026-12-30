import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  bulkWrite: vi.fn(),
}));
vi.mock("../../classes/models/TecnologiaListing", () => ({
  TecnologiaListingModel: { find: mocks.find, bulkWrite: mocks.bulkWrite },
}));
vi.mock("../../classes/models/TecnologiaMeta", () => ({ TecnologiaMetaModel: {} }));
vi.mock("../../classes/equipar/listingStore", () => ({
  listingStore: () => ({ countFresh: vi.fn(), save: vi.fn(), repairTitles: vi.fn() }),
}));

import { repairTecnologiaMonitorModes } from "../../classes/tecnologia/store";

describe("reparar modos de monitores guardados", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reparses only old monitor specs and guards against a concurrent title change", async () => {
    const title = "Monitor MSI MAG 275UPD 4K 144 Hz FHD 288 Hz";
    const select = vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([{ listingId: "test", title }]) });
    mocks.find.mockReturnValue({ select });
    mocks.bulkWrite.mockResolvedValue({ modifiedCount: 1 });
    expect(await repairTecnologiaMonitorModes()).toBe(1);
    expect(mocks.find).toHaveBeenCalledWith({ category: "monitor", "specs.modosPantalla": { $exists: false } });
    expect(select).toHaveBeenCalledWith({ listingId: 1, title: 1 });
    expect(mocks.bulkWrite).toHaveBeenCalledWith([{
      updateOne: {
        filter: { listingId: "test", title, category: "monitor", "specs.modosPantalla": { $exists: false } },
        update: { $set: { specs: { resolucion: "4k", hz: 288, modosPantalla: { "4k": 144, fhd: 288 } } } },
        timestamps: false,
      },
    }], { ordered: false });
  });

  it("writes nothing when all monitor modes have already been parsed", async () => {
    mocks.find.mockReturnValue({ select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }) });
    expect(await repairTecnologiaMonitorModes()).toBe(0);
    expect(mocks.bulkWrite).not.toHaveBeenCalled();
  });
});
