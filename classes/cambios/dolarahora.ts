import axios from "axios";
import { load } from "cheerio";
import fs from "fs";
import path from "path";
import { CambioObj } from "../../interfaces/Cambio";

const DOLAR_AHORA_BASE_URL = "https://dolarahora.uy";
const DOLAR_AHORA_CARDS_URL = `${DOLAR_AHORA_BASE_URL}/cards`;
const DOLAR_AHORA_SESSION_URL = `${DOLAR_AHORA_BASE_URL}/auth/session`;
// Public Firebase web config of the site (shipped in its login page). Minting an
// ID token with it only authenticates a real account, it grants nothing else.
const DOLAR_AHORA_FIREBASE_API_KEY = "AIzaSyDJjfILg6qHDh-V1Ax807Dwn6sH1Hk1bgU";
const DOLAR_AHORA_TOKEN_URL = `https://securetoken.googleapis.com/v1/token?key=${DOLAR_AHORA_FIREBASE_API_KEY}`;
const CACHE_TTL_MS = 60_000;
const SESSION_COOKIE_NAME = "auth_user";
// Firebase refresh token of the scraping account (airaudoeduardo@gmail.com,
// authorized 2026-12-08). It only mints tokens for the `dolarahoruy` Firebase
// project, so it is safe in the public repo; DOLAR_AHORA_REFRESH_TOKEN in the
// environment (or a newer token in the session cache) overrides it after a
// revocation.
const DEFAULT_REFRESH_TOKEN =
  "AMf-vBzux0cz167jYtk68loVuVh1ux3bJFNurxY8UKLD24S5D-WsvyzZQSCLQFIq4RHZKfY0YfVQ2H9RzUKhNDsA6KypXM-7VcKMKQfYWqoZPLGc3e4iMH6BwN8Wv7Kb1dRun4lxQqg101sXQleE3kLms0gBL5ueMReiVwhlAe_3VvBCMelCqA3M1s3EudBqCBLGtDbLJxmNoEV7iRAj2vfUPt7gpMXWpBnIvCchNgvY-74uSNeQVCWANfOQUvZ3VbZ8Fp8LE8E3UPA2SI7s7D5m8VA65BqsUigcGn4AMv50zUv6fQiVbX9VD8CYbZqLWjESsyfqpvHOVL7ys3iG5SWPPLYhZd_WI5bJs356E1K0ml538-Hh35YiOnEAzc6BIyRPHRVt-UYQVQabx_jWUFD20tQyZ_V_sugaJDsvBIFy1pj-6X9w690GkG7inNHPyrLPOAQju7H_";

export type DolarAhoraInstitution =
  | "brou"
  | "scotia"
  | "itau"
  | "santander"
  | "bbva"
  | "prex"
  | "oca";

type InstitutionProfile = {
  /** Origin key used by cambio-uruguay's Mongo/API rows. */
  origin: string;
  /** Hostname of the link DólarAhora renders inside the institution card. */
  host: string;
  /**
   * Row shape the fallback publishes. DólarAhora tracks the *online* rate for
   * the banks (verified against BROU: its card mirrors "Dólar eBROU", not the
   * pizarra), while OCA and Prex quote a single rate for every channel.
   */
  row: Pick<CambioObj, "code" | "type" | "name">;
};

const INSTITUTIONS: Record<DolarAhoraInstitution, InstitutionProfile> = {
  brou: {
    origin: "brou",
    host: "brou.com.uy",
    row: { code: "USD", type: "EBROU", name: "Dólar eBROU" },
  },
  scotia: {
    origin: "scotiabank",
    host: "scotiabank.com.uy",
    row: { code: "USD", type: "TRANSFERENCIA", name: "Dólar online" },
  },
  itau: {
    origin: "itau",
    host: "itau.com.uy",
    row: { code: "USD", type: "TRANSFERENCIA", name: "Dólar online" },
  },
  santander: {
    origin: "santander",
    host: "santander.com.uy",
    row: { code: "USD", type: "TRANSFERENCIA", name: "Dólar online" },
  },
  bbva: {
    origin: "bbva",
    host: "bbva.com.uy",
    row: { code: "USD", type: "TRANSFERENCIA", name: "Dólar online" },
  },
  prex: {
    origin: "prex",
    host: "prexcard.com",
    row: { code: "USD", type: "", name: "Dólar" },
  },
  oca: {
    origin: "oca",
    host: "oca.com.uy",
    row: { code: "USD", type: "", name: "Dólar" },
  },
};

