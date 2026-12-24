import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  connection: { asPromise: vi.fn(async () => undefined), collection: vi.fn() },
  readSnapshot: vi.fn(),
  publishMarket: vi.fn(),
  publishContext: vi.fn(),
  loadSources: vi.fn(),
  geometry: vi.fn(),
  project: vi.fn(),
  assign: vi.fn(),
  utilities: vi.fn(),
  impact: vi.fn(),
  publishImpact: vi.fn(),
  publishClaims: vi.fn(),
  power: vi.fn(),
  realProject: null as
    | null
    | typeof import("../../classes/propertyzones/project").projectZoneObservations,
}));
vi.mock("../../classes/appdb", () => ({
  appConnection: () => fake.connection,
}));
vi.mock("../../classes/propertyzones/store", async (original) => ({
  ...(await original<typeof import("../../classes/propertyzones/store")>()),
  readZoneSnapshot: fake.readSnapshot,
  publishZoneMarket: fake.publishMarket,
  publishZoneContext: fake.publishContext,
  publishZoneImpact: fake.publishImpact,
  publishClaimsCache: fake.publishClaims,
}));
vi.mock("../../classes/propertyzones/services", () => ({
  assignListingZones: fake.assign,
  buildUtilityContext: fake.utilities,
  buildZoneImpact: fake.impact,
  refreshUtilityPower: fake.power,
}));
// The real module's exports (CrimeDownloadError, URLs) with the two loaders replaced.
vi.mock("../../classes/propertyzones/sources", async (original) => ({
  ...(await original<typeof import("../../classes/propertyzones/sources")>()),
  loadOfficialPropertyZoneGeometry: fake.geometry,
  loadPropertyZoneSources: fake.loadSources,
}));
vi.mock("../../classes/propertyzones/project", async (original) => {
  const actual =
    await original<typeof import("../../classes/propertyzones/project")>();
  fake.realProject = actual.projectZoneObservations;
  return { ...actual, projectZoneObservations: fake.project };
});
import {
  captureZoneMarket,
  refreshPropertyZones,
} from "../../classes/propertyzones/refresh";
import { tmpdir } from "node:os";
import { join } from "node:path";

const stamp = "2026-09-08T12:00:00.000Z";
const generated = "2026-09-08T10:00:00.000Z";
const now = new Date(stamp);
const row = (i: number, extra: Record<string, unknown> = {}) => ({
  key: `property-${i}`,
  offers: [
    {
      source: "infocasas",
      listingId: String(i + 1),
      title: "Alquiler mensual apartamento",
      price: 20000,
      currency: "UYU",
      lastSeen: generated,
      commonExpenses: 1000,
      commonExpensesCurrency: "UYU",
      identity: {
        version: 1,
        propertyType: "apartamento",
        department: "Montevideo",
        neighborhood: `Barrio ${i % 10}`,
        bedrooms: 2,
        description: "Alquiler mensual. Gastos comunes $1000",
      },
      details: { builtArea: 50 },
    },
  ],
  ...extra,
});
const geometry = {
  zones: Array.from({ length: 62 }, (_, i) => ({
    id: `zone-${i + 1}`,
    officialCode: String(i + 1),
    name: `Barrio ${i}`,
    department: "Montevideo",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-56.2 + i * 0.001, -34.9],
          [-56.199 + i * 0.001, -34.9],
          [-56.199 + i * 0.001, -34.899],
          [-56.2 + i * 0.001, -34.899],
          [-56.2 + i * 0.001, -34.9],
        ],
      ],
    },
  })),
  source: {
    name: "Official fixture",
    url: "https://example.gub.uy",
    licenseUrl: "https://example.gub.uy",
    dataAsOf: "2011-01-01",
    fetchedAt: stamp,
    version: "geometry-v1",
  },
};
const previousCrime = {
  periodFrom: "2025-07-01",
  periodTo: "2026-06-30",
  includesAttempts: true,
  source: {
    dataAsOf: "2026-06-30",
    fetchedAt: "2026-09-01T12:00:00Z",
    version: "crime-old",
  },
};
const previousServices = {
  dataAsOf: "2026-09-01",
  fetchedAt: "2026-09-02T12:00:00Z",
  snapshotId: "old-services",
  countsByOfficialCode: {},
};
const previousUtilities = { version: 1, generatedAt: "2026-09-02T12:00:00Z", names: {}, localities: {}, power: null, water: null, claims: null, levels: { thresholds: {}, byZone: {} } };
const utilitiesNow = { ...previousUtilities, generatedAt: stamp };
const previous = {
  version: 1,
  generatedAt: "2026-09-02T12:00:00Z",
  geometry,
  crime: previousCrime,
  services: previousServices,
  utilities: previousUtilities,
};

