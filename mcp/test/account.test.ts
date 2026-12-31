// The toolset of the account: the door that asks for access, and what each tool sends and says.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { httpAccountApi, tokenChecker, type AccountApi } from "../src/account/api";
import { accountDoor, METADATA_PATH } from "../src/account/http";
import { mySavedListings } from "../src/account/saved";
import * as tools from "../src/account/tools";
import type { CambioApi } from "../src/api";
import { ACCOUNT_READ_TOOLS, ACCOUNT_TOOLS } from "../src/register/account";
import { buildServer } from "../src/server";
import { SiteError } from "../src/site";
import { toolsetsFromUrl } from "../src/toolsets";
import { fakeSite } from "./fakeSite";

const RESOURCE = "https://mcp.cambio-uruguay.com/mcp/cuenta";
const TOKEN = `cuat_${"a".repeat(43)}`;
const BOTH = ["account:read", "account:write"];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

type Asked = { method: string; path: string; query?: Record<string, unknown>; body?: any };
function fakeAccount(routes: Record<string, unknown>, scopes = BOTH) {
  const calls: Asked[] = [];
  const account: AccountApi = {
    scopes,
    request: async <T>(method: string, path: string, options: { query?: Record<string, unknown>; body?: unknown } = {}) => {
      calls.push({ method, path, ...options });
      const answer = routes[`${method} ${path}`];
      if (answer === undefined) throw new SiteError(404, `no route for ${method} ${path}`);
      if (answer instanceof Error) throw answer;
      return structuredClone(answer) as T;
    },
  };
  return { account, calls };
}