export const DOLAR_AHORA_INSTITUTIONS = Object.keys(
  INSTITUTIONS
) as DolarAhoraInstitution[];

export function getDolarAhoraRateIdentity(
  institution: DolarAhoraInstitution
): { origin: string } & Pick<CambioObj, "code" | "type" | "name"> {
  const profile = INSTITUTIONS[institution];
  return { origin: profile.origin, ...profile.row };
}

const BROWSER_HEADERS = {
  Accept: "text/html, */*; q=0.01",
  "Accept-Language": "es-UY,es;q=0.9",
  Referer: `${DOLAR_AHORA_BASE_URL}/`,
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36",
  "X-Requested-With": "XMLHttpRequest",
};

function parseMoney(value: string): number {
  const compact = value.replace(/[^\d,.-]/g, "");
  const comma = compact.lastIndexOf(",");
  const dot = compact.lastIndexOf(".");
  const normalized =
    comma > dot
      ? compact.replace(/\./g, "").replace(",", ".")
      : compact.replace(/,/g, "");
  return Number.parseFloat(normalized);
}

function labelledMoney(cardText: string, label: "Compra" | "Venta"): number {
  const match = cardText.match(new RegExp(`${label}\\s*\\$?\\s*([\\d.,]+)`, "i"));
  return match ? parseMoney(match[1]) : Number.NaN;
}

export function parseDolarAhoraUsdRate(
  html: string,
  institution: DolarAhoraInstitution
): CambioObj | null {
  if (!html) return null;

  const profile = INSTITUTIONS[institution];
  if (!profile) return null;

  const $ = load(html);
  // Logged-in cards carry the institution in `data-rate-institution`. The
  // hostname anchor is the fallback for the older markup.
  let card = $(`[data-rate-institution="${institution}"]`).first();
  if (card.length === 0) {
    const anchor = $("a[href]")
      .filter((_, element) => {
        const href = $(element).attr("href") || "";
        try {
          return new URL(href).hostname.endsWith(profile.host);
        } catch {
          return false;
        }
      })
      .first();
    if (anchor.length === 0) return null;
    card = anchor.closest(".card") as typeof card;
  }
  if (card.length === 0) return null;

  // A locked card renders its value spans empty, so NaN here is the lock signal.
  const buyText = card.find(".rate-col-buy .rate-value").first().text();
  const sellText = card.find(".rate-col-sell .rate-value").first().text();
  let buy = buyText ? parseMoney(buyText) : Number.NaN;
  let sell = sellText ? parseMoney(sellText) : Number.NaN;

  if (!Number.isFinite(buy) || !Number.isFinite(sell)) {
    const text = card.text().replace(/\s+/g, " ").trim();
    if (!Number.isFinite(buy)) buy = labelledMoney(text, "Compra");
    if (!Number.isFinite(sell)) sell = labelledMoney(text, "Venta");
  }

  if (
    !Number.isFinite(buy) ||
    !Number.isFinite(sell) ||
    buy <= 0 ||
    sell <= 0 ||
    buy >= sell
  ) {
    return null;
  }

  return { ...profile.row, buy, sell };
}

type Session = {
  cookie?: string;
  refreshToken?: string;
};

let session: Session | null = null;

function sessionFilePath(): string {
  return (
    process.env.DOLAR_AHORA_SESSION_FILE ||
    path.join(process.cwd(), "dolarahora_session.json")
  );
}

