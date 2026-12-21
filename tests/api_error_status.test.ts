import express from "express";
import fs from "fs";
import type { AddressInfo } from "net";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Express, { isApiError } from "../classes/Express/Express";

// 21/12/2026 (break-it): `?date=abc` en `/`, `/ping`, `/parameters/types` y `/parameters/all`
// contestaba 500 con el texto de mongoose («Cast to date failed…»), un día sin filas era 500
// «No results found», y `/evolution` con una moneda o un tipo que la casa no publica también. Un 500
// es «se rompió el servidor»: lo ve Sentry, lo ve quien integra la API, y no dice qué corregir.

class FakeApiError extends Error {
  constructor(public statusCode: number, public details: unknown) {
    super("fake");
  }
}

describe("isApiError", () => {
  it("reconoce un 4xx con cuerpo", () => {
    expect(isApiError(new FakeApiError(400, { error: "x" }))).toBe(true);
    expect(isApiError(new FakeApiError(404, { error: "x" }))).toBe(true);
  });
  it("conserva los 5xx con cuerpo que /ai/insights ya devolvía (502, 503)", () => {
    expect(isApiError(new FakeApiError(502, { error: "AI analysis failed" }))).toBe(true);
    expect(isApiError(new FakeApiError(503, { error: "AI service unavailable" }))).toBe(true);
  });
  it("un error común, un código fuera de rango o uno sin cuerpo no lo son", () => {
    expect(isApiError(new Error("boom"))).toBe(false);
    expect(isApiError(new FakeApiError(200, { error: "x" }))).toBe(false);
    expect(isApiError(new FakeApiError(404, undefined))).toBe(false);
    expect(isApiError(null)).toBe(false);
  });
});

describe("Express.get / getJson con errores tipados", () => {
  let base = "";
  let close = () => {};

  beforeAll(async () => {
    const server = Object.create(Express.prototype) as Express;
    (server as any).app = express();
    (server as any).baseUrl = "/";
    server.get("plain-bad", async () => {
      throw new FakeApiError(400, { error: "Invalid date parameter" });
    });
    server.get("plain-boom", async () => {
      throw new Error("boom");
    });
    server.getJson("json-missing", async () => {
      throw new FakeApiError(404, { error: "No results found" });
    });
    server.postJson("post-upstream", async () => {
      throw new FakeApiError(502, { error: "AI analysis failed" });
    });
    server.getJson("json-boom", async () => {
      throw new Error("boom");
    });
    const listener = (server as any).app.listen(0);
    await new Promise((resolve) => listener.once("listening", resolve));
    base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}`;
    close = () => listener.close();
  });
  afterAll(() => close());

  it("get: un parámetro inválido es 400 con su cuerpo (antes 500)", async () => {
    const res = await fetch(`${base}/plain-bad`);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid date parameter" });
  });

  it("getJson: lo que no existe es 404 con su cuerpo", async () => {
    const res = await fetch(`${base}/json-missing`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "No results found" });
  });

  it("postJson: un 502 con cuerpo sigue siendo 502", async () => {
    const res = await fetch(`${base}/post-upstream`, { method: "POST" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "AI analysis failed" });
  });

  it("una falla real sigue siendo 500 en las dos", async () => {
    expect((await fetch(`${base}/plain-boom`)).status).toBe(500);
    expect((await fetch(`${base}/json-boom`)).status).toBe(500);
  });
});

describe("index.ts valida ?date= en un solo lugar", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "..", "index.ts"), "utf8");

  it("ninguna ruta parsea la fecha con moment sin validarla", () => {
    // El parseo laxo de moment convierte «abc» en Invalid Date, que llega a Mongo.
    expect(source).not.toMatch(/moment\.tz\(\s*date\s*,\s*"YYYY-MM-DD"/);
    expect(source).not.toMatch(/req\.query\.date as string/);
  });

  it("las rutas del archivo diario pasan por dateQueryParam", () => {
    const uses = source.match(/dateQueryParam\(req\.query\.date\)/g) ?? [];
    expect(uses.length).toBeGreaterThanOrEqual(6);
  });

  it("un día sin filas y un par regional sin cotización no se devuelven como `{ error }` (= 500)", () => {
    expect(source).not.toMatch(/throw new Error\("No results found"\)/);
    expect(source).toMatch(/throw new NotFoundError\(\{\s*error: "No hay cotizaciones para ese par"/);
  });
});
