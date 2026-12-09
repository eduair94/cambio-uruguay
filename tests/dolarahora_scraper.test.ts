import fs from "fs";
import os from "os";
import path from "path";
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

import {
  DOLAR_AHORA_INSTITUTIONS,
  fetchDolarAhoraUsdRate,
  parseDolarAhoraUsdRate,
  resetDolarAhoraCache,
  withDolarAhoraFallback,
  withDolarAhoraOnlineRate,
} from "../classes/cambios/dolarahora";
import CambioBbva from "../classes/cambios/bbva";
import Itau from "../classes/cambios/itau";

function card(
  host: string,
  institution: string,
  buy: string,
  sell: string,
  locked = false
): string {
  const value = (text: string) =>
    locked
      ? `<span class="rate-value rate-value--locked" aria-hidden="true"></span>`
      : `<span class="rate-value"><span class="rate-currency">$</span>${text}</span>`;
  return `
  <div class="card rate-card ${locked ? "rate-card--locked" : ""}" data-rate-institution="${institution}">
    <a href="https://www.${host}">${institution}</a>
    <div class="rate-col rate-col-buy"><span>Compra</span>${value(buy)}</div>
    <div class="rate-col rate-col-sell"><span>Venta</span>${value(sell)}</div>
  </div>
`;
}

const CARDS_HTML = `
  <div class="grid">
    ${card("scotiabank.com.uy", "scotia", "39,07", "41,27")}
    ${card("bbva.com.uy", "bbva", "38", "42")}
    ${card("brou.com.uy", "brou", "39,4", "40,9")}
    ${card("santander.com.uy", "santander", "39,44", "40,91")}
    ${card("itau.com.uy", "itau", "39,15", "41,15")}
    ${card("oca.com.uy", "oca", "39,85", "40,45")}
    ${card("prexcard.com", "prex", "39,75", "40,55")}
  </div>
`;

const LOCKED_HTML = `
  <div class="grid">
    ${card("scotiabank.com.uy", "scotia", "", "", true)}
    ${card("bbva.com.uy", "bbva", "", "", true)}
    ${card("brou.com.uy", "brou", "39,4", "40,9")}
    ${card("santander.com.uy", "santander", "", "", true)}
    ${card("itau.com.uy", "itau", "", "", true)}
    ${card("oca.com.uy", "oca", "", "", true)}
    ${card("prexcard.com", "prex", "", "", true)}
  </div>
`;

let sessionFile = "";

function seedSession(cookie: string) {
  fs.writeFileSync(sessionFile, JSON.stringify({ cookie }));
}

function removeSession() {
  try {
    fs.unlinkSync(sessionFile);
  } catch {
    /* ignore */
  }
}

beforeEach(() => {
  sessionFile = path.join(
    os.tmpdir(),
    `dolarahora_session_${process.pid}_${Math.random().toString(36).slice(2)}.json`
  );
  process.env.DOLAR_AHORA_SESSION_FILE = sessionFile;
  process.env.DOLAR_AHORA_REFRESH_TOKEN = "refresh-token";
  removeSession();
  get.mockReset();
  post.mockReset();
  resetDolarAhoraCache();
});

afterEach(() => {
  removeSession();
});