function loadSession(): Session {
  if (session) return session;

  const envToken = process.env.DOLAR_AHORA_REFRESH_TOKEN?.trim();
  const envCookie = process.env.DOLAR_AHORA_SESSION_COOKIE?.trim();
  let stored: Partial<Session> = {};
  try {
    const file = sessionFilePath();
    if (fs.existsSync(file)) {
      stored = JSON.parse(fs.readFileSync(file, "utf8")) as Session;
    }
  } catch (error) {
    console.warn(
      "DólarAhora: could not read the session cache",
      (error as Error).message
    );
  }

  session = {
    cookie:
      envCookie || (typeof stored.cookie === "string" ? stored.cookie : undefined),
    refreshToken:
      envToken ||
      (typeof stored.refreshToken === "string" ? stored.refreshToken : undefined) ||
      DEFAULT_REFRESH_TOKEN,
  };
  return session;
}

function storeSession(): void {
  try {
    const cache: Session = {
      cookie: session?.cookie,
      refreshToken: session?.refreshToken,
    };
    fs.writeFileSync(sessionFilePath(), JSON.stringify(cache), {
      encoding: "utf8",
      mode: 0o600,
    });
  } catch (error) {
    console.warn(
      "DólarAhora: could not cache the session",
      (error as Error).message
    );
  }
}

function authCookieFrom(setCookie: unknown): string | null {
  const list = Array.isArray(setCookie)
    ? setCookie
    : typeof setCookie === "string"
    ? [setCookie]
    : [];
  for (const raw of list) {
    const firstPart = String(raw).split(";", 1)[0];
    if (firstPart.startsWith(`${SESSION_COOKIE_NAME}=`)) return firstPart;
  }
  return null;
}

/**
 * Trades the stored Firebase refresh token for a fresh ID token and then for
 * the site's own 30-day session cookie. DólarAhora hides six of the seven
 * institution cards from anonymous visitors, so without this the fallback only
 * ever reads BROU.
 */
async function createSession(): Promise<string | null> {
  const refreshToken = loadSession().refreshToken;
  if (!refreshToken) {
    console.warn(
      "DólarAhora: no session cookie and no DOLAR_AHORA_REFRESH_TOKEN configured"
    );
    return null;
  }

  try {
    const tokenResponse = await axios.post(
      DOLAR_AHORA_TOKEN_URL,
      new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }).toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": BROWSER_HEADERS["User-Agent"],
        },
        timeout: 20000,
        validateStatus: () => true,
      }
    );

    const tokenPayload =
      typeof tokenResponse.data === "string"
        ? JSON.parse(tokenResponse.data)
        : tokenResponse.data;
    const idToken = tokenPayload?.id_token;
    if (tokenResponse.status !== 200 || typeof idToken !== "string") {
      console.warn(
        `DólarAhora: token refresh failed with HTTP ${tokenResponse.status}`
      );
      return null;
    }

    const sessionResponse = await axios.post(
      DOLAR_AHORA_SESSION_URL,
      JSON.stringify({ idToken }),
      {
        headers: {
          Accept: "*/*",
          "Content-Type": "application/json",
          Referer: `${DOLAR_AHORA_BASE_URL}/login`,
          "User-Agent": BROWSER_HEADERS["User-Agent"],
        },
        timeout: 20000,
        validateStatus: () => true,
      }
    );

    const cookie = authCookieFrom(sessionResponse.headers?.["set-cookie"]);
    if (sessionResponse.status !== 200 || !cookie) {
      console.warn(
        `DólarAhora: session creation failed with HTTP ${sessionResponse.status}`
      );
      return null;
    }

    session = { ...loadSession(), cookie };
    storeSession();
    return cookie;
  } catch (error) {
    console.warn(
      "DólarAhora: could not authenticate the session",
      (error as Error).message
    );
    return null;
  }
}

