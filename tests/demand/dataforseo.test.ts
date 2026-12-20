import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PAID_SERP_MAX_PER_RUN,
  paidSerpRanRecently,
  probePaidSerp,
  readPaidSerp,
  resultHost,
} from "../../classes/demand/dataforseo";
import { probeSerp } from "../../classes/demand/serp";

const SENTINEL = "private-paid-serp-sentinel";
// Armado en ejecución: un literal en base64 al lado de esta palabra dispara el escáner de secretos.
const AUTH = Buffer.from("usuario:clave-de-prueba").toString("base64");

// La forma real de una respuesta (20/12/2026): `url` y `domain` vienen como el envoltorio de Google.
const organic = (extra: Record<string, unknown>) => ({
  type: "organic",
  domain: "google.com",
  url: "https://google.com/goto?url=CAESzAEB",
  ...extra,
});
const answer = (items: unknown[], cost = 0.002) => ({
  status_code: 20000,
  cost,
  tasks: [{ status_code: 20000, result: [{ items }] }],
});

afterEach(() => vi.restoreAllMocks());

describe("resultHost", () => {
  it.each([
    [{ breadcrumb: "https://www.bps.gub.uy › licencias" }, "bps.gub.uy"],
    [{ breadcrumb: "misalario.uy › calculadora" }, "misalario.uy"],
    [{ breadcrumb: "Más de 190 reacciones  ·  hace 5 años", website_name: "Facebook · BPS Instituto" }, "facebook.com"],
    [{ breadcrumb: "", domain: "www.impo.com.uy" }, "impo.com.uy"],
    [{ breadcrumb: "sin dominio", website_name: "Un sitio cualquiera" }, null],
  ])("saca el host real de %j", (extra, host) => {
    expect(resultHost(organic(extra))).toBe(host);
  });
});

describe("readPaidSerp", () => {
  it("clasifica con los hosts reales y nunca con el envoltorio de Google", () => {
    const read = readPaidSerp(answer([
      { type: "ai_overview" },
      organic({ breadcrumb: "https://www.reddit.com › r › uruguay" }),
      organic({ breadcrumb: "https://www.bps.gub.uy › licencias" }),
    ]));
    expect(read).toEqual({
      status: "classified",
      costUsd: 0.002,
      assessment: { verdict: "escribir", reason: expect.any(String), calculators: 0, institutional: 1, weak: 1 },
    });
  });

  it.each(["featured_snippet", "answer_box", "currency_box", "math_solver"])(
    "un ítem %s es la caja de respuesta y veta aunque haya un foro",
    (type) => {
      const read = readPaidSerp(answer([{ type }, organic({ breadcrumb: "https://www.reddit.com › r" })]));
      expect(read).toMatchObject({ status: "classified", assessment: { verdict: "no-entrar" } });
    }
  );

  it("pide reintento con la lista de tareas vacía o un error pasajero del proveedor", () => {
    expect(readPaidSerp({ status_code: 20000, tasks: [] })).toBe("retry");
    expect(readPaidSerp({ tasks: [{ status_code: 40104 }] })).toBe("retry");
    expect(readPaidSerp({ tasks: [{ status_code: 50000 }] })).toBe("retry");
  });

  it("sin orgánicos o sin hosts legibles deja una categoría, no un veredicto", () => {
    expect(readPaidSerp(answer([{ type: "people_also_ask" }]))).toMatchObject({ status: "failed", reason: "empty-results" });
    expect(readPaidSerp(answer([organic({ breadcrumb: "sin dominio" })]))).toMatchObject({ status: "failed", reason: "invalid-response" });
    expect(readPaidSerp({ tasks: [{ status_code: 40501 }] })).toMatchObject({ status: "failed", reason: "invalid-response" });
  });
});

