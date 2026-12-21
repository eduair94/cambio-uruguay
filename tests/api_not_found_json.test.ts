import express from "express";
import type { AddressInfo } from "net";
import fs from "fs";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Express from "../classes/Express/Express";

// 21/12/2026 (break-it): una ruta desconocida —también `/exchanges/brou/%2e%2e`— contestaba la
// página HTML de Express «Cannot GET /…», y un cuerpo JSON mal formado su página HTML de error.
// Quien integra la API parsea JSON: tiene que recibir JSON con el código que dice qué corregir.

describe("Express.finish: 404 y errores en JSON", () => {
  let base = "";
  let close = () => {};

  beforeAll(async () => {
    const server = Object.create(Express.prototype) as Express;
    (server as any).app = express();
    (server as any).baseUrl = "/";
    (server as any).app.use(express.json());
    server.getJson("exchanges/:origin", async (req: any): Promise<any> => ({ origin: req.params.origin }));
    server.postJson("echo", async (req: any): Promise<any> => req.body);
    (server as any).app.get("/raw-boom", (_req: any, _res: any, next: any) => next(new Error("secret detail")));
    server.finish();
    const listener = (server as any).app.listen(0);
    await new Promise((resolve) => listener.once("listening", resolve));
    base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}`;
    close = () => listener.close();
  });
  afterAll(() => close());

  it("una ruta que no existe es 404 en JSON con la ruta pedida", async () => {
    const res = await fetch(`${base}/no-existe`);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);
    expect(await res.json()).toEqual({ error: "Not found", path: "/no-existe" });
  });

  it("el punto-punto codificado tampoco cae en la página HTML", async () => {
    const res = await fetch(`${base}/exchanges/brou/%2e%2e`);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);
  });

  it("las rutas que existen siguen contestando", async () => {
    const res = await fetch(`${base}/exchanges/brou`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ origin: "brou" });
  });

  it("un cuerpo JSON mal formado es 400 en JSON, sin la pila", async () => {
    const res = await fetch(`${base}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toMatch(/application\/json/);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toMatch(/at .*\.js/);
  });

  it("un error sin código es 500 en JSON y no expone el mensaje interno", async () => {
    const res = await fetch(`${base}/raw-boom`);
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Internal server error");
    expect(JSON.stringify(body)).not.toContain("secret detail");
  });
});

describe("index.ts registra el cierre al final de main()", () => {
  it("server.finish() es la última llamada de main, después de toda ruta", () => {
    const src = fs.readFileSync(path.join(__dirname, "..", "index.ts"), "utf8");
    const start = src.indexOf("const main = async () => {");
    const finish = src.indexOf("server.finish();", start);
    const mainEnd = src.indexOf("\n};\n", start);
    expect(start).toBeGreaterThan(-1);
    expect(finish).toBeGreaterThan(start);
    expect(finish).toBeLessThan(mainEnd);
    const after = src.slice(finish, mainEnd);
    expect(after).not.toMatch(/server\.(get|getJson|postJson)\(|getApp\(\)\.(get|post|use)\(/);
  });
});
