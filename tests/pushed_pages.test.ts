import express from "express";
import type { AddressInfo } from "net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { registerPushedPageRoute, type PageParser } from "../classes/pushedpages/route";
import { freshPage, PUSHED_PAGE_MAX_AGE_MS } from "../classes/pushedpages/store";

const NOW = new Date("2026-12-22T14:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);

describe("freshPage", () => {
  it("devuelve la página reciente", () => {
    expect(freshPage({ html: "<table>", at: ago(60_000) }, NOW)).toBe("<table>");
  });

  it("ignora la vencida: un número viejo no se publica como el de hoy", () => {
    expect(freshPage({ html: "<table>", at: ago(PUSHED_PAGE_MAX_AGE_MS + 1) }, NOW)).toBeNull();
  });

  it("ignora un documento ausente, sin fecha o sin página", () => {
    expect(freshPage(undefined, NOW)).toBeNull();
    expect(freshPage({ html: "<table>" }, NOW)).toBeNull();
    expect(freshPage({ html: "", at: NOW }, NOW)).toBeNull();
  });
});

describe("POST /rates/page/:origin", () => {
  const save = vi.fn();
  const parser: PageParser = (html) =>
    html.includes("USD") ? [{ code: "USD", type: "", name: "", buy: 40.2, sell: 42.5 }] : [];
  let base = "";
  let close = () => {};

  beforeAll(async () => {
    const app = express();
    app.use(express.json({ limit: "50mb" }));
    registerPushedPageRoute(app, { parsers: { cambio_pando: parser }, save, env: { API_ADMIN_TOKEN: "secreto" } });
    const listener = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => listener.once("listening", () => resolve()));
    base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}`;
    close = () => listener.close();
  });
  afterAll(() => close());
  beforeEach(() => {
    save.mockReset();
    save.mockResolvedValue(undefined);
  });

  const post = (origin: string, body: unknown, token = "secreto") =>
    fetch(`${base}/rates/page/${origin}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Token": token },
      body: JSON.stringify(body),
    });

  it("guarda la página que el lector de la casa entiende", async () => {
    const res = await post("cambio_pando", { html: "<td>USD</td>" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ saved: true, rows: 1 });
    expect(save).toHaveBeenCalledWith("cambio_pando", "<td>USD</td>");
  });

  it("sin el token de administración no guarda nada", async () => {
    expect((await post("cambio_pando", { html: "<td>USD</td>" }, "otro")).status).toBe(401);
    expect(save).not.toHaveBeenCalled();
  });

  it("rechaza una casa que no está en la lista, también un nombre del prototipo", async () => {
    expect((await post("brou", { html: "<td>USD</td>" })).status).toBe(404);
    expect((await post("constructor", { html: "<td>USD</td>" })).status).toBe(404);
    expect(save).not.toHaveBeenCalled();
  });

  it("una página sin pizarra (el desafío de Cloudflare) no pisa la buena", async () => {
    expect((await post("cambio_pando", { html: "Just a moment..." })).status).toBe(422);
    expect(save).not.toHaveBeenCalled();
  });

  it("rechaza un cuerpo sin página o desmedido", async () => {
    expect((await post("cambio_pando", {})).status).toBe(400);
    expect((await post("cambio_pando", { html: "USD".padEnd(1_100_000, " ") })).status).toBe(400);
    expect(save).not.toHaveBeenCalled();
  });

  it("contesta 500 si la base falla, para que el emisor lo registre", async () => {
    save.mockRejectedValue(new Error("mongo"));
    expect((await post("cambio_pando", { html: "<td>USD</td>" })).status).toBe(500);
  });
});
