// Los teléfonos de InfoCasas con la sesión del dueño (infocasas-cookies.json).
//
// Medido el 2026-12-08: sin sesión el gesto no revela nada; con la sesión, "Llamar" escribe el número
// en el bloque de contacto y "Whatsapp" navega a `wa.me/<número>` (el número sale de la URL). El
// `__NEXT_DATA__` trae `owner.whatsapp_phone` SIN sesión, pero no siempre es el que el sitio sirve:
// en 3 de 8 avisos medidos difería del que revela la UI, así que el JSON es respaldo, no fuente.
//
// 25 avisos seguidos, 2 s entre uno y otro, sin muro ni cupo: la restricción es el reloj, no la cuenta.
import { sessionStateFromHeader, type IcSessionState } from "./sessionGuard";
import fs from "node:fs";
import path from "node:path";
import { launchChrome, sleep, type Browser, type Page } from "../rentals/sources/social/chrome";
import { proxyList, proxyUrlOf } from "../autos/sources/proxy";

export const IC_COOKIES_FILE =
  process.env.PROPERTY_CONTACTS_COOKIES || path.join(process.cwd(), "infocasas-cookies.json");

export interface IcCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "Strict" | "Lax" | "None";
}

export function parseIcCookies(raw: unknown): IcCookie[] {
  if (!Array.isArray(raw)) return [];
  const out: IcCookie[] = [];
  for (const item of raw) {
    const row = item as Record<string, unknown>;
    const name = typeof row.name === "string" ? row.name : "";
    const value = typeof row.value === "string" ? row.value : "";
    const domain = typeof row.domain === "string" ? row.domain : "";
    if (!name || !value || !/^\.?(?:[\w-]+\.)*infocasas\.com\.uy$/i.test(domain)) continue;
    const sameSite =
      row.sameSite === "no_restriction" || row.sameSite === "None"
        ? "None"
        : row.sameSite === "strict" || row.sameSite === "Strict"
          ? "Strict"
          : "Lax";
    out.push({
      name,
      value,
      domain,
      path: typeof row.path === "string" && row.path.startsWith("/") ? row.path : "/",
      secure: sameSite === "None" || row.secure !== false,
      httpOnly: row.httpOnly === true,
      sameSite,
    });
  }
  return out;
}

export function loadIcCookies(file = IC_COOKIES_FILE): IcCookie[] {
  try {
    return parseIcCookies(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return [];
  }
}

/** ` 098813646`, `+598 97 090 772` o `(+598) 2901 2345` → `+598…`. Sólo celular y fijo uruguayos. */
export function parseIcPhone(raw: unknown): string | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  let digits = String(raw).replace(/\D/g, "");
  if (digits.startsWith("00598")) digits = digits.slice(2);
  if (digits.startsWith("598")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^(?:9[1-9]\d{6}|[24]\d{7})$/.test(digits)) return null;
  return `+598${digits}`;
}

/** El JSON del aviso, para el respaldo. `{phone, hasWhatsapp}` del `owner`, sin tocar lo demás. */
export function parseOwnerWhatsapp(html: string): { phone: string | null; hasWhatsapp: boolean } {
  const block = html.match(/"owner":\{[^}]*\}/)?.[0] ?? "";
  return {
    phone: parseIcPhone((block.match(/"whatsapp_phone":"([^"]*)"/) || [])[1]),
    hasWhatsapp: /"has_whatsapp":true/.test(block),
  };
}

/**
 * La cabecera dice "Ingresar" cuando no hay sesión; con sesión muestra el nombre y Notificaciones.
 * El HTML del servidor SIEMPRE trae "Ingresar" y la sesión aparece al hidratar (medido el 2026-12-08:
 * leído enseguida daba anónimo con una sesión válida), así que se espera a que cambie. Una cabecera
 * que nunca aparece es "unknown": la página no cargó (ver sessionGuard.ts).
 */
export async function icSessionState(page: Page, timeoutMs = 20000): Promise<IcSessionState> {
  const deadline = Date.now() + timeoutMs;
  let state: IcSessionState = "unknown";
  do {
    const header = await page.evaluate(() => document.querySelector("header")?.innerText ?? "").catch(() => "");
    state = sessionStateFromHeader(header);
    if (state === "in") return state;
    if (Date.now() < deadline) await sleep(250);
  } while (Date.now() < deadline);
  return state;
}