let currentRows: Iterable<any>;
let rentalMeta: any;
let serviceMeta: any;
let cursorError: Error | null;
let rentalCursor: {
  [Symbol.asyncIterator]: () => AsyncGenerator<any>;
  close: ReturnType<typeof vi.fn>;
};
let rentalFind: ReturnType<typeof vi.fn>;
const servicePoints = Array.from({ length: 100 }, (_, i) => ({
  id: `node/${i + 1}`,
  category: "supermarket",
  pointKind: "node",
  location: { type: "Point", coordinates: [-56.1995, -34.8995] },
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  currentRows = Array.from({ length: 220 }, (_, i) => row(i));
  rentalMeta = { generatedAt: generated, usdUyu: 40 };
  serviceMeta = {
    version: 1,
    snapshotId: "services-new",
    dataAsOf: "2026-09-07",
    fetchedAt: generated,
    sourceUrl: "https://example.gub.uy",
    total: 100,
  };
  cursorError = null;
  rentalCursor = {
    async *[Symbol.asyncIterator]() {
      yield* currentRows;
      if (cursorError) throw cursorError;
    },
    close: vi.fn(async () => undefined),
  };
  rentalFind = vi.fn(() => rentalCursor);
  fake.connection.collection.mockReset().mockImplementation((name: string) => {
    if (name === "rentalmetas")
      return { findOne: vi.fn(async () => rentalMeta) };
    if (name === "rentallistings") return { find: rentalFind };
    if (name === "propertyservicemetas")
      return { findOne: vi.fn(async () => serviceMeta) };
    if (name === "propertyservicepoints")
      return {
        find: vi.fn(() => ({ toArray: vi.fn(async () => servicePoints) })),
      };
    throw new Error("Unexpected collection in offline refresh tests");
  });
  fake.readSnapshot
    .mockReset()
    .mockImplementation(async (id) =>
      id === "context"
        ? previous
        : id === "source-cache"
          ? { geometry, crime: previousCrime }
          : null,
    );
  fake.publishMarket.mockReset().mockResolvedValue(undefined);
  fake.publishContext.mockReset().mockResolvedValue(undefined);
  fake.geometry.mockReset().mockReturnValue(geometry);
  fake.loadSources.mockReset().mockResolvedValue({
    geometry,
    crime: {
      ...previousCrime,
      source: { ...previousCrime.source, fetchedAt: stamp },
    },
  });
  fake.project.mockReset().mockImplementation(fake.realProject!);
  fake.assign.mockReset().mockResolvedValue({ zoneOf: new Map([["property-1", "mvd:8"]]), written: 3, assigned: 4, total: 5,
    byEvidence: { coordinate: 4 }, aliases: { "montevideo|parque batlle": { zone: "mvd:10", n: 12, share: 0.9 } } });
  fake.utilities.mockReset().mockResolvedValue({ utilities: utilitiesNow, claims: { periodTo: "2026-08-31" }, customers: { "mvd:8": 47000 }, errors: [], warnings: [] });
  fake.impact.mockReset().mockReturnValue({ version: 1, generatedAt: stamp, zones: [], attributes: [], joint: null });
  fake.publishImpact.mockReset().mockResolvedValue(undefined);
  fake.publishClaims.mockReset().mockResolvedValue(undefined);
  fake.power.mockReset().mockImplementation(async ({ previous }) => ({ ...previous, generatedAt: stamp,
    power: { status: "preliminary", observedFrom: "2026-09-05", observedTo: "2026-09-08", observedDays: 3.2, coverage: 0.98, zones: {}, departments: {} } }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("bounded full rental market capture", () => {
  it("reads every eligible row, preserves source dates and closes the cursor without publishing", async () => {
    const result = await captureZoneMarket(now);
    expect(result).toMatchObject({
      generatedAt: stamp,
      rentalDataAsOf: generated,
      observations: 220,
      scannedRows: 220,
      sampleMinimum: 8,
    });
    expect(result.buckets).toHaveLength(20);
    expect(rentalCursor.close).toHaveBeenCalledOnce();
    expect(rentalFind).toHaveBeenCalledWith(
      expect.objectContaining({ offers: expect.any(Object) }),
      expect.objectContaining({
        limit: 100001,
        batchSize: 100,
        maxTimeMS: 120000,
      }),
    );
    expect(fake.publishMarket).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { generatedAt: "invalid", usdUyu: 40 },
    { generatedAt: "2026-09-09", usdUyu: 40 },
    { generatedAt: "2026-09-04", usdUyu: 40 },
    { generatedAt: generated, usdUyu: NaN },
    { generatedAt: generated, usdUyu: 9 },
    { generatedAt: generated, usdUyu: 101 },
  ])(
    "refuses stale or invalid catalogue metadata before scanning: %j",
    async (value) => {
      rentalMeta = value;
      await expect(captureZoneMarket(now)).rejects.toThrow(
        "Rental metadata unavailable or stale",
      );
      expect(rentalFind).not.toHaveBeenCalled();
    },
  );

  it("refuses a short capture and preserves the previous snapshot", async () => {
    currentRows = [row(0)];
    await expect(captureZoneMarket(now)).rejects.toThrow(
      "Invalid or incomplete market capture",
    );
    expect(rentalCursor.close).toHaveBeenCalledOnce();
    expect(fake.publishMarket).not.toHaveBeenCalled();
  });

  it("does not return a partial market when the cursor fails late", async () => {
    cursorError = new Error("PRIVATE_CURSOR_ENDPOINT");
    await expect(captureZoneMarket(now)).rejects.toThrow();
    expect(rentalCursor.close).toHaveBeenCalledOnce();
    expect(fake.readSnapshot).not.toHaveBeenCalled();
    expect(fake.publishMarket).not.toHaveBeenCalled();
  });

  it("reads one extra row to detect truncation and refuses the full row-budget overflow", async () => {
    currentRows = {
      *[Symbol.iterator]() {
        for (let i = 0; i < 100001; i++) yield {};
      },
    };
    await expect(captureZoneMarket(now)).rejects.toThrow(
      "Rental market row budget exceeded",
    );
    expect(rentalCursor.close).toHaveBeenCalledOnce();
    expect(fake.publishMarket).not.toHaveBeenCalled();
  });

  it("refuses an observation overflow before adding an oversized per-row projection", async () => {
    currentRows = [row(0)];
    fake.project.mockReturnValue(new Array(200001));
    await expect(captureZoneMarket(now)).rejects.toThrow(
      "Rental market memory budget exceeded",
    );
    expect(rentalCursor.close).toHaveBeenCalledOnce();
  });

  it("enforces the serialized byte budget independently of row and offer counts", async () => {
    currentRows = [row(0, { key: "QA_MEMORY_LIMIT" })];
    const byteLength = Buffer.byteLength;
    vi.spyOn(Buffer, "byteLength").mockImplementation(
      (value: any, ...args: any[]) =>
        typeof value === "string" && value.includes("QA_MEMORY_LIMIT")
          ? 128 * 1024 * 1024 + 1
          : byteLength(value, ...args),
    );
    await expect(captureZoneMarket(now)).rejects.toThrow(
      "Rental market memory budget exceeded",
    );
    expect(rentalCursor.close).toHaveBeenCalledOnce();
  });
});

describe("independent offline layer refresh", () => {
  it("dry-run reads and validates all layers but never publishes or overwrites snapshots", async () => {
    const result = await refreshPropertyZones({ dryRun: true });
    expect(result.errors).toEqual([]);
    expect(result.market?.observations).toBe(220);
    expect(result.context.services?.snapshotId).toBe("services-new");
    expect(fake.publishMarket).not.toHaveBeenCalled();
    expect(fake.publishContext).not.toHaveBeenCalled();
    expect(fake.loadSources).toHaveBeenCalledWith({
      previous: { geometry, crime: previousCrime },
      force: undefined,
      resume: false,
    });
  });

  it("publishes a validated market and context, forwarding explicit source refresh", async () => {
    const result = await refreshPropertyZones({ forceSources: true });
    expect(result.errors).toEqual([]);
    expect(fake.publishMarket).toHaveBeenCalledOnce();
    expect(fake.publishContext).toHaveBeenCalledWith(
      result.context,
      expect.objectContaining({ geometry }),
    );
    expect(fake.loadSources).toHaveBeenCalledWith(
      expect.objectContaining({ force: true, resume: true }),
    );
  });

  it("keeps failed crime/service layers and their original dates while refreshing market data", async () => {
    fake.loadSources.mockRejectedValue(new Error("upstream unavailable"));
    serviceMeta = null;
    const result = await refreshPropertyZones();
    expect(result.market?.observations).toBe(220);
    expect(result.context.crime).toEqual(previousCrime);
    expect(result.context.services).toEqual(previousServices);
    expect(result.context.crime?.source.fetchedAt).toBe("2026-09-01T12:00:00Z");
    expect(result.context.crime?.periodTo).toBe("2026-06-30");
    expect(result.errors).toHaveLength(2);
    expect(fake.publishContext).toHaveBeenCalledWith(result.context, undefined);
  });

  it("never attaches old counts to a changed official polygon version after failures", async () => {
    fake.geometry.mockReturnValue({
      ...geometry,
      source: { ...geometry.source, version: "geometry-v2" },
    });
    fake.loadSources.mockRejectedValue(new Error("upstream unavailable"));
    serviceMeta = null;
    const result = await refreshPropertyZones();
    expect(result.context.crime).toBeNull();
    expect(result.context.services).toBeNull();
    expect(result.context.geometry.source.version).toBe("geometry-v2");
  });

  it("preserves the market after a failed capture while allowing an independent context refresh", async () => {
    cursorError = new Error("capture unavailable");
    const result = await refreshPropertyZones();
    expect(result.market).toBeNull();
    expect(fake.publishMarket).not.toHaveBeenCalled();
    expect(fake.publishContext).toHaveBeenCalledOnce();
  });

  it("does not expose dependency messages or private connection strings in loggable errors", async () => {
    cursorError = new Error("PRIVATE_MONGO_URI");
    fake.loadSources.mockRejectedValue(new Error("PRIVATE_PROVIDER_PATH"));
    serviceMeta = null;
    const result = await refreshPropertyZones({ dryRun: true });
    expect(result.errors).toHaveLength(3);
    expect(JSON.stringify(result.errors)).not.toContain("PRIVATE_");
  });

  it("adds the service layers, the aliases and the stored price analysis", async () => {
    const result = await refreshPropertyZones();
    expect(result.errors).toEqual([]);
    expect(result.context?.utilities).toBe(utilitiesNow);
    expect(result.context?.aliases).toEqual({ "montevideo|parque batlle": { zone: "mvd:10", n: 12, share: 0.9 } });
    expect(result.assignment).toEqual({ written: 3, assigned: 4, total: 5, byEvidence: { coordinate: 4 }, aliases: 1 });
    expect(fake.publishClaims).toHaveBeenCalledWith({ periodTo: "2026-08-31" });
    expect(fake.impact).toHaveBeenCalledWith(expect.objectContaining({ usdUyu: 40, customers: { "mvd:8": 47000 } }));
    expect(fake.publishImpact).toHaveBeenCalledOnce();
    expect(fake.assign).toHaveBeenCalledWith(expect.objectContaining({ dryRun: undefined }));
  });

  it("keeps the previous service layers when they cannot be rebuilt, and still publishes crime", async () => {
    fake.utilities.mockRejectedValue(new Error("PRIVATE_LEDGER"));
    const result = await refreshPropertyZones();
    expect(result.context?.utilities).toEqual(previousUtilities);
    expect(result.context?.crime?.source.fetchedAt).toBe(stamp);
    expect(result.errors).toEqual(["utilities: layers could not be built; previous layers retained"]);
    expect(fake.publishContext).toHaveBeenCalledOnce();
  });

  it("skips the price analysis without a fresh market and never publishes it in a dry run", async () => {
    cursorError = new Error("capture unavailable");
    await refreshPropertyZones();
    expect(fake.publishImpact).not.toHaveBeenCalled();
    cursorError = null;
    fake.publishClaims.mockClear();
    await refreshPropertyZones({ dryRun: true });
    expect(fake.publishImpact).not.toHaveBeenCalled();
    expect(fake.publishClaims).not.toHaveBeenCalled();
    expect(fake.assign).toHaveBeenLastCalledWith(expect.objectContaining({ dryRun: true }));
  });

  it("assign-only touches listings and republishes the stored context with the power layer read from the ledger", async () => {
    const result = await refreshPropertyZones({ assignOnly: true });
    expect(result).toMatchObject({ market: null, errors: [], assignment: { written: 3 } });
    expect(rentalFind).not.toHaveBeenCalled();
    expect(fake.utilities).not.toHaveBeenCalled();
    expect(fake.loadSources).not.toHaveBeenCalled();
    expect(fake.power).toHaveBeenCalledWith(expect.objectContaining({ previous: previousUtilities, now }));
    // Everything the daily run stored travels unchanged; only the utilities and the stamp move.
    expect(fake.publishContext).toHaveBeenCalledTimes(1);
    const published = fake.publishContext.mock.calls[0][0];
    expect(published).toMatchObject({ version: 1, generatedAt: stamp, geometry, crime: previousCrime, services: previousServices });
    expect(published.utilities.power.status).toBe("preliminary");
    expect(fake.publishContext.mock.calls[0][1]).toBeUndefined();
    expect(result.context?.utilities?.power?.observedDays).toBe(3.2);
  });

  it("assign-only leaves the context alone when no run has stored utilities yet, and never publishes in a dry run", async () => {
    fake.readSnapshot.mockImplementation(async id => (id === "context" ? { ...previous, utilities: null } : null));
    expect(await refreshPropertyZones({ assignOnly: true })).toMatchObject({ context: null, errors: [] });
    expect(fake.power).not.toHaveBeenCalled();
    expect(fake.publishContext).not.toHaveBeenCalled();
    fake.readSnapshot.mockImplementation(async id => (id === "context" ? previous : null));
    const dry = await refreshPropertyZones({ assignOnly: true, dryRun: true });
    expect(dry.context?.utilities?.power?.status).toBe("preliminary");
    expect(fake.publishContext).not.toHaveBeenCalled();
  });

  it("assign-only reports an unreadable ledger without losing the assignment or the stored context", async () => {
    fake.power.mockRejectedValue(new Error("mongodb://user:secret@host/app timeout"));
    const result = await refreshPropertyZones({ assignOnly: true });
    expect(result).toMatchObject({ context: null, errors: ["power: ledger unavailable; stored context retained"], assignment: { written: 3 } });
    expect(fake.publishContext).not.toHaveBeenCalled();
    expect(JSON.stringify(result.errors)).not.toContain("secret");
  });
});

describe("a crime CSV that does not arrive over a layer that can be kept", () => {
  // Sentry CAMBIO-URUGUAY-BACKEND-1R: the catalog drops the VPS after ~225 s. The real loader runs
  // here against a scripted catalog that publishes a NEW version (the stored one is "crime-old").
  const header = "ID_EVENTO;DELITO;VICT_RAP;VICT_HUR;TENTATIVA;FECHA;AÑO;MES;SEMESTRE;TRIMESTRE;DIA_SEMANA;HORA;DEPTO;JURISDICCION;BARRIO_MONTEVIDEO";
  // Valid rows with unique ids: a duplicate before the cut would rightly be a content error.
  const file = `${header}\r\n${Array.from({ length: 200 }, (_, i) => `synthetic${i};HURTO;X;X;NO;01.07.2025;2025;JULIO;2;3;MARTES;10;MONTEVIDEO;1;CORDON\r\n`).join("")}`;
  const size = Buffer.byteLength(file);
  const warning = "crime: official CSV download failed; previous period retained";
  const crimeError = "crime: official source unavailable or invalid; previous period retained when compatible";
  async function withCatalog(csv: () => Response | Promise<Response>, declared = size) {
    const real = await vi.importActual<typeof import("../../classes/propertyzones/sources")>("../../classes/propertyzones/sources");
    const metadata = { success: true, result: { id: real.CRIME_DATASET_ID, license_id: "odc-uy", resources: [{
      id: real.CRIME_RESOURCE_ID, name: real.CRIME_RESOURCE_NAME, state: "active", format: "CSV", url: real.CRIME_CSV_URL, size: declared,
      temporal_coverage: "2013-01 – 2026-06", last_modified: "2026-11-30T10:00:00" }] } };
    const fetchImpl = vi.fn(async (url: string | URL | Request) => url === real.CRIME_METADATA_URL ? new Response(JSON.stringify(metadata)) : csv());
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fake.loadSources.mockImplementation((options) => real.loadPropertyZoneSources({ ...options, now, fetchImpl: fetchImpl as typeof fetch,
      localDir: join(tmpdir(), "no-crime-csv-here") }));
    return fetchImpl;
  }
  const cut = (error?: Error) => new Response(new ReadableStream<Uint8Array>({ start(controller) {
    controller.enqueue(Buffer.from(file.slice(0, 1000)));
    if (error) controller.error(error); else controller.close();
  } }));

  it.each([
    ["a 503 on the CSV", () => new Response("", { status: 503 })],
    ["a body that ends early", () => cut()],
    ["a connection reset mid-file", () => cut(new Error("ECONNRESET"))],
  ])("%s keeps the previous layer, its date and version, and only warns", async (_, csv) => {
    const fetchImpl = await withCatalog(csv);
    const result = await refreshPropertyZones();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([warning]);
    expect(result.context?.crime).toEqual(previousCrime);
    expect(result.context?.crime?.periodTo).toBe("2026-06-30");
    expect(result.context?.crime?.source).toMatchObject({ dataAsOf: "2026-06-30", version: "crime-old" });
    // The source cache is not replaced, so the next run still compares against the kept version.
    expect(fake.publishContext).toHaveBeenCalledWith(result.context, undefined);
  });

  it.each([
    ["no stored crime layer", () => fake.readSnapshot.mockImplementation(async (id) => (id === "context" ? { ...previous, crime: null } : null))],
    ["a changed polygon version", () => fake.geometry.mockReturnValue({ ...geometry, source: { ...geometry.source, version: "geometry-v2" } })],
  ])("is still an error when the download fails with %s (nothing compatible to keep)", async (_, setup) => {
    setup();
    await withCatalog(() => new Response("", { status: 503 }));
    const result = await refreshPropertyZones();
    expect(result.errors).toEqual([crimeError]);
    expect(result.warnings).toEqual([]);
    expect(result.context?.crime).toBeNull();
  });

  it("is still an error when the CSV arrives whole but its content is invalid", async () => {
    const bad = "ID_EVENTO;DELITO\r\n1;1\r\n";
    await withCatalog(() => new Response(bad), Buffer.byteLength(bad));
    const result = await refreshPropertyZones();
    expect(result.errors).toEqual([crimeError]);
    expect(result.warnings).toEqual([]);
    expect(result.context?.crime).toEqual(previousCrime);
  });

  it("is still an error when the catalog metadata is unavailable", async () => {
    const real = await vi.importActual<typeof import("../../classes/propertyzones/sources")>("../../classes/propertyzones/sources");
    fake.loadSources.mockImplementation((options) => real.loadPropertyZoneSources({ ...options, now,
      fetchImpl: (async () => new Response("", { status: 503 })) as typeof fetch }));
    const result = await refreshPropertyZones();
    expect(result.errors).toEqual([crimeError]);
    expect(result.warnings).toEqual([]);
  });
});