async function fetchCardsHtml(): Promise<string | null> {
  const current = loadSession();
  let cookie = current.cookie || (await createSession());
  if (!cookie) return null;

  type CardsResponse = { status: number; html: string | null };

  const request = async (usingCookie: string): Promise<CardsResponse | null> => {
    try {
      const response = await axios.get(DOLAR_AHORA_CARDS_URL, {
        params: {
          institutions: DOLAR_AHORA_INSTITUTIONS.join(","),
          order_field: "buy",
          order_direction: "desc",
        },
        headers: { ...BROWSER_HEADERS, Cookie: usingCookie },
        timeout: 20000,
        validateStatus: () => true,
      });
      return {
        status: response.status,
        html: typeof response.data === "string" ? response.data : null,
      };
    } catch (error) {
      console.warn(
        "DólarAhora: could not fetch the quotation cards",
        (error as Error).message
      );
      return null;
    }
  };

  const first = await request(cookie);
  const unlocked =
    first?.status === 200 &&
    first.html !== null &&
    first.html.includes("rate-card") &&
    !first.html.includes("rate-card--locked");
  if (unlocked) return first.html;
  // A transport failure is not a session problem; the next run will retry.
  if (!first) return null;

  // The six locked cards come back as empty spans under HTTP 200, so the lock
  // has to be read out of the markup rather than a status code. An expired
  // session lands here too (login redirect / 401).
  cookie = await createSession();
  if (!cookie) return first.html;

  const second = await request(cookie);
  return second?.html || first.html;
}

type CardsSnapshot = {
  at: number;
  rates: Partial<Record<DolarAhoraInstitution, CambioObj>>;
};

let snapshot: CardsSnapshot | null = null;
let inFlight: Promise<CardsSnapshot> | null = null;

async function loadCards(): Promise<CardsSnapshot> {
  const rates: CardsSnapshot["rates"] = {};

  const html = await fetchCardsHtml();
  if (html) {
    for (const institution of DOLAR_AHORA_INSTITUTIONS) {
      const rate = parseDolarAhoraUsdRate(html, institution);
      if (rate) rates[institution] = rate;
    }
  }

  // A failed fetch is cached too: several scrapers can fail inside the same
  // sync run and none of them should re-hammer DólarAhora while it is down.
  return { at: Date.now(), rates };
}

async function cards(): Promise<CardsSnapshot> {
  if (snapshot && Date.now() - snapshot.at < CACHE_TTL_MS) return snapshot;
  if (inFlight) return inFlight;

  inFlight = loadCards()
    .then((fresh) => {
      snapshot = fresh;
      return fresh;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function resetDolarAhoraCache(): void {
  snapshot = null;
  inFlight = null;
  session = null;
}

export async function fetchDolarAhoraUsdRate(
  institution: DolarAhoraInstitution
): Promise<CambioObj | null> {
  const { rates } = await cards();
  return rates[institution] || null;
}

export async function withDolarAhoraOnlineRate(
  institution: DolarAhoraInstitution,
  label: string,
  produce: () => Promise<CambioObj[]>
): Promise<CambioObj[]> {
  let rows: CambioObj[] = [];

  try {
    rows = (await produce()) || [];
  } catch (error) {
    console.warn(
      `${label}: own quotation failed; keeping the DólarAhora online rate`,
      (error as Error).message
    );
  }

  const online = await fetchDolarAhoraUsdRate(institution);
  if (!online) {
    console.warn(`${label}: DólarAhora has no valid online USD quote`);
    return rows;
  }

  const alreadyPresent = rows.some(
    (row) => row.code === online.code && row.type === online.type
  );
  if (alreadyPresent) return rows;

  console.log(
    `${label} DólarAhora USD online: buy=${online.buy}, sell=${online.sell}`
  );
  return [...rows, online];
}

/**
 * Runs a casa's own scraper and, when it fails or comes back without a USD
 * quote, publishes the DólarAhora reading for that institution instead of
 * leaving the casa without a dollar for the day. Rows the scraper did return
 * are always kept — the fallback only fills the missing USD slot.
 */
export async function withDolarAhoraFallback(
  institution: DolarAhoraInstitution,
  label: string,
  produce: () => Promise<CambioObj[]>
): Promise<CambioObj[]> {
  let rows: CambioObj[] = [];

  try {
    rows = (await produce()) || [];
  } catch (error) {
    console.warn(
      `${label}: own quotation failed; trying DólarAhora`,
      (error as Error).message
    );
  }

  if (rows.some((row) => row.code === "USD")) return rows;

  const fallback = await fetchDolarAhoraUsdRate(institution);
  if (!fallback) {
    console.warn(`${label}: DólarAhora has no valid USD quote either`);
    return rows;
  }

  console.log(
    `${label} DólarAhora USD fallback: buy=${fallback.buy}, sell=${fallback.sell}`
  );
  return [...rows, fallback];
}
