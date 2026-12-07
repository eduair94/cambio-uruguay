// La sesión del dueño en Mercado Libre para el gesto "Ver teléfono", que la API pública no da.
//
// Medido el 2026-12-07 con las cookies reales del dueño: la ficha llega con `"isGuest":false` y
// `button` de WhatsApp; al tocarlo el sitio pide
// `/p/api/items/<id>/contact-info/whatsapp` con un token de reCAPTCHA Enterprise minteado por su
// propio widget, y contesta `{"success":true,"whatsapp":{"target":"https://wa.me/598…"}}`. Mintear
// el token por fuera NO alcanza (403, probado con y sin `x-requested-with`, con todas las acciones):
// se toca el botón y se lee la respuesta. `origin` de lo que se guarda es `ml_session`.
//
// El límite es de la CUENTA y es diario: pasadas unas pocas revelaciones el endpoint contesta
// `{"display_message":"Superaste el límite de contactos diarios…"}`. Por eso el job corta ahí.
//
// El número no se inventa ni se copia de un aviso a otro: sale de la respuesta de ese aviso.
import fs from "node:fs";
import path from "node:path";
import { launchChrome, sleep, type Browser, type Page } from "../../rentals/sources/social/chrome";
import { proxyList, proxyUrlOf } from "../sources/proxy";
import type { CarPhone } from "./phones";

export const ML_CONTACTS_COOKIES =
  process.env.ML_CONTACTS_COOKIES || path.join(process.cwd(), "ml-cookies.json");
export const ML_LIMIT_MARKER = "límite de contactos diarios";
const WALL = /captcha\/wall|web-risk-verification/;

export interface SessionCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "Strict" | "Lax" | "None";
}

/** Sólo lo que Chrome acepta: nombre, valor, dominio de Mercado Libre y un SameSite válido. */
export function parseSessionCookies(raw: unknown): SessionCookie[] {
  if (!Array.isArray(raw)) return [];
  const cookies: SessionCookie[] = [];
  for (const item of raw) {
    const row = item as Record<string, unknown>;
    const name = typeof row.name === "string" ? row.name : "";
    const value = typeof row.value === "string" ? row.value : "";
    const domain = typeof row.domain === "string" ? row.domain : "";
    if (!name || !value || !/^\.?(?:[\w-]+\.)*mercadolibre\.com\.uy$/i.test(domain)) continue;
    const sameSite =
      row.sameSite === "no_restriction" || row.sameSite === "None"
        ? "None"
        : row.sameSite === "strict" || row.sameSite === "Strict"
          ? "Strict"
          : "Lax";
    cookies.push({
      name,
      value,
      domain,
      path: typeof row.path === "string" && row.path.startsWith("/") ? row.path : "/",
      secure: sameSite === "None" || row.secure !== false,
      httpOnly: row.httpOnly === true,
      sameSite,
    });
  }
  return cookies;
}

export function loadSessionCookies(file = ML_CONTACTS_COOKIES): SessionCookie[] {
  try {
    return parseSessionCookies(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return [];
  }
}

export type MlAnswer = "ok" | "limit" | "captcha" | "empty";

/** `https://wa.me/59895007515?text=…` → `+59895007515`. Sólo celular y fijo uruguayos. */
export function parseMlWhatsapp(payload: unknown): CarPhone | null {
  const target = (payload as { whatsapp?: { target?: unknown } } | null)?.whatsapp?.target;
  if (typeof target !== "string") return null;
  const digits = target
    .replace(/^https?:\/\/[^/]+\/?/, "")
    .replace(/\?.*$/, "")
    .replace(/\D/g, "");
  const national = digits.startsWith("598") ? digits.slice(3) : digits;
  if (!/^(?:9[1-9]\d{6}|[24]\d{7}|0800\d{4})$/.test(national)) return null;
  return { value: `+598${national}`, mobile: national.startsWith("9") };
}

export function classifyMlAnswer(status: number | null, payload: unknown): MlAnswer {
  if (status === null) return "empty";
  const text = JSON.stringify(payload ?? {});
  if (new RegExp(ML_LIMIT_MARKER, "i").test(text)) return "limit";
  if ((payload as { recaptcha?: { public_key?: unknown } } | null)?.recaptcha?.public_key) return "captcha";
  if (status === 200 && parseMlWhatsapp(payload)) return "ok";
  return "empty";
}

/** Toca WhatsApp (o "Ver teléfono") y espera la respuesta del aviso, sin abrir ni seguir el popup. */
export async function revealMlPhone(
  page: Page,
  timeoutMs = 9000
): Promise<{ answer: MlAnswer; phone: CarPhone | null }> {
  let status: number | null = null;
  let payload: unknown = null;
  const listener = async (response: {
    url(): string;
    status(): number;
    json(): Promise<unknown>;
  }) => {
    if (!/contact-info\/(?:whatsapp|show-phones)/.test(response.url())) return;
    const json = await response.json().catch(() => null);
    if (status === null || payload === null) {
      status = response.status();
      payload = json;
    }
  };
  page.on("response", listener);
  try {
    // El manejador lo engancha React después de hidratar: un clic temprano no dispara nada. Se
    // reintenta mientras no haya respuesta, que es lo que separa un aviso sin número de una ficha
    // que todavía no terminó de armarse.
    for (let attempt = 0; attempt < 3 && payload === null; attempt++) {
      if (attempt) await sleep(1500);
      await page.evaluate(() => {
        const button = [...document.querySelectorAll("button")].find(el =>
          /whatsapp/i.test(el.textContent || "")
        ) as HTMLButtonElement | undefined;
        if (button) {
          button.click();
          return;
        }
        const anchor = [...document.querySelectorAll("a.ui-pdp-media__action")].find(el =>
          /tel[eé]fono/i.test(el.textContent || "")
        ) as HTMLAnchorElement | undefined;
        anchor?.click();
      });
      const deadline = Date.now() + Math.min(timeoutMs, 4000);
      while (payload === null && Date.now() < deadline) await sleep(250);
    }
    return { answer: classifyMlAnswer(status, payload), phone: parseMlWhatsapp(payload) };
  } finally {
    page.off("response", listener);
  }
}

/** La ficha con `"isGuest":true` es la sesión caída: no es un aviso sin número. */
export async function pageIsAnonymous(page: Page): Promise<boolean> {
  const html = await page.content().catch(() => "");
  return /"isGuest":true/.test(html);
}

/** El muro de riesgo se abre solo en unos segundos; si no, no es un aviso sin teléfono. */
export async function passRiskWall(page: Page, maxMs = 15_000): Promise<boolean> {
  if (!WALL.test(page.url())) return true;
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    await sleep(500);
    if (!WALL.test(page.url())) return true;
  }
  return false;
}

export interface MlSession {
  browser: Browser;
  page: Page;
  proxy: string;
}

/** Un Chrome nuevo con la sesión cargada, saliendo por el mismo proxy que usa el resto de autos. */
export async function openMlSession(cookies: readonly SessionCookie[]): Promise<MlSession | null> {
  const entry = proxyList()[0] || "";
  const proxy = entry ? proxyUrlOf(entry, process.env.AUTOS_PROXY_AUTH) : process.env.AUTOS_PROXY_URL || "";
  // Chrome rechaza las credenciales dentro de `--proxy-server` (`ERR_NO_SUPPORTED_PROXIES`): van por
  // `page.authenticate` y el flag lleva sólo esquema y host.
  const flag = proxy ? `${new URL(proxy).protocol}//${new URL(proxy).host}` : null;
  const started = await launchChrome(flag, "ML contactos");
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