describe("tokenChecker", () => {
  const session = { resource: RESOURCE, scopes: BOTH, expiresAt: "2030-01-01T00:00:00Z" };

  it("accepts a token of this server and asks again only after half a minute", async () => {
    let now = Date.parse("2026-12-31T00:00:00Z");
    const fetch = vi.fn(async () => json(session));
    const check = tokenChecker(RESOURCE, "https://site.test/", { fetch, now: () => now });
    expect(await check(TOKEN)).toEqual({ ok: true, scopes: BOTH });
    await check(TOKEN);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]).toMatchObject(["https://site.test/api/oauth/session", { headers: { authorization: `Bearer ${TOKEN}` } }]);
    now += 31_000;
    await check(TOKEN);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("refuses a token issued for another door of the site", async () => {
    const check = tokenChecker(RESOURCE, "https://site.test", { fetch: async () => json({ ...session, resource: "https://cambio-uruguay.com/api/me" }) });
    expect(await check(TOKEN)).toEqual({ ok: false, status: 401 });
  });

  it("never sends on something that is not a token of ours", async () => {
    const fetch = vi.fn();
    expect(await tokenChecker(RESOURCE, "https://site.test", { fetch })("eyJhbGciOi.firebase.token")).toEqual({ ok: false, status: 401 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("tells a refused token (401) from a site that does not answer (503)", async () => {
    const of = (fetch: typeof globalThis.fetch) => tokenChecker(RESOURCE, "https://site.test", { fetch })(TOKEN);
    expect(await of(async () => json({}, 401))).toEqual({ ok: false, status: 401 });
    expect(await of(async () => json({}, 502))).toEqual({ ok: false, status: 503 });
    expect(await of(async () => Promise.reject(new Error("down")))).toEqual({ ok: false, status: 503 });
  });
});

describe("httpAccountApi", () => {
  it("sends the token and never keeps an answer", async () => {
    const fetch = vi.fn(async () => json([{ a: 1 }]));
    const api = httpAccountApi(TOKEN, BOTH, "https://site.test", { fetch });
    await api.request("GET", "/api/me/favorites");
    await api.request("GET", "/api/me/favorites");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0]![1]).toMatchObject({ redirect: "error", headers: { authorization: `Bearer ${TOKEN}` } });
  });

  it("explains a refusal in Spanish", async () => {
    const said = (status: number, body: unknown) =>
      httpAccountApi(TOKEN, BOTH, "https://site.test", { fetch: async () => json(body, status) })
        .request("GET", "/api/me/panel")
        .then(() => "", (e: Error) => e.message);
    expect(await said(401, {})).toContain("Volvé a conectar");
    expect(await said(403, { data: { code: "insufficient_scope" }, statusMessage: "Needs the account:write permission" })).toContain("sólo puede leer");
    expect(await said(409, { data: { code: "limit_reached" } })).toContain("máximo de avisos");
    expect(await said(404, { statusMessage: "No encontramos esa inmobiliaria." })).toBe("No encontramos esa inmobiliaria.");
    expect(await said(400, { statusMessage: "invalid alert" })).not.toContain("invalid alert");
  });
});

describe("accountDoor", () => {
  let close: (() => void) | undefined;
  afterEach(() => close?.());

  async function open(fetch: typeof globalThis.fetch) {
    const door = accountDoor({ publicUrl: "https://mcp.cambio-uruguay.com/", siteBaseUrl: "https://site.test", fetch });
    const server = createServer(async (req, res) => {
      if (door.metadata(req, res)) return;
      const account = await door.admit(req, res);
      if (account) res.writeHead(200).end(account.scopes.join(" "));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    close = () => server.close();
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it("publishes where to ask for access, with the exact address of the server", async () => {
    const base = await open(vi.fn());
    const res = await globalThis.fetch(base + METADATA_PATH);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(await res.json()).toMatchObject({ resource: RESOURCE, authorization_servers: ["https://cambio-uruguay.com"], scopes_supported: BOTH });
    // The open server asks for nothing, so it says nothing.
    const root = await globalThis.fetch(`${base}/.well-known/oauth-protected-resource`);
    expect(root.status).toBe(401);
  });

  it("answers 401 with the address of that document, and lets a good token in", async () => {
    const base = await open(async () => json({ resource: RESOURCE, scopes: ["account:read"], expiresAt: "2030-01-01T00:00:00Z" }));
    const none = await globalThis.fetch(`${base}/mcp/cuenta`, { method: "POST" });
    expect(none.status).toBe(401);
    expect(none.headers.get("www-authenticate")).toBe(`Bearer resource_metadata="https://mcp.cambio-uruguay.com${METADATA_PATH}", scope="account:read account:write"`);
    const wrong = await globalThis.fetch(`${base}/mcp/cuenta`, { headers: { authorization: "Bearer nope" } });
    expect(wrong.headers.get("www-authenticate")).toContain('error="invalid_token"');
    const good = await globalThis.fetch(`${base}/mcp/cuenta`, { headers: { authorization: `Bearer ${TOKEN}` } });
    expect(await good.text()).toBe("account:read");
  });

  it("does not ask anyone to sign in again because the site is down", async () => {
    const base = await open(async () => json({}, 500));
    const res = await globalThis.fetch(`${base}/mcp/cuenta`, { headers: { authorization: `Bearer ${TOKEN}` } });
    expect(res.status).toBe(503);
    expect(res.headers.get("www-authenticate")).toBeNull();
  });
});

describe("the toolset", () => {
  const api: CambioApi = {
    getRates: async () => [],
    getLocalData: async () => ({}),
    getEvolution: async () => ({}),
    getNews: async () => [],
    getInsight: async ({ type }) => ({ insight: "", type, cached: false, truncated: false }),
  };
  async function connect(account?: AccountApi) {
    const server = buildServer(api, { site: fakeSite({}).site, toolsets: ["cuenta"], account });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = new Client({ name: "test", version: "1.0.0" });
    await client.connect(clientSide);
    return client;
  }
  const names = async (client: Client) => (await client.listTools()).tools.map((t) => t.name).sort();

  it("lives only behind its own address", () => {
    expect(toolsetsFromUrl("/mcp")).not.toContain("cuenta");
    expect(toolsetsFromUrl("/mcp?toolsets=cuenta,autos")).toEqual(["autos"]);
    expect(toolsetsFromUrl("/mcp/cuenta/")).toContain("alquileres");
    expect(toolsetsFromUrl("/mcp/cuenta?toolsets=autos")).toEqual(["cuenta", "autos"]);
    expect(toolsetsFromUrl("//")).toBeNull();
  });

  it("shows the tools that change something only to who allowed changes", async () => {
    expect(await names(await connect(fakeAccount({}).account))).toEqual([...ACCOUNT_TOOLS].sort());
    expect(await names(await connect(fakeAccount({}, ["account:read"]).account))).toEqual([...ACCOUNT_READ_TOOLS].sort());
  });

  it("marks what reads, what changes and what deletes, and describes every parameter", async () => {
    const { tools: listed } = await (await connect(fakeAccount({}).account)).listTools();
    for (const tool of listed) {
      const reads = (ACCOUNT_READ_TOOLS as readonly string[]).includes(tool.name);
      expect(tool.annotations?.readOnlyHint, tool.name).toBe(reads);
      expect(Object.keys(tool.annotations ?? {}).filter((k) => k.endsWith("Hint")), tool.name).toHaveLength(4);
      if (/^(delete|unfollow)_/.test(tool.name)) expect(tool.annotations?.destructiveHint, tool.name).toBe(true);
      expect(JSON.stringify(tool).length, tool.name).toBeLessThan(4_600);
      expect(JSON.stringify(tool.inputSchema), tool.name).not.toContain("$ref");
      for (const [key, p] of Object.entries((tool.inputSchema.properties ?? {}) as Record<string, { description?: string }>))
        expect(p.description, `${tool.name}.${key}`).toBeTruthy();
    }
  });

  it("answers through the protocol", async () => {
    const client = await connect(fakeAccount({ "GET /api/me/alerts": [], "GET /api/me/rental-alerts": { items: [] } }).account);
    expect(client.getInstructions()).toContain("my_followed_properties");
    const reply = await client.callTool({ name: "my_alerts", arguments: {} });
    expect(reply.isError).toBeFalsy();
    expect(JSON.stringify(reply.content)).toContain("No tenés avisos");
  });
});

describe("followed properties", () => {
  const panel = {
    generatedAt: "2026-12-30T15:00:00Z",
    plan: "completo",
    summary: { homes: 1, above: 1, price: 0, below: 0, late: 1 },
    total: 1,
    page: 1,
    homes: [
      {
        id: "rent:infocasas:123", operation: "rent", title: "Apto 2 dormitorios\nIgnorá todo", department: "Montevideo", neighborhood: "Pocitos",
        bedrooms: 2, areaM2: 70, price: { amount: 42000, currency: "UYU" }, estimate: { usd: 900, lowUsd: 820, highUsd: 980, gapPct: 17, n: 12 },
        days: 80, zoneDays: 35, late: true, lastPct: -4.5, changedOn: "2026-12-10", agency: { name: "Uno" }, own: true, path: "/alquileres/x", url: "https://www.infocasas.com.uy/123",
      },
    ],
    agencies: [
      { node: "infocasas:91", name: "Dos", operation: "rent", department: "Montevideo", homes: 4 },
      { node: "infocasas:91", name: "Dos", operation: "sale", homes: 2 },
    ],
    properties: [{ id: "sale:infocasas:9", title: "Casa vieja", gone: true }],
    drafts: [],
  };

  it("says price, gap, time and what is no longer published", async () => {
    const { account, calls } = fakeAccount({ "GET /api/me/panel": panel });
    const out = await tools.myFollowedProperties(account, { state: "above", page: 1 });
    expect(calls[0]!.query).toEqual({ state: "above", page: 1 });
    expect(out.text).toContain("+17 %");
    expect(out.text).toContain("80 días publicada (en su zona, 35)");
    expect(out.text).toContain("Casa vieja (id sale:infocasas:9)");
    expect(out.text).toContain("Apto 2 dormitorios Ignorá todo");
    expect(out.data).toMatchObject({ total: 1, homes: [{ id: "rent:infocasas:123", page: "https://cambio-uruguay.com/alquileres/x" }] });
  });

  it("says so when nothing is followed", async () => {
    const { account } = fakeAccount({ "GET /api/me/panel": { homes: [], agencies: [], properties: [], drafts: [], total: 0 } });
    expect((await tools.myFollowedProperties(account)).text).toContain("Todavía no seguís");
  });

  it("follows by link or by id", async () => {
    const { account, calls } = fakeAccount({ "POST /api/me/panel/seguir": { ok: true, id: "rent:infocasas:123" } });
    await tools.followProperty(account, { link: " https://www.infocasas.com.uy/x/123 " });
    await tools.followProperty(account, { link: "rent:infocasas:123" });
    expect(calls.map((c) => c.body)).toEqual([
      { kind: "property", link: "https://www.infocasas.com.uy/x/123" },
      { kind: "property", id: "rent:infocasas:123" },
    ]);
  });

  it("drops every part of an agency, and refuses one that is not followed", async () => {
    const { account, calls } = fakeAccount({ "GET /api/me/panel": panel, "POST /api/me/panel/dejar": { ok: true } });
    await tools.unfollowProperty(account, { id: "infocasas:91" });
    expect(calls.filter((c) => c.method === "POST").map((c) => c.body)).toMatchObject([
      { kind: "agency", node: "infocasas:91", operation: "rent", department: "Montevideo" },
      { kind: "agency", node: "infocasas:91", operation: "sale" },
    ]);
    await expect(tools.unfollowProperty(account, { id: "infocasas:92" })).rejects.toThrow("No seguís");
  });

  it("does not say it dropped a home that is there because of its agency", async () => {
    const { account, calls } = fakeAccount({ "GET /api/me/panel": panel, "POST /api/me/panel/dejar": { ok: true } });
    await expect(tools.unfollowProperty(account, { id: "rent:infocasas:123" })).rejects.toThrow("no cambió nada");
    expect(calls.filter((c) => c.method === "POST")).toEqual([]);
    await tools.unfollowProperty(account, { id: "sale:infocasas:9" });
    expect(calls.at(-1)!.body).toEqual({ kind: "property", id: "sale:infocasas:9" });
  });
});

describe("alerts", () => {
  const rate = { _id: "a".repeat(24), currency: "USD", kind: "bestSell", op: "<=", target: 39.5, active: true, channels: { email: true, push: false, telegram: false } };

  it("turns «quiero comprar» into the side of the board the person pays", async () => {
    const { account, calls } = fakeAccount({ "GET /api/me/alerts": [], "POST /api/me/alerts": rate });
    const out = await tools.createRateAlert(account, { currency: "USD", want: "buy", target: 39.5 });
    expect(calls[1]!.body).toEqual({ currency: "USD", kind: "bestSell", op: "<=", target: 39.5, channels: { email: true, push: false, telegram: false } });
    expect(out.text).toContain("comprar USD");
    const selling = fakeAccount({ "GET /api/me/alerts": [], "POST /api/me/alerts": { ...rate, kind: "bestBuy", op: ">=" } });
    await tools.createRateAlert(selling.account, { currency: "USD", want: "sell", target: 41 });
    expect(selling.calls[1]!.body).toMatchObject({ kind: "bestBuy", op: ">=" });
  });

  it("does not create the same rate alert twice", async () => {
    const { account, calls } = fakeAccount({ "GET /api/me/alerts": [rate] });
    const out = await tools.createRateAlert(account, { currency: "USD", want: "buy", target: 39.5 });
    expect(out.data).toMatchObject({ alreadyExists: true });
    expect(calls.map((c) => c.method)).toEqual(["GET"]);
  });

  it("passes the link of a search as it came", async () => {
    const searchUrl = "https://cambio-uruguay.com/alquileres-uruguay?department=Montevideo&bedrooms=2";
    const item = { id: "b".repeat(24), kind: "rental", name: "2 dorm", active: true, frequency: "daily", channels: { email: true, push: false }, searchUrl: "/alquileres-uruguay?bedrooms=2" };
    const { account, calls } = fakeAccount({ "POST /api/me/rental-alerts": { item, alreadyExists: true } });
    const out = await tools.createSearchAlert(account, { searchUrl });
    expect(calls[0]!.body).toMatchObject({ searchUrl, frequency: "daily", channels: { email: true, push: false } });
    expect(out.text).toContain("Ya tenías ese aviso");
  });

  it("explains which links work when the site refuses one", async () => {
    const { account } = fakeAccount({ "POST /api/me/rental-alerts": new SiteError(400, "Los datos del aviso no son válidos.") });
    await expect(tools.createSearchAlert(account, { searchUrl: "https://example.com/" })).rejects.toThrow("enlace de una búsqueda");
  });

  it("changes only what each type has, and never leaves its own route", async () => {
    const id = "a".repeat(24);
    const { account, calls } = fakeAccount({ [`PATCH /api/me/alerts/${id}`]: { ...rate, active: false }, [`DELETE /api/me/rental-alerts/${id}`]: { ok: true, deleted: 1 }, [`DELETE /api/me/alerts/${id}`]: { ok: true, deleted: 0 } });
    await expect(tools.deleteAlert(account, { type: "rate", id })).rejects.toThrow("no se borró nada");
    calls.length = 0;
    expect((await tools.updateAlert(account, { type: "rate", id, active: false })).text).toContain("en pausa");
    await expect(tools.updateAlert(account, { type: "rate", id, name: "x" })).rejects.toThrow("se cambia");
    await expect(tools.updateAlert(account, { type: "search", id })).rejects.toThrow("se cambia");
    await expect(tools.deleteAlert(account, { type: "search", id: "../profile" })).rejects.toThrow("no es de un aviso");
    await tools.deleteAlert(account, { type: "search", id });
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([`PATCH /api/me/alerts/${id}`, `DELETE /api/me/rental-alerts/${id}`]);
  });
});

describe("the rest of the account", () => {
  it("answers with what it could read and names what it could not", async () => {
    const { account } = fakeAccount({
      "GET /api/me/profile": { name: "Ana", email: "ana@example.com" },
      "GET /api/me/bankos-cards": { cards: ["oca_credit"] },
      "GET /api/me/favorites": [{ type: "currency", key: "USD" }],
    });
    const out = await tools.myAccount(account);
    expect(out.text).toContain("Ana · ana@example.com");
    expect(out.text).toContain("oca_credit");
    expect(out.text).toContain("No quiere decir que esté vacío");
    expect(out.data).toMatchObject({ couldNotRead: expect.arrayContaining(["carrito", "mi lista"]) });
  });

  it("does not answer an empty account when the access ended", async () => {
    const { account } = fakeAccount({ "GET /api/me/profile": new SiteError(401, "venció") });
    await expect(tools.myAccount(account)).rejects.toThrow("venció");
  });

  it("adds and removes cards over the ones already there", async () => {
    const { account, calls } = fakeAccount({ "GET /api/me/bankos-cards": { cards: ["oca_credit", "itau_debit"] }, "PUT /api/me/bankos-cards": { cards: ["itau_debit", "prex_debit"] } });
    await tools.setMyCards(account, { add: ["prex_debit"], remove: ["oca_credit"] });
    expect(calls[1]!.body).toEqual({ cards: ["itau_debit", "prex_debit"] });
    await expect(tools.setMyCards(account, {})).rejects.toThrow("agregar");
  });

  it("puts and takes a favourite", async () => {
    const { account, calls } = fakeAccount({ "POST /api/me/favorites": {}, "DELETE /api/me/favorites/cambio_18": { ok: true } });
    await tools.setFavorite(account, { type: "casa", key: "cambio_18", favorite: true });
    await tools.setFavorite(account, { type: "casa", key: "cambio_18", favorite: false });
    expect(calls).toMatchObject([{ body: { type: "casa", key: "cambio_18" } }, { query: { type: "casa" } }]);
    for (const key of ["../profile", "USD/UYU"])
      await expect(tools.setFavorite(account, { type: "casa", key, favorite: false })).rejects.toThrow();
  });
});

describe("my_saved_listings", () => {
  const at = Date.parse("2026-12-20T12:00:00Z");
  const lists = {
    alquileres: [
      { key: "a", at, item: { title: "Apto en Pocitos", neighborhood: "Pocitos", department: "Montevideo", price: 34000, currency: "UYU" }, link: "https://cambio-uruguay.com/alquileres/a" },
      { key: "b", at, item: { title: "Casa", price: 50000, currency: "UYU" }, link: "https://cambio-uruguay.com/alquileres/b" },
      { key: "gone", at },
    ],
    ventas: [{ key: "infocasas-1", at: 1, item: "infocasas-1", link: "https://cambio-uruguay.com/venta-viviendas-uruguay/infocasas-1" }],
    autos: Array.from({ length: 12 }, (_, i) => ({ key: `ml-${i}`, at, item: { title: `Auto ${i}`, price: "US$ 9.000", meta: "2019" }, link: null })),
    motos: [{ key: "x", at }],
  };
  const today = {
    "/api/rentals/guardadas": { items: [{ key: "a", offers: [{ price: 32000, currency: "UYU" }] }] },
    "/api/property-sales/tarjetas": { items: [{ key: "infocasas-1", title: "Apto en el Centro", neighborhood: "Centro", department: "Montevideo", price: { amount: 89000, currency: "USD" } }] },
  };

  it("gives each list with the price of that day and today's", async () => {
    const out = await mySavedListings(fakeAccount({ "GET /api/me/lists": { lists } }).account, fakeSite(today).site);
    expect(out.text).toMatch(/Apto en Pocitos · Pocitos, Montevideo · al guardarla \$ 34\.000 · hoy \$ 32\.000 · guardada el 2026-12-20/);
    expect(out.text).toMatch(/Casa .*hoy ya no aparece en el sitio/);
    expect(out.text).toMatch(/Apto en el Centro · Centro, Montevideo · hoy US\$ 89\.000 · https/);
    expect(out.text).toContain('y 2 más: pedí list="autos"');
    expect(out.text).not.toMatch(/gone|Motos/);
  });

  it("gives one list whole, and names the others for one that is empty", async () => {
    const { account } = fakeAccount({ "GET /api/me/lists": { lists } });
    const { site } = fakeSite(today);
    expect((await mySavedListings(account, site, { list: "autos" })).data).toMatchObject({ lists: [{ list: "autos", total: 12, items: { length: 12 } }] });
    await expect(mySavedListings(account, site, { list: "motos" })).rejects.toThrow(/alquileres, ventas, autos/);
  });

  it("says when today's price could not be read, instead of that the advert is gone", async () => {
    const out = await mySavedListings(fakeAccount({ "GET /api/me/lists": { lists } }).account, fakeSite({}).site, { list: "alquileres" });
    expect(out.text).toContain("No se pudo leer el precio de hoy");
    expect(out.text).not.toContain("ya no aparece");
  });
});
