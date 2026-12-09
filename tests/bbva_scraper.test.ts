import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const post = vi.fn();
vi.mock("axios", () => ({
  default: {
    defaults: {},
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
  },
}));

import { resetDolarAhoraCache } from "../classes/cambios/dolarahora";
import CambioBbva, { parseBbvaCotizaciones } from "../classes/cambios/bbva";

const BBVA_URL = "https://bbvanet.bbva.com.uy/WebInst/Cotizaciones";

const OFFICIAL_HTML = `
  <table class="table_general">
    <tbody>
      <tr><td class="currencies_lat">EUR </td><td class="buy_lat">40,37</td><td class="sell_lat lc">48,81</td></tr>
      <tr><td class="currencies_lat">USD </td><td class="buy_lat">39,00</td><td class="sell_lat lc">43,00</td></tr>
    </tbody>
  </table>
`;

const DOLAR_AHORA_HTML = `
  <div class="card rate-card" data-rate-institution="bbva">
    <a href="https://www.bbva.com.uy">BBVA</a>
    <div class="rate-col rate-col-buy"><span>Compra</span><span class="rate-value">40,25</span></div>
    <div class="rate-col rate-col-sell"><span>Venta</span><span class="rate-value">42,01</span></div>
  </div>
`;

const originalCookie = process.env.DOLAR_AHORA_SESSION_COOKIE;

beforeEach(() => {
  process.env.DOLAR_AHORA_SESSION_COOKIE = "auth_user=test";
  get.mockReset();
  post.mockReset();
  resetDolarAhoraCache();
});

afterEach(() => {
  if (originalCookie === undefined) {
    delete process.env.DOLAR_AHORA_SESSION_COOKIE;
  } else {
    process.env.DOLAR_AHORA_SESSION_COOKIE = originalCookie;
  }
});

describe("BBVA public quotation parser", () => {
  it("reads the official USD and EUR rows", () => {
    expect(parseBbvaCotizaciones(OFFICIAL_HTML)).toEqual([
      { code: "EUR", type: "", name: "Euro", buy: 40.37, sell: 48.81 },
      { code: "USD", type: "", name: "Dólar", buy: 39, sell: 43 },
    ]);
  });

  it("drops inverted, empty and unknown rows", () => {
    expect(
      parseBbvaCotizaciones(`
        <table class="table_general"><tbody>
          <tr><td class="currencies_lat">USD</td><td class="buy_lat">43</td><td class="sell_lat">39</td></tr>
          <tr><td class="currencies_lat">EUR</td><td class="buy_lat"></td><td class="sell_lat">48</td></tr>
          <tr><td class="currencies_lat">ARS</td><td class="buy_lat">1</td><td class="sell_lat">2</td></tr>
        </tbody></table>
      `)
    ).toEqual([]);
  });
});

describe("CambioBbva.get_data", () => {
  it("publishes the bank's own page without touching DólarAhora", async () => {
    get.mockResolvedValue({ data: OFFICIAL_HTML });

    await expect(new CambioBbva("bbva").get_data()).resolves.toEqual([
      { code: "EUR", type: "", name: "Euro", buy: 40.37, sell: 48.81 },
      { code: "USD", type: "", name: "Dólar", buy: 39, sell: 43 },
    ]);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][0]).toBe(BBVA_URL);
  });

  it("falls back to DólarAhora when the official page fails", async () => {
    get.mockImplementation(async (url: string) => {
      if (url === BBVA_URL) throw new Error("ECONNRESET");
      return { status: 200, data: DOLAR_AHORA_HTML };
    });

    await expect(new CambioBbva("bbva").get_data()).resolves.toEqual([
      { code: "USD", type: "TRANSFERENCIA", name: "Dólar online", buy: 40.25, sell: 42.01 },
    ]);
  });

  it("fills a missing USD from DólarAhora when only EUR was published", async () => {
    get.mockImplementation(async (url: string) => {
      if (url === BBVA_URL) {
        return {
          data: `<table class="table_general"><tbody>
            <tr><td class="currencies_lat">EUR</td><td class="buy_lat">40,37</td><td class="sell_lat">48,81</td></tr>
          </tbody></table>`,
        };
      }
      return { status: 200, data: DOLAR_AHORA_HTML };
    });

    await expect(new CambioBbva("bbva").get_data()).resolves.toEqual([
      { code: "EUR", type: "", name: "Euro", buy: 40.37, sell: 48.81 },
      { code: "USD", type: "TRANSFERENCIA", name: "Dólar online", buy: 40.25, sell: 42.01 },
    ]);
  });
});
