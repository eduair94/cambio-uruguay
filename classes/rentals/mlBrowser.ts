// La ficha de Mercado Libre detrás del muro antibots, por un Chrome real de la casa (RENTALS_ML_CDP).
//
// Desde 2026-12-30 ML contesta a la IP del box con `/captcha/wall/web-risk-verification` y, tras
// pasarlo, con `/gz/account-verification`: la página se sirve igual, pero el pase depende del
// cliente que lo ganó (TLS y JS de un Chrome; medido con curl y undici desde el box, con cookies
// válidas: los dos vuelven al muro). Por eso la lectura no se hace con fetch sino con el mismo
// navegador que resolvió, como listaspam.
//
// El Chrome vive en el PC de la casa y llega por `ssh -R 127.0.0.1:9333` (tools/ml-bridge). El muro
// se pasa solo, sin clic: la página ejecuta reCAPTCHA Enterprise invisible y su `assessment`
// contesta `{"verdict":"continue"}`. Si el pase no llega en unos minutos,
// devuelve null como cualquier otra falla (net.ts).
import puppeteer, { type Browser, type Page } from "puppeteer-core";

/**
 * El Chrome del túnel. `RENTALS_ML_CDP` lo cambia y `off` vuelve a pedir con fetchText, como antes;
 * por defecto va el puerto del túnel (`tools/ml-bridge`), que el deploy no tiene forma de inyectar
 * en un job de pm2 ya registrado.
 */
const DEFAULT_CDP = "http://127.0.0.1:9333";
export function mlBrowserConfigured(): boolean {
  return process.env.RENTALS_ML_CDP?.trim() !== "off";
}
const cdpUrl = (): string => process.env.RENTALS_ML_CDP?.trim() || DEFAULT_CDP;

const GOTO_MS = Number(process.env.RENTALS_ML_GOTO_MS) || 40_000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
/** Lo que trae la ficha útil; con esto alcanza para no devolver un esqueleto. */
const CONTENT_SELECTOR = ".ui-pdp-specs__table, .ui-pdp-description__content, #specifications, .ui-pdp-title";

let browser: Browser | null = null;
let page: Page | null = null;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Cuando Google pide imágenes la corrida no puede sola. Con `RENTALS_ML_CAPTCHA_KEY` (2captcha) se
 * resuelve reCAPTCHA Enterprise por API y se inyecta el token; sin clave, la lectura falla.
 */
async function solveWith2captcha(tab: Page, sitekey: string): Promise<boolean> {
  const key = process.env.RENTALS_ML_CAPTCHA_KEY?.trim();
  if (!key) return false;
  const pageUrl = tab.url();
  const created = await fetch("https://2captcha.com/in.php", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ key, method: "userrecaptcha", googlekey: sitekey, pageurl: pageUrl, enterprise: "1", action: "wall_v2", json: "1" }),
    signal: AbortSignal.timeout(20_000),
  })
    .then((response) => response.json() as Promise<{ status?: number; request?: string }>)
    .catch(() => null);
  if (!created || created.status !== 1 || !created.request) return false;
  let token: string | null = null;
  for (let i = 0; i < 40 && !token; i++) {
    await sleep(5000);
    const answer = await fetch(`https://2captcha.com/res.php?key=${encodeURIComponent(key)}&action=get&id=${encodeURIComponent(created.request)}&json=1`, {
      signal: AbortSignal.timeout(15_000),
    })
      .then((response) => response.json() as Promise<{ status?: number; request?: string }>)
      .catch(() => null);
    if (answer?.status === 1 && answer.request) token = answer.request;
  }
  if (!token) return false;
  await tab.evaluate((value) => {
    for (const area of document.querySelectorAll<HTMLTextAreaElement>("textarea[name=g-recaptcha-response], #g-recaptcha-response")) {
      area.value = value;
      area.dispatchEvent(new Event("input", { bubbles: true }));
      area.dispatchEvent(new Event("change", { bubbles: true }));
    }
    // El manejador de la app escucha el callback del widget, no el textarea.
    const clients = (window as any).___grecaptcha_cfg?.clients ?? {};
    for (const client of Object.values<any>(clients)) {
      for (const widget of Object.values<any>(client ?? {})) {
        const callback = widget?.callback;
        if (typeof callback === "function") callback(value);
      }
    }
  }, token);
  return true;
}

/**
 * La página escalada `/captcha/wall` es un clic: una casilla de reCAPTCHA y un botón "Continuar"
 * deshabilitado hasta que el token llega.
 */
