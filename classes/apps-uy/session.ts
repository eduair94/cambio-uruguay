// El Chrome de las capturas, que se reemplaza después de una falla.
//
// Una web puede colgar o matar la pestaña, y con ella las capturas de todas las que siguen: el
// 23/12/2026 bodasimple.uy en celular agotó los 45 s y las 38 fichas siguientes salieron con «Session
// closed» sobre la misma pestaña muerta. Con `discard()` después de cada falla, la siguiente arranca en
// un Chrome nuevo. Nunca hay dos a la vez, y `maxLaunches` corta si el que falla es Chrome y no una web.
import type { Browser, Page } from "../rentals/sources/social/chrome";

export type Launch = () => Promise<{ browser: Browser; page: Page } | null>;

const CLOSE_TIMEOUT_MS = 10_000;

/** Cierra un Chrome aunque esté colgado: si `close()` no contesta, termina su proceso. */
async function closeBrowser(browser: Browser): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const closed = await Promise.race([
    Promise.resolve(browser.close()).then(() => true, () => false),
    new Promise<boolean>(resolve => {
      timer = setTimeout(() => resolve(false), CLOSE_TIMEOUT_MS);
    }),
  ]);
  clearTimeout(timer);
  if (!closed) browser.process?.()?.kill("SIGKILL");
}

export class CaptureSession {
  private current: { browser: Browser; page: Page } | null = null;
  private launches = 0;

  constructor(
    private readonly launch: Launch,
    private readonly maxLaunches = 10,
  ) {}

  /** La pestaña en uso, o una nueva si no hay. null = Chrome no arranca o ya se reemplazó demasiado. */
  async page(): Promise<Page | null> {
    if (!this.current && this.launches < this.maxLaunches) {
      this.launches++;
      this.current = await this.launch();
      if (!this.current) this.launches = this.maxLaunches;
    }
    return this.current?.page ?? null;
  }

  /** Descarta el Chrome actual: el próximo `page()` abre otro. También es el cierre del final. */
  async discard(): Promise<void> {
    const chrome = this.current;
    this.current = null;
    if (chrome) await closeBrowser(chrome.browser);
  }
}
