import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mlPropertyTargets } from "../../classes/propertycontacts/store";

const collection = vi.hoisted(() => vi.fn());
vi.mock("../../classes/appdb", () => ({ appConnection: () => ({ readyState: 1, collection }) }));

const today = "2026-12-12";
const ml = (id: number, lastSeen = today) => ({
  source: "mercadolibre", listingId: `mercadolibre:MLU${id}`,
  url: `https://apartamento.mercadolibre.com.uy/MLU-${id}-alquiler-_JM`, lastSeen,
});
const ic = {
  source: "infocasas", listingId: "infocasas:71", url: "https://www.infocasas.com.uy/apto/71", lastSeen: today,
};
const rental = (key: string, ...offers: ReturnType<typeof ml>[]) => ({ key, lastSeen: today, offers });
const commercial = (source: "casasweb" | "elpais", changes: Record<string, string> = {}) => {
  const id = source === "casasweb" ? "CW456" : "abcdef123456abcdef123456";
  const url = source === "casasweb" ? `https://casasweb.com/ALQUILER_APARTAMENTO_${id}`
    : `https://inmuebles.elpais.com.uy/property/${id}`;
  const channel = {
    kind: source === "casasweb" ? "whatsapp" : "phone", value: "+59899123456",
    sourceUrl: url, observedAt: today + "T10:00:00Z", ...changes,
  };
  return { source, url, listingId: `${source}:${id}`, lastSeen: today, publicContact: { version: 1, channels: [channel] } };
};

// Contamos los documentos leídos, sin depender del reloj ni de una base de producción.
function catalog(rentals: ReturnType<typeof rental>[], known: Record<string, string>[] = []) {
  const reads = { rentallistings: 0, propertysalelistings: 0, propertycontacts: 0 };
  collection.mockImplementation((name: keyof typeof reads) => ({
    find(query: { listingId?: { $in: string[] } }, options: { projection: Record<string, number> }) {
      let start = 0;
      let limit = Infinity;
      return {
        sort() { return this; },
        skip(offset: number) { start = offset; return this; },
        limit(size: number) { limit = size; return this; },
        async toArray() {
          if (name === "propertycontacts") {
            expect(options.projection.phone).toBeUndefined();
            expect(query.listingId?.$in.every(id => /^(mercadolibre|infocasas):/.test(id))).toBe(true);
            const docs = known.filter(doc => query.listingId?.$in.includes(doc.listingId!));
            reads.propertycontacts += docs.length;
            return docs;
          }
          const rows = name === "rentallistings" ? rentals.slice(start, start + limit)
            : Array.from({ length: limit }, () => ({ listing: ic }));
          reads[name] += rows.length;
          return rows;
        },
      };
    },
  }));
  return reads;
}