async function clickChallenge(tab: Page): Promise<void> {
  const sitekey = await tab
    .evaluate(() => /"captchaSiteKey":"(6L[^"]+)"/.exec(document.documentElement.innerHTML)?.[1] ?? null)
    .catch(() => null);
  const anchor = tab.frames().find((frame) => /\/recaptcha\/.*\/anchor/.test(frame.url()));
  if (anchor) {
    await anchor
      .evaluate(() => {
        const box = document.querySelector<HTMLElement>(".recaptcha-checkbox-border, [role=checkbox]");
        box?.click();
      })
      .catch(() => undefined);
  }
  const button = async (): Promise<string | null> =>
    tab
      .evaluate(() => {
        const found = [...document.querySelectorAll("button")].find((element) => /continuar/i.test(element.innerText || ""));
        return found ? found.className : null;
      })
      .catch(() => null);
  // El botón se habilita cuando el token está. Si a los 8 s Google pide imágenes y hay clave, se resuelve.
  let solved = false;
  for (let i = 0; i < 130; i++) {
    await sleep(1000);
    const className = await button();
    if (className && !className.includes("disabled")) {
      await tab.evaluate(() => {
        const found = [...document.querySelectorAll("button")].find((element) => /continuar/i.test(element.innerText || ""));
        found?.click();
      });
      return;
    }
    if (!solved && i === 8 && sitekey) solved = await solveWith2captcha(tab, sitekey);
  }
}

async function open(): Promise<Page> {
  const url = cdpUrl();
  browser = await puppeteer.connect({ browserURL: url, defaultViewport: { width: 1280, height: 900 } });
  browser.on("disconnected", () => {
    browser = null;
    page = null;
  });
  page = await browser.newPage();
  await page.setUserAgent(UA);
  // En segundo plano el reCAPTCHA se frena: la pestaña va adelante.
  await page.bringToFront().catch(() => undefined);
  return page;
}

async function current(): Promise<Page> {
  if (page && browser?.connected) return page;
  return open();
}

/** El muro, por URL o por lo que la página trae: el 302 a veces no llega a la barra de direcciones. */
const walledUrl = (url: string): boolean => /\/captcha\/wall|account-verification/.test(url);
const wallHtml = (html: string): boolean => /abuse-captcha-container|captchaSiteKey|Por seguridad, complet/i.test(html);
const isWall = async (tab: Page): Promise<boolean> => walledUrl(tab.url()) || wallHtml(await tab.content().catch(() => ""));
/**
 * El HTML de la ficha, ya pasado el muro; null si no se pasó o no hay ficha. El llamador cierra con
 * `closeMlBrowser` al terminar la corrida.
 */
export async function readMlPage(url: string): Promise<string | null> {
  let tab: Page;
  try {
    tab = await current();
  } catch {
    return null;
  }
  try {
    await tab.goto(url, { waitUntil: "domcontentloaded", timeout: GOTO_MS });
  } catch {
    // Un timeout de carga no descarta la página: puede haber pintado la ficha igual.
    if (!page) return null;
  }
  // Hasta ~3 min: el muro blando se va solo y el escalado espera un clic (y, si hay clave, un solver).
  let clicked = false;
  for (let i = 0; i < 200 && (await isWall(tab)); i++) {
    if (!clicked && walledUrl(tab.url())) {
      clicked = true;
      await clickChallenge(tab);
      continue;
    }
    await sleep(900);
  }
  if (await isWall(tab)) return null;
  await tab.waitForSelector(CONTENT_SELECTOR, { timeout: 8_000 }).catch(() => undefined);
  if (await isWall(tab)) return null;
  return tab.content();
}

/**
 * La galería entera del aviso que está abierto: el mismo pedido que hace el botón "21 Fotos" de la
 * página, desde la misma pestaña. El HTML de la ficha lista cinco de N (medido el 2026-12-31 en tres
 * avisos: 21, 13 y 21 fotos, 0,4 a 3,8 s). null si no contesta: la ficha ya leída vale igual.
 */
export async function readMlGallery(itemId: string): Promise<string | null> {
  if (!page || (await isWall(page)) || !/^ML[A-Z]\d{6,15}$/.test(itemId)) return null;
  return page
    .evaluate(async (id) => {
      const answer = await fetch(`/vis-modals/gallery/${id}?parent_origin=${encodeURIComponent(location.origin)}`, { signal: AbortSignal.timeout(15_000) });
      return answer.ok ? answer.text() : null;
    }, itemId)
    .catch(() => null);
}

export async function closeMlBrowser(): Promise<void> {
  await page?.close().catch(() => undefined);
  page = null;
  browser?.disconnect();
  browser = null;
}