describe("DolarAhora card parser", () => {
  it("extracts Scotiabank online USD independently from the other cards", () => {
    expect(parseDolarAhoraUsdRate(CARDS_HTML, "scotia")).toEqual({
      code: "USD",
      type: "TRANSFERENCIA",
      name: "Dólar online",
      buy: 39.07,
      sell: 41.27,
    });
  });

  it("extracts BBVA online USD independently from the other cards", () => {
    expect(parseDolarAhoraUsdRate(CARDS_HTML, "bbva")).toEqual({
      code: "USD",
      type: "TRANSFERENCIA",
      name: "Dólar online",
      buy: 38,
      sell: 42,
    });
  });

  it("labels Itaú's DólarAhora quote as its online rate", () => {
    expect(parseDolarAhoraUsdRate(CARDS_HTML, "itau")).toEqual({
      code: "USD",
      type: "TRANSFERENCIA",
      name: "Dólar online",
      buy: 39.15,
      sell: 41.15,
    });
  });

  it("reads every supported institution from a single cards response", () => {
    for (const institution of DOLAR_AHORA_INSTITUTIONS) {
      expect(parseDolarAhoraUsdRate(CARDS_HTML, institution)).toBeTruthy();
    }
  });

  it("labels BROU as eBROU because the card mirrors the online rate", () => {
    expect(parseDolarAhoraUsdRate(CARDS_HTML, "brou")).toEqual({
      code: "USD",
      type: "EBROU",
      name: "Dólar eBROU",
      buy: 39.4,
      sell: 40.9,
    });
  });

  it("labels OCA and Prex as the plain rate they quote on every channel", () => {
    expect(parseDolarAhoraUsdRate(CARDS_HTML, "oca")).toMatchObject({
      code: "USD",
      type: "",
      buy: 39.85,
      sell: 40.45,
    });
    expect(parseDolarAhoraUsdRate(CARDS_HTML, "prex")).toMatchObject({
      code: "USD",
      type: "",
      buy: 39.75,
      sell: 40.55,
    });
  });

  it("still understands the older markup without data-rate-institution", () => {
    expect(
      parseDolarAhoraUsdRate(
        `<div class="card"><a href="https://www.bbva.com.uy">BBVA</a>
         <span>Compra</span><span>$</span><span>38</span>
         <span>Venta</span><span>$</span><span>42</span></div>`,
        "bbva"
      )
    ).toMatchObject({ buy: 38, sell: 42 });
  });

  it("rejects missing cards, locked cards and invalid spreads", () => {
    expect(parseDolarAhoraUsdRate("", "bbva")).toBeNull();
    expect(parseDolarAhoraUsdRate(LOCKED_HTML, "bbva")).toBeNull();
    expect(
      parseDolarAhoraUsdRate(
        `<div class="card"><a href="https://www.bbva.com.uy">BBVA</a>
         <span>Compra $42</span><span>Venta $41</span></div>`,
        "bbva"
      )
    ).toBeNull();
  });
});