describe("cola de contactos de Mercado Libre en viviendas", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(today + "T12:00:00Z"); });
  afterEach(() => { vi.useRealTimers(); collection.mockReset(); });

  it("llena la cola con una página de alquileres sin bajar ventas de otros portales", async () => {
    const reads = catalog(Array.from({ length: 300 }, (_, i) => rental(`k${i}`, ml(i + 1))));
    expect(await mlPropertyTargets(40)).toHaveLength(40);
    expect(reads).toEqual({ rentallistings: 300, propertysalelistings: 0, propertycontacts: 0 });
  });

  it("sigue a la página siguiente si sólo llenó media cola y no repite avisos", async () => {
    const first = Array.from({ length: 300 }, (_, i) => rental(`k${i}`, i < 2 ? ml(i + 1) : ic));
    const reads = catalog([...first, rental("duplicado", ml(1)), rental("nuevo", ml(3)), rental("otro", ml(4))]);
    expect((await mlPropertyTargets(4)).map(row => row.propertyKey)).toEqual(["k0", "k1", "nuevo", "otro"]);
    expect(reads.propertysalelistings).toBe(0);
  });

  it("usa la fecha y el enlace de cada aviso, aunque otra oferta mantenga vigente la vivienda", async () => {
    catalog([
      rental("viejo", ml(1, "2026-12-01"), ic),
      rental("ajeno", { ...ml(2), url: "https://ejemplo.org/MLU-2" }),
      rental("otro", { ...ml(3), url: ml(30).url }),
      rental("vigente", ml(5, "2026-12-02"), ml(4)),
      rental("repetido", ml(4)),
      rental("limite", ml(6, "2026-12-02")),
    ]);
    expect(await mlPropertyTargets(5)).toEqual([
      expect.objectContaining({ propertyKey: "vigente", listingId: ml(4).listingId, propertyLastSeen: today }),
      expect.objectContaining({ propertyKey: "limite", listingId: ml(6).listingId, propertyLastSeen: "2026-12-02" }),
    ]);
  });

  it("un aviso reagrupado sigue leído, pero su contacto no cubre a otra vivienda", async () => {
    const saved = { propertyKey: "anterior", operation: "rent", origin: "ml_session", observedAt: today };
    catalog([
      rental("nueva", ml(1)),
      rental("otra", ml(2), ml(3, "2026-12-11")),
      rental("vencido", ml(4)),
    ], [
      { ...saved, listingId: ml(1).listingId },
      { ...saved, listingId: ml(2).listingId },
      { ...saved, listingId: ml(4).listingId, observedAt: "2026-11-01" },
    ]);
    expect((await mlPropertyTargets(5)).map(row => row.listingId)).toEqual([ml(3).listingId, ml(4).listingId]);
  });

  it("posterga sólo el teléfono comercial vigente del propio aviso y nunca lo atribuye a ML", async () => {
    const reads = catalog([
      rental("casasweb", ml(1), commercial("casasweb")),
      rental("elpais", ml(2), commercial("elpais")),
      rental("sin", ml(3)),
      rental("canal-vencido", ml(4), commercial("casasweb", { observedAt: "2026-11-01T10:00:00Z" })),
      rental("otra-url", ml(5), commercial("elpais", { sourceUrl: "https://inmuebles.elpais.com.uy/property/otro" })),
      rental("enmascarado", ml(6), commercial("casasweb", { value: "099***456" })),
      rental("email", ml(7), commercial("elpais", { kind: "email", value: "negocio@example.com" })),
      rental("aviso-vencido", ml(8), { ...commercial("casasweb"), lastSeen: "2026-12-01" }),
      rental("otra-referencia", ml(9), { ...commercial("casasweb"), listingId: "casasweb:CW123" }),
    ]);
    const queue = await mlPropertyTargets(9);
    expect(queue.map(row => row.listingId)).toEqual([3, 4, 5, 6, 7, 8, 9, 1, 2].map(id => ml(id).listingId));
    expect(JSON.stringify(queue)).not.toMatch(/99123456|publicContact/);
    expect(reads.rentallistings).toBe(9);
    expect(collection).toHaveBeenCalledTimes(2);
  });

  it("reserva el cupo para viviendas sin contacto vigente de sus propias ofertas", async () => {
    const contact = { propertyKey: "cubierta", listingId: ic.listingId, operation: "rent", origin: "ui_call", observedAt: today };
    const saved = { ...contact, propertyKey: "misma", listingId: ml(3).listingId, origin: "ml_session" };
    catalog([
      rental("cubierta", ml(1), ic),
      rental("misma", ml(2), ml(3)),
      rental("otra", ml(4), { ...ic, listingId: "infocasas:72" }),
      rental("vencida", ml(5), { ...ic, listingId: "infocasas:73" }),
      rental("sin-oferta", ml(6), { ...ic, listingId: "infocasas:74", lastSeen: "2026-11-10" }),
    ], [
      contact, saved, { ...contact, listingId: "infocasas:72" },
      { ...contact, propertyKey: "vencida", listingId: "infocasas:73", observedAt: "2026-11-01" },
      { ...contact, propertyKey: "sin-oferta", listingId: "infocasas:74" },
    ]);
    expect((await mlPropertyTargets(5)).map(row => row.propertyKey)).toEqual(["otra", "vencida", "sin-oferta"]);
  });
});
