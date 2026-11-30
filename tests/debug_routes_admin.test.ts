import express from "express";
import fs from "fs";
import type { AddressInfo } from "net";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Express from "../classes/Express/Express";
import { adminAuth } from "../classes/apikeys/routes";

// /debug/db listaba host y puerto de Mongo y cada colección con su conteo; /debug/config, el pid, la
// carpeta y la memoria del proceso; /debug/sync, rutas del disco. Eran públicas. Ahora van detrás de
// `adminAuth` (X-Admin-Token, tiempo constante, 503 sin API_ADMIN_TOKEN). /debug/origins no cambia.
const ENTRY = path.resolve(__dirname, "..", "index.ts");
const ADMIN_ONLY = ["debug/sync", "debug/db", "debug/config"];

describe("index.ts registra /debug/* detrás de adminAuth", () => {
  const source = fs.readFileSync(ENTRY, "utf8");

  it.each(ADMIN_ONLY)("%s", (route) => {
    const registrations = [...source.matchAll(new RegExp(`server\\.get\\(\\s*"${route}"\\s*,\\s*([^,]+),`, "g"))];
    expect(registrations).toHaveLength(1);
    expect(registrations[0][1].trim()).toBe("adminAuth()");
  });

  it("no hay otro registro de esas rutas que las deje abiertas", () => {
    for (const route of ADMIN_ONLY) {
      const mentions = source.match(new RegExp(`["'\`]/?${route}["'\`]`, "g")) ?? [];
      expect(mentions).toHaveLength(1);
    }
  });
});

describe("Express.get con guardas", () => {
  let base = "";
  let close = () => {};

  beforeAll(async () => {
    // Sin el constructor (arranca a escuchar): el mismo envoltorio sobre una app de Express nueva.
    const server = Object.create(Express.prototype) as Express;
    (server as any).app = express();
    (server as any).baseUrl = "/";
    const env = { API_ADMIN_TOKEN: "token-de-prueba-largo" } as NodeJS.ProcessEnv;
    server.get("debug/db", adminAuth(env), async (_req: express.Request, res: express.Response) => {
      res.json({ secret: true });
    });
    server.get("debug/origins", async (_req: express.Request, res: express.Response) => {
      res.json({ open: true });
    });
    const listener = (server as any).app.listen(0);
    await new Promise((resolve) => listener.once("listening", resolve));
    base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}`;
    close = () => listener.close();
  });
  afterAll(() => close());

  it("sin token, 401 y el manejador no corre", async () => {
    const res = await fetch(`${base}/debug/db`);
    expect(res.status).toBe(401);
    expect(await res.text()).not.toContain("secret");
  });

  it("con un token equivocado, 401", async () => {
    const res = await fetch(`${base}/debug/db`, { headers: { "x-admin-token": "otro" } });
    expect(res.status).toBe(401);
  });

  it("con el token, pasa", async () => {
    const res = await fetch(`${base}/debug/db`, { headers: { "x-admin-token": "token-de-prueba-largo" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ secret: true });
  });

  it("una ruta sin guardas sigue igual", async () => {
    const res = await fetch(`${base}/debug/origins`);
    expect(res.status).toBe(200);
  });
});