describe("withDolarAhoraFallback", () => {
  beforeEach(() => {
    seedSession("auth_user=cookie");
    get.mockResolvedValue({ status: 200, data: CARDS_HTML });
  });

  it("keeps the casa's own rows and never calls DólarAhora", async () => {
    const own = [{ code: "USD", type: "", name: "Dólar", buy: 38.9, sell: 41.4 }];

    await expect(
      withDolarAhoraFallback("brou", "BROU", async () => own)
    ).resolves.toEqual(own);
    expect(get).not.toHaveBeenCalled();
  });

  it("fills the USD slot when the scraper returns no dollar", async () => {
    const ars = { code: "ARS", type: "", name: "", buy: 0.02, sell: 0.03 };

    await expect(
      withDolarAhoraFallback("prex", "Prex", async () => [ars])
    ).resolves.toEqual([
      ars,
      { code: "USD", type: "", name: "Dólar", buy: 39.75, sell: 40.55 },
    ]);
  });

  it("falls back when the scraper throws", async () => {
    await expect(
      withDolarAhoraFallback("santander", "Santander", async () => {
        throw new Error("login rejected");
      })
    ).resolves.toEqual([
      {
        code: "USD",
        type: "TRANSFERENCIA",
        name: "Dólar online",
        buy: 39.44,
        sell: 40.91,
      },
    ]);
  });

  it("returns whatever the scraper had when DólarAhora is down too", async () => {
    get.mockRejectedValue(new Error("ECONNRESET"));

    await expect(
      withDolarAhoraFallback("itau", "Itau", async () => [])
    ).resolves.toEqual([]);
  });

  it("serves every casa of a sync run from one cards request", async () => {
    await Promise.all(
      DOLAR_AHORA_INSTITUTIONS.map((institution) =>
        withDolarAhoraFallback(institution, institution, async () => [])
      )
    );

    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe("DólarAhora authentication", () => {
  it("mints a session from the refresh token when it has no cookie", async () => {
    post.mockImplementation(async (url: string) => {
      if (url.includes("securetoken")) {
        return { status: 200, data: { id_token: "id-token" } };
      }
      return {
        status: 200,
        data: { ok: true },
        headers: {
          "set-cookie": ["auth_user=fresh.session; HttpOnly; Max-Age=2592000"],
        },
      };
    });
    get.mockResolvedValue({ status: 200, data: CARDS_HTML });

    await expect(fetchDolarAhoraUsdRate("bbva")).resolves.toMatchObject({
      buy: 38,
      sell: 42,
    });

    expect(post).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[0][1].headers.Cookie).toBe("auth_user=fresh.session");
    expect(
      JSON.parse(fs.readFileSync(sessionFile, "utf8")).cookie
    ).toBe("auth_user=fresh.session");
  });

  it("renews the session when the cards come back locked", async () => {
    seedSession("auth_user=stale");
    post.mockImplementation(async (url: string) => {
      if (url.includes("securetoken")) {
        return { status: 200, data: { id_token: "id-token" } };
      }
      return {
        status: 200,
        data: { ok: true },
        headers: { "set-cookie": ["auth_user=renewed; Path=/"] },
      };
    });
    get
      .mockResolvedValueOnce({ status: 200, data: LOCKED_HTML })
      .mockResolvedValue({ status: 200, data: CARDS_HTML });

    await expect(fetchDolarAhoraUsdRate("scotia")).resolves.toMatchObject({
      buy: 39.07,
      sell: 41.27,
    });

    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[1][1].headers.Cookie).toBe("auth_user=renewed");
  });

  it("renews the session when an expired cookie lands on the login page", async () => {
    seedSession("auth_user=expired");
    post.mockImplementation(async (url: string) => {
      if (url.includes("securetoken")) {
        return { status: 200, data: { id_token: "id-token" } };
      }
      return {
        status: 200,
        data: { ok: true },
        headers: { "set-cookie": ["auth_user=renewed; Path=/"] },
      };
    });
    get
      .mockResolvedValueOnce({
        status: 200,
        data: `<html><body><div class="login-card">Iniciar sesión</div></body></html>`,
      })
      .mockResolvedValue({ status: 200, data: CARDS_HTML });

    await expect(fetchDolarAhoraUsdRate("oca")).resolves.toMatchObject({
      buy: 39.85,
      sell: 40.45,
    });
    expect(get.mock.calls[1][1].headers.Cookie).toBe("auth_user=renewed");
  });

  it("does not renew an already unlocked session", async () => {
    seedSession("auth_user=good");
    get.mockResolvedValue({ status: 200, data: CARDS_HTML });

    await fetchDolarAhoraUsdRate("bbva");

    expect(post).not.toHaveBeenCalled();
  });

  it("uses the baked refresh token when the environment has none", async () => {
    delete process.env.DOLAR_AHORA_REFRESH_TOKEN;
    post.mockImplementation(async (url: string) => {
      if (url.includes("securetoken")) {
        return { status: 200, data: { id_token: "id-token" } };
      }
      return {
        status: 200,
        data: { ok: true },
        headers: { "set-cookie": ["auth_user=baked; Path=/"] },
      };
    });
    get.mockResolvedValue({ status: 200, data: CARDS_HTML });

    await expect(fetchDolarAhoraUsdRate("bbva")).resolves.toMatchObject({
      buy: 38,
      sell: 42,
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[0][1].headers.Cookie).toBe("auth_user=baked");
  });
});

describe("bank scrapers using DólarAhora", () => {
  beforeEach(() => {
    seedSession("auth_user=cookie");
  });

  it("publishes BBVA from its DólarAhora card when the official page is unreadable", async () => {
    get.mockResolvedValue({ status: 200, data: CARDS_HTML });

    await expect(new CambioBbva("bbva").get_data()).resolves.toEqual([
      {
        code: "USD",
        type: "TRANSFERENCIA",
        name: "Dólar online",
        buy: 38,
        sell: 42,
      },
    ]);
  });

  it("keeps Itaú pizarra and appends the internet quote", async () => {
    const xml = `
      <cotizaciones>
        <cotizacion>
          <moneda>US.D</moneda>
          <compra>38,90</compra>
          <venta>41,50</venta>
        </cotizacion>
      </cotizaciones>
    `;
    get.mockImplementation(async (url: string) => {
      if (url === "https://www.itau.com.uy/inst/aci/cotiz.xml") {
        return { status: 200, data: xml };
      }
      if (url === "https://dolarahora.uy/cards") {
        return { status: 200, data: CARDS_HTML };
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    await expect(new Itau("itau").get_data()).resolves.toEqual([
      {
        code: "USD",
        type: "",
        name: "US.D",
        buy: 38.9,
        sell: 41.5,
      },
      {
        code: "USD",
        type: "TRANSFERENCIA",
        name: "Dólar online",
        buy: 39.15,
        sell: 41.15,
      },
    ]);
  });

  it("does not duplicate an online rate already returned by a scraper", async () => {
    get.mockResolvedValue({ status: 200, data: CARDS_HTML });
    const own = [
      {
        code: "USD",
        type: "TRANSFERENCIA",
        name: "Dólar Internet",
        buy: 39.1,
        sell: 41.1,
      },
    ];

    await expect(
      withDolarAhoraOnlineRate("itau", "Itau", async () => own)
    ).resolves.toEqual(own);
  });
});
