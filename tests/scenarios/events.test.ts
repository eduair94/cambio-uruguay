import { describe, expect, it } from "vitest";
import {
  acceptEvents,
  impactCapFromMoves,
  MAX_EVENTS,
  openedPages,
  openedSourceFor,
  parseEventsReply,
} from "../../classes/scenarios/events";

const horizonDates = ["2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-28"];
const ctx = {
  horizonDates,
  opened: openedPages({ sourceUris: ["https://www.bcu.gub.uy/comunicado", "https://federalreserve.gov/x"] }),
  impactCapPct: 1.5,
};
const event = (over: Record<string, unknown> = {}) => ({
  date: "2026-12-22",
  title: "COPOM del BCU",
  probability: 0.6,
  impactPct: -0.8,
  rationale: "Se espera un recorte",
  sources: [{ title: "BCU", link: "https://bcu.gub.uy/comunicado" }],
  ...over,
});

describe("parseEventsReply", () => {
  it("lee el JSON entre cercas o con texto alrededor", () => {
    expect(parseEventsReply('```json\n{"events":[]}\n```')).toEqual({ events: [] });
    expect(parseEventsReply('Acá va: {"events":[1]} listo')).toEqual({ events: [1] });
    expect(parseEventsReply("nada")).toBeNull();
    expect(parseEventsReply("{roto")).toBeNull();
  });
});

describe("acceptEvents", () => {
  it("acepta un evento con fuente abierta por la búsqueda y le asigna su día hábil", () => {
    const { events, rejected } = acceptEvents({ events: [event()] }, ctx);
    expect(rejected).toEqual([]);
    expect(events).toHaveLength(1);
    // Citó otra URL del mismo dominio: se publica la que la búsqueda abrió.
    expect(events[0]!.sources[0]!.link).toBe("https://www.bcu.gub.uy/comunicado");
    expect(events[0]).toMatchObject({
      id: "2026-12-22-copom-del-bcu",
      day: 3,
      probability: 0.6,
      impactPct: -0.8,
    });
    expect(events[0]!.requestedImpactPct).toBeNull();
  });

  it("un evento en feriado pega el próximo día hábil", () => {
    const { events } = acceptEvents({ events: [event({ date: "2026-12-25" })] }, ctx);
    expect(events[0]!.day).toBe(6);
  });

  it("rechaza una fuente que la búsqueda no abrió (inventada)", () => {
    const { events, rejected } = acceptEvents(
      { events: [event({ sources: [{ title: "x", link: "https://inventado.com/a" }] })] },
      ctx,
    );
    expect(events).toEqual([]);
    expect(rejected[0]!.reason).toMatch(/fuente/);
  });

  it("rechaza fechas fuera del horizonte y eventos sin impacto", () => {
    const { events, rejected } = acceptEvents(
      { events: [event({ date: "2027-03-01" }), event({ impactPct: 0 }), event({ title: "" })] },
      ctx,
    );
    expect(events).toEqual([]);
    expect(rejected.map((r) => r.reason)).toEqual([
      "fecha fuera del horizonte",
      "sin probabilidad o impacto",
      "sin título",
    ]);
  });

  it("recorta el impacto al tope histórico y deja a la vista lo que pidió la IA", () => {
    const { events } = acceptEvents({ events: [event({ impactPct: 4, probability: 1.3 })] }, ctx);
    expect(events[0]).toMatchObject({ impactPct: 1.5, requestedImpactPct: 4, probability: 0.98 });
  });

  it("descarta repetidos y deja los de más impacto esperado, en orden de fecha", () => {
    const many = Array.from({ length: 9 }, (_, i) =>
      event({ title: `Evento ${i}`, impactPct: 0.1 * (i + 1), date: horizonDates[i % horizonDates.length] }),
    );
    const { events } = acceptEvents({ events: [...many, event({ title: "Evento 8", impactPct: 0.9 })] }, ctx);
    expect(events).toHaveLength(MAX_EVENTS);
    expect(events.map((e) => e.title)).not.toContain("Evento 0");
    expect([...events].map((e) => e.date)).toEqual([...events.map((e) => e.date)].sort());
  });
});

describe("impactCapFromMoves", () => {
  it("usa el p95 del tamaño de los saltos, o el respaldo con poca historia", () => {
    expect(impactCapFromMoves([1, -2])).toBe(2);
    expect(impactCapFromMoves([1.1, -1.2, 1.3, -1.5, 2.5, 1.05])).toBeCloseTo(2.25, 2);
  });
});

describe("openedPages / openedSourceFor", () => {
  it("con Gemini, el dominio del título del chunk respalda la cita y sale la URL resuelta", () => {
    const opened = openedPages({
      sourceUris: ["https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"],
      chunks: [
        {
          web: {
            uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc",
            title: "federalreserve.gov",
          },
        },
      ],
      resolvedByChunk: ["https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"],
    });
    expect(openedSourceFor("https://federalreserve.gov/inventada", opened)).toBe(
      "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
    );
    expect(openedSourceFor("https://otro.com/x", opened)).toBeNull();
    expect(openedSourceFor("no es url", opened)).toBeNull();
  });

  it("un chunk sin resolver no abre nada", () => {
    const opened = openedPages({
      sourceUris: [],
      chunks: [{ web: { title: "bcu.gub.uy" } }],
      resolvedByChunk: [null],
    });
    expect(opened).toEqual([]);
  });
});