describe("probePaidSerp", () => {
  it("pide Uruguay en español, primera página, con la credencial en la cabecera", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: answer([organic({ breadcrumb: "https://example.com › guia" })]) });

    await probePaidSerp("licencia por duelo uruguay", AUTH);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "https://api.dataforseo.com/v3/serp/google/organic/live/advanced",
      [{ keyword: "licencia por duelo uruguay", location_code: 2858, language_code: "es", device: "desktop", depth: 10 }],
      expect.objectContaining({ timeout: 30000, headers: expect.objectContaining({ Authorization: `Basic ${AUTH}` }) })
    );
  });

  it("reintenta una sola vez una respuesta vacía", async () => {
    const post = vi.spyOn(axios, "post")
      .mockResolvedValueOnce({ data: { tasks: [] } })
      .mockResolvedValueOnce({ data: answer([organic({ breadcrumb: "https://example.com › guia" })]) });

    expect(await probePaidSerp("licencia uruguay", AUTH)).toMatchObject({ status: "classified", costUsd: 0.002 });
    expect(post).toHaveBeenCalledTimes(2);

    post.mockReset().mockResolvedValue({ data: { tasks: [] } });
    expect(await probePaidSerp("licencia uruguay", AUTH)).toEqual({ status: "failed", reason: "invalid-response" });
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("una falla de red deja sólo la categoría: ni la credencial ni la consulta ni la respuesta", async () => {
    vi.spyOn(axios, "post").mockRejectedValue(Object.assign(new Error(SENTINEL), {
      isAxiosError: true,
      config: { url: `https://private.example/${SENTINEL}`, headers: { Authorization: `Basic ${SENTINEL}` } },
      response: { status: 402, data: { status_message: SENTINEL } },
    }));

    const probe = await probePaidSerp(SENTINEL, AUTH);

    expect(probe).toEqual({ status: "failed", reason: "http", httpStatus: 402 });
    expect(JSON.stringify(probe)).not.toContain(SENTINEL);
  });
});

describe("probeSerp elige el proveedor", () => {
  it("con credencial usa el pago y no toca el servidor propio", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: answer([organic({ breadcrumb: "https://example.com › guia" })]) });
    const get = vi.spyOn(axios, "get");

    expect(await probeSerp("licencia uruguay", undefined, AUTH)).toMatchObject({ status: "classified", costUsd: 0.002 });
    expect(post).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();
  });

  it("sin credencial sigue usando el servidor propio, sin costo", async () => {
    const post = vi.spyOn(axios, "post");
    vi.spyOn(axios, "get").mockResolvedValue({ data: { results: [{ link: "https://example.com/guia" }] } });

    const probe = await probeSerp("licencia uruguay", undefined, null);

    expect(probe).toMatchObject({ status: "classified" });
    expect(probe).not.toHaveProperty("costUsd");
    expect(post).not.toHaveBeenCalled();
  });
});

describe("paidSerpRanRecently", () => {
  const NOW = Date.parse("2026-12-27T06:40:00.000Z");
  const run = (daysAgo: number, extra: Record<string, unknown> = {}) => ({
    serpRun: { provider: "dataforseo", attempted: 25, startedAt: new Date(NOW - daysAgo * 86400000).toISOString(), ...extra },
  });

  it("frena una corrida extra dentro de la semana y deja pasar la semanal", () => {
    expect(paidSerpRanRecently(run(2), NOW)).toBe(true);
    expect(paidSerpRanRecently(run(4.9), NOW)).toBe(true);
    expect(paidSerpRanRecently(run(7), NOW)).toBe(false);
  });

  it("no frena por una cola vieja, del servidor propio, sin intentos o sin fecha legible", () => {
    expect(paidSerpRanRecently(null, NOW)).toBe(false);
    expect(paidSerpRanRecently({}, NOW)).toBe(false);
    expect(paidSerpRanRecently(run(1, { provider: "local" }), NOW)).toBe(false);
    expect(paidSerpRanRecently(run(1, { provider: undefined }), NOW)).toBe(false);
    expect(paidSerpRanRecently(run(1, { attempted: 0 }), NOW)).toBe(false);
    expect(paidSerpRanRecently(run(1, { startedAt: "ayer" }), NOW)).toBe(false);
  });

  it("el tope por corrida es chico a propósito", () => {
    expect(PAID_SERP_MAX_PER_RUN).toBeLessThanOrEqual(40);
  });
});
