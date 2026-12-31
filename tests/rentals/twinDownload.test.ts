import { encode } from "jpeg-js";
import { describe, expect, it } from "vitest";
import { downloadPrints, type DownloadOptions } from "../../classes/rentals/twinDownload";
import type { PhotoOutcome } from "../../classes/rentals/twinStore";

const pixels = Buffer.alloc(120 * 90 * 4, 255);
for (let i = 0; i < 120 * 90; i++) pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = (i % 120) * 2;
const JPEG = encode({ data: pixels, width: 120, height: 90 }, 80).data;

async function run(urls: string[], fetchPhoto: NonNullable<DownloadOptions["fetchPhoto"]>, deadline = Date.now() + 10_000, knownGood: string[] = []) {
  const saved: PhotoOutcome[] = [];
  const batches: number[] = [];
  const hosts = await downloadPrints(urls, { deadline, knownGood, pauseMs: 0, fetchPhoto, save: async rows => { saved.push(...rows); batches.push(rows.length); } });
  return { hosts, batches, saved: new Map(saved.map(row => [row.url, row.print])) };
}
const urls = (host: string, count: number) => Array.from({ length: count }, (_, i) => `https://${host}/${i}.jpg`);

describe("downloadPrints", () => {
  it("guarda la huella, da por perdida la foto borrada y deja la que falló para reintentar", async () => {
    const [ok, gone, blocked, page] = urls("a.example", 4) as [string, string, string, string];
    const { saved, hosts } = await run([ok, gone, blocked, page], async (url, onFailure) => {
      if (url === ok) return JPEG;
      if (url === page) return Buffer.from("<html>mantenimiento</html>");
      onFailure(url === gone ? "HTTP 404" : "HTTP 403");
      return null;
    });
    expect(saved.get(ok)).toMatch(/^[0-9a-f]{16}$/);
    expect(saved.get(gone)).toBe("");
    expect([saved.has(blocked), saved.get(blocked)]).toEqual([true, undefined]);
    expect([saved.has(page), saved.get(page)]).toEqual([true, undefined]);
    expect(hosts.get("a.example")).toEqual({ tried: 4, read: 1, unreadable: 1, failed: 2, down: false });
  });

  it("deja un servidor caído sin culpar a sus fotos, y sigue con los demás", async () => {
    const { saved, hosts } = await run([...urls("caido.example", 500), ...urls("sano.example", 30)], async (url, onFailure) => {
      if (url.includes("sano")) return JPEG;
      onFailure("tiempo agotado (15000 ms)");
      return null;
    });
    expect(hosts.get("caido.example")!.down).toBe(true);
    expect(hosts.get("caido.example")!.tried).toBeLessThan(30);
    expect([...saved.keys()].every(url => url.includes("sano"))).toBe(true);
    expect(saved.size).toBe(30);
  });

  it("si una foto ya leída contesta, las fallas son de las fotos: las anota y sigue con el resto", async () => {
    const list = urls("cdn.example", 60);
    const { saved, hosts } = await run(list, async (url, onFailure) => {
      const position = Number(/(\d+)\.jpg$/.exec(url)![1]);
      if (position >= 40) return JPEG;
      onFailure("HTTP 403");
      return null;
    }, undefined, ["https://cdn.example/999.jpg"]);
    expect(hosts.get("cdn.example")).toMatchObject({ tried: 60, read: 20, failed: 40, down: false });
    expect(list.filter(url => saved.has(url) && saved.get(url) === undefined)).toHaveLength(40);
  });

  it("una foto leída en la corrida prueba que contesta, aunque las guardadas ya no estén", async () => {
    const { hosts } = await run(urls("cdn.example", 60), async (url, onFailure) => {
      const position = Number(/(\d+)\.jpg$/.exec(url)![1]);
      if (position < 5 || (position >= 40 && position < 60)) return JPEG;
      onFailure("HTTP 403");
      return null;
    }, undefined, ["https://cdn.example/997.jpg", "https://cdn.example/998.jpg", "https://cdn.example/999.jpg"]);
    expect(hosts.get("cdn.example")).toMatchObject({ tried: 60, read: 25, failed: 35, down: false });
  });

  it("cuenta juntos los dos nombres de InfoCasas: los atiende el mismo servidor", async () => {
    const list = ["cdn1", "cdn2"].flatMap(cdn => Array.from({ length: 6 }, (_, i) => `https://${cdn}.infocasas.com.uy/repo/img/${cdn}_${i}.jpg`));
    const { hosts } = await run(list, async () => JPEG);
    expect([...hosts.keys()]).toEqual(["cdn2.infocasas.com.uy"]);
    expect(hosts.get("cdn2.infocasas.com.uy")).toMatchObject({ tried: 12, read: 12 });
  });

  it("no pide más de tres a la vez por servidor, guarda por tandas y respeta el tope de tiempo", async () => {
    let active = 0;
    let peak = 0;
    // Fotos borradas: cuentan igual para el ritmo y las tandas, sin decodificar 450 imágenes.
    const { batches, saved } = await run(urls("cdn.example", 450), async (_url, onFailure) => {
      peak = Math.max(peak, ++active);
      await new Promise(resolve => setImmediate(resolve));
      active--;
      onFailure("HTTP 404");
      return null;
    });
    expect(peak).toBe(3);
    expect(batches.length).toBeGreaterThanOrEqual(3);
    expect(saved.size).toBe(450);
    expect((await run(urls("tarde.example", 5), async () => JPEG, Date.now() - 1)).saved.size).toBe(0);
  });
});