export type IcAnswer = "ui_whatsapp" | "ui_call" | "page_json" | "empty" | "no-button" | "session";

const numberIn = (text: string): string | null => {
  const match = String(text).match(/llam[aá] ahora[\s\S]{0,160}?(\+?598[\d\s().-]{6,16}|\b09\d[\d\s().-]{5,12})/i);
  return parseIcPhone(match?.[1]);
};

/**
 * Toca el gesto del sitio y lee el número. Primero WhatsApp (la navegación a `wa.me` lo lleva en la
 * URL), después Llamar (lo escribe en el bloque); si la UI no lo da, recién ahí el JSON del aviso.
 */
export async function revealIcPhone(page: Page, timeoutMs = 8000): Promise<{ answer: IcAnswer; phone: string | null }> {
  let wa: string | null = null;
  const listener = (request: { url(): string }) => {
    const url = request.url();
    if (/wa\.me\//.test(url)) wa = parseIcPhone(url.replace(/^.*wa\.me\//, "").replace(/\?.*$/, ""));
  };
  page.on("request", listener);
  try {
    const clicked = await page.evaluate(() => {
        const card = document.querySelector("[class*=contact]");
        card?.scrollIntoView({ block: "center" });
        const el = [...document.querySelectorAll("button, a")].find(candidate =>
          /^whatsapp$/i.test((candidate.textContent || "").trim()),
        ) as HTMLElement | undefined;
        if (!el) return false;
        el.click();
        return true;
      }).catch(() => false);
    if (clicked) {
      const deadline = Date.now() + Math.min(timeoutMs, 2800);
      while (!wa && Date.now() < deadline) await sleep(150);
    }
    if (wa) return { answer: "ui_whatsapp", phone: wa };
    // En venta el gesto abre un modal y no navega: el número queda escrito en la página, no en `wa.me`.
    const modal = await page.evaluate(() => document.body.innerText).catch(() => "");
    const inModal = numberIn(modal);
    if (inModal) return { answer: "ui_whatsapp", phone: inModal };

    // Sin WhatsApp (o el botón no respondió): el teléfono fijo, que se escribe en la tarjeta.
    const called = await page.evaluate(() => {
      const el = [...document.querySelectorAll("button, a")].find(candidate =>
        /^llamar$/i.test((candidate.textContent || "").trim()),
      ) as HTMLElement | undefined;
      if (!el) return false;
      el.click();
      return true;
    }).catch(() => false);
    if (called) {
      await sleep(1800);
      // El número se escribe en el bloque de contacto; se busca por todo el texto del cuerpo porque
      // el bloque no está siempre en el mismo contenedor y la cola se quedaba corta.
      const card = await page.evaluate(() => document.body.innerText).catch(() => "");
      const phone = numberIn(card);
      if (phone) return { answer: "ui_call", phone };
    }

    const html = await page.content().catch(() => "");
    const json = parseOwnerWhatsapp(html);
    if (json.hasWhatsapp && json.phone) return { answer: "page_json", phone: json.phone };
    return { answer: called ? "empty" : "no-button", phone: null };
  } finally {
    page.off("request", listener);
  }
}

export interface IcSession {
  browser: Browser;
  page: Page;
  proxy: string;
}

export async function openIcSession(cookies: readonly IcCookie[]): Promise<IcSession | null> {
  const entry = proxyList()[0] || "";
  const proxy = entry ? proxyUrlOf(entry, process.env.AUTOS_PROXY_AUTH) : process.env.AUTOS_PROXY_URL || "";
  // Chrome no acepta credenciales en `--proxy-server`: van por `page.authenticate`.
  const flag = proxy ? `${new URL(proxy).protocol}//${new URL(proxy).host}` : null;
  const started = await launchChrome(flag, "InfoCasas contactos");
  if (!started) return null;
  try {
    if (proxy) {
      const url = new URL(proxy);
      if (url.username) {
        await started.page.authenticate({
          username: decodeURIComponent(url.username),
          password: decodeURIComponent(url.password),
        });
      }
    }
    await started.page.setCookie(...cookies);
    return { browser: started.browser, page: started.page, proxy: entry || "proxy fijo" };
  } catch (error) {
    await started.browser.close().catch(() => undefined);
    throw error;
  }
}
