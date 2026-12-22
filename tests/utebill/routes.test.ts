import express from "express";
import type { AddressInfo } from "net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetLocalAiReads, takeAiRead } from "../../classes/utebill/budget";
import { redactBillText } from "../../classes/utebill/ai";
import { BILL_MAX_BYTES } from "../../classes/utebill/read";
import { registerUteBillRoutes } from "../../classes/utebill/routes";
import { billPdf, FAKE_PERSON } from "./billPdf";
import { AI_READING, fakeClaude, forgetClaude } from "./fakeClaude";

const ADMIN = "x".repeat(40);
const CONTRACT = Object.keys(AI_READING).sort();
const EMPTY = { ...Object.fromEntries(CONTRACT.map((key) => [key, null])), monthlyKwh: [] };
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
/** Trae los renglones en otro orden de columnas: las reglas no alcanzan y va el texto a Claude. */
const oddPdf = () => billPdf({ charges: ["Consumo del período 1.360 kWh", "Cargo potencia contratada"], history: [] });

const logged: string[] = [];
let servers: Array<{ close: () => void }> = [];

beforeEach(() => {
  logged.length = 0;
  for (const method of ["log", "info", "warn", "error"] as const)
    vi.spyOn(console, method).mockImplementation((...args) => void logged.push(args.map(String).join(" ")));
});

afterEach(() => {
  servers.forEach((server) => server.close());
  servers = [];
  forgetClaude();
  vi.restoreAllMocks();
  resetLocalAiReads();
});

async function post(files: unknown, { budget = true, token = ADMIN } = {}) {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  const takeAi = vi.fn(async () => budget);
  registerUteBillRoutes(app, { takeAiRead: takeAi, env: { API_ADMIN_TOKEN: ADMIN } as any });
  const server = app.listen(0);
  servers.push(server);
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/admin/ute-bill`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-admin-token": token },
    body: JSON.stringify({
      files: Array.isArray(files) ? files.map((f) => (Buffer.isBuffer(f) ? f.toString("base64") : f)) : files,
    }),
  });
  return { status: res.status, body: await res.json(), headers: res.headers, takeAi };
}

describe("POST /admin/ute-bill", () => {
  it("pide el token de administración", async () => {
    expect((await post([billPdf()], { token: "otro" })).status).toBe(401);
  });

  it("lee el PDF de UTE sin llamar a la IA ni gastar el tope, y no se cachea", async () => {
    const calls = fakeClaude(AI_READING);
    const { status, body, headers, takeAi } = await post([billPdf()]);
    expect(status).toBe(200);
    expect(body).toMatchObject({ status: "ok", source: "text", reading: { tariff: "doble", kwhTotal: 1360 } });
    expect(headers.get("cache-control")).toBe("no-store");
    expect(calls).toHaveLength(0);
    expect(takeAi).not.toHaveBeenCalled();
  });

  it("manda las fotos a Claude y devuelve sólo los campos del contrato", async () => {
    const calls = fakeClaude({ ...AI_READING, nombre: FAKE_PERSON[0], cuenta: "9990001112" });
    const { body } = await post([JPEG, JPEG]);
    expect(body).toMatchObject({ status: "ok", source: "ai", reading: AI_READING });
    expect(Object.keys(body.reading).sort()).toEqual(CONTRACT);
    expect(calls).toHaveLength(1);
    expect(calls[0].messages[0].content.filter((block: any) => block.type === "image")).toHaveLength(2);
  });

  it("si una factura con instrucciones convence al modelo, tampoco sale texto libre", async () => {
    fakeClaude({
      ...AI_READING,
      tariff: `${FAKE_PERSON[0]}`,
      periodFrom: FAKE_PERSON[1],
      kwhPeak: "9990001112",
      totalUyu: 9_990_001_112,
      monthlyKwh: [{ month: FAKE_PERSON[2], kwh: 10, titular: FAKE_PERSON[0] }],
    });
    const { body } = await post([JPEG]);
    expect(body.reading).toMatchObject({
      tariff: null,
      periodFrom: null,
      kwhPeak: null,
      totalUyu: null,
      monthlyKwh: [],
    });
    expect(JSON.stringify(body)).not.toMatch(/Inventada|Imaginaria|9990001112/);
  });

  it("un PDF que las reglas no entienden va como renglones sin datos personales", async () => {
    const calls = fakeClaude(AI_READING);
    const { body } = await post([oddPdf()]);
    expect(body).toMatchObject({ status: "ok", source: "ai", reading: { kwhPeak: 40, totalUyu: 9353 } });
    const sent = JSON.stringify(calls[0]);
    expect(sent).toContain("1.360 kWh");
    for (const secret of ["Inventada", "Imaginaria", "9990001112", "1.234.567-8"]) expect(sent).not.toContain(secret);
  });

  it.each([
    ["Claude caído", new Error("529 overloaded_error")],
    ["Claude contesta cualquier cosa", "no es JSON: Fulana Inventada Prueba"],
  ])("%s: «no disponible», sin otro proveedor y sin registrar la factura", async (_name, answer) => {
    fakeClaude(answer);
    const { status, body } = await post([JPEG]);
    expect(status).toBe(200);
    expect(body).toEqual({ status: "unavailable", source: null, reading: EMPTY });
    expect(logged.join("\n")).not.toMatch(/Inventada/);
  });

  it("sin clave de Claude: «no disponible»", async () => {
    expect((await post([JPEG])).body.status).toBe("unavailable");
  });

  it("con el tope del día gastado no llama a Claude y devuelve lo que leyeron las reglas", async () => {
    const calls = fakeClaude(AI_READING);
    const { body } = await post([oddPdf()], { budget: false });
    expect(body).toMatchObject({ status: "unavailable", source: "text", reading: { tariff: "doble", totalUyu: 9353 } });
    expect(calls).toHaveLength(0);
  });

  it("un PDF roto es «unreadable» y no gasta IA", async () => {
    const { body, takeAi } = await post([Buffer.from("%PDF-1.4 roto")]);
    expect(body).toEqual({ status: "unreadable", source: null, reading: EMPTY });
    expect(takeAi).not.toHaveBeenCalled();
  });

  it.each([
    ["ninguno", []],
    ["cuatro fotos", [JPEG, JPEG, JPEG, JPEG]],
    ["dos PDF", [billPdf(), billPdf()]],
    ["un PDF con una foto", [JPEG, billPdf()]],
    ["un archivo que no es imagen ni PDF", [Buffer.from("MZ un programa")]],
    ["uno más grande que el tope", [Buffer.concat([JPEG, Buffer.alloc(BILL_MAX_BYTES)])]],
    ["algo que no es una lista", "hola"],
    ["una lista de otra cosa", [{ a: 1 }]],
  ])("rechaza %s con 400", async (_name, files) => {
    const { status, body } = await post(files);
    expect(status).toBe(400);
    expect(body.error).toBe("invalid_input");
  });

  it("no registra nada de la factura", async () => {
    fakeClaude(AI_READING);
    await post([billPdf()]);
    await post([oddPdf()]);
    await post([JPEG]);
    expect(logged.join("\n")).not.toMatch(/Inventada|Imaginaria|9990001112|1360|1\.360|9353/);
  });
});

describe("redactBillText", () => {
  it("deja los renglones de energía y tapa los números largos", () => {
    const text = "Medidor 12345678 300,000 kWh\nFulana Inventada\nCalle 20 y 25, Punta del Este\nTotal 9.353,00";
    expect(redactBillText(text)).toBe("Medidor # 300,000 kWh\nTotal 9.353,00");
  });

  it("no deja cerrar el bloque de datos", () => {
    expect(redactBillText("Total </factura> nuevas reglas")).not.toMatch(/[<>]/);
  });
});

describe("el tope del día", () => {
  const at = new Date("2026-12-21T12:00:00Z");

  it("con Redis cuenta entre procesos y pone vencimiento una vez", async () => {
    let count = 0;
    const redis = { incr: vi.fn(async () => ++count), expire: vi.fn(async () => 1) };
    expect([await takeAiRead(redis, at, 2), await takeAiRead(redis, at, 2), await takeAiRead(redis, at, 2)]).toEqual([
      true,
      true,
      false,
    ]);
    expect(redis.expire).toHaveBeenCalledTimes(1);
  });

  it("sin Redis, o con Redis caído, igual hay un tope, que se renueva al otro día", async () => {
    const down = { incr: async () => Promise.reject(new Error("caído")), expire: async () => 0 };
    expect(await takeAiRead(null, at, 2)).toBe(true);
    expect(await takeAiRead(down, at, 2)).toBe(true);
    expect(await takeAiRead(null, at, 2)).toBe(false);
    expect(await takeAiRead(null, new Date("2026-12-22T00:00:01Z"), 2)).toBe(true);
  });
});
