import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CambioBCU from "../classes/cambios/bcu";
import * as bcuSoap from "../classes/bcu_soap";
import { BCU_CERT_CHAIN } from "../classes/bcurates/certs";
import * as pushedPages from "../classes/pushedpages/store";

beforeEach(() => {
  vi.spyOn(pushedPages, "loadPushedPage").mockResolvedValue(null);
});

// One HTML row in the post-2025-redesign layout the cheerio fallback expects.
const HTML_FIXTURE = `
  <table><tbody>
    <tr>
      <td class="Moneda">DLS. USA BILLETE</td>
      <td class="Fecha">15/06/2026</td>
      <td class="Venta">41,00</td>
      <td class="Compra">40,00</td>
    </tr>
  </tbody></table>
`;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CambioBCU.get_data — SOAP primary", () => {
  it("returns SOAP quotes and does not touch the HTML page when SOAP succeeds", async () => {
    const soapSpy = vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockResolvedValue([
      { date: new Date(), code: "USD", type: "BILLETE", name: "DLS. USA BILLETE", buy: 40.1, sell: 40.1 },
      { date: new Date(), code: "UI", type: "", name: "UNIDAD INDEXADA", buy: 6.5, sell: 6.5 },
    ]);
    const axiosSpy = vi.spyOn(axios, "get");

    const cambio = new CambioBCU("bcu");
    const data = await cambio.get_data();

    expect(soapSpy).toHaveBeenCalledOnce();
    expect(axiosSpy).not.toHaveBeenCalled();
    expect(data).toEqual([
      { code: "USD", type: "BILLETE", name: "DLS. USA BILLETE", buy: 40.1, sell: 40.1 },
      { code: "UI", type: "", name: "UNIDAD INDEXADA", buy: 6.5, sell: 6.5 },
    ]);
  });
});

describe("CambioBCU.get_data — HTML fallback", () => {
  // 23:00 UTC is still 15/06 in Montevideo.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-06-15T23:00:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not store the previous closing as today's when the page is not updated yet", async () => {
    vi.setSystemTime(new Date("2026-06-16T15:00:00Z"));
    vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockRejectedValue(new Error("soap down"));
    vi.spyOn(axios, "get").mockResolvedValue({ data: HTML_FIXTURE });

    await expect(new CambioBCU("bcu").get_data()).rejects.toThrow("no quotes for 16/06/2026 (latest: 15/06/2026)");
  });

  it("keeps only the rows of today when the page mixes dates", async () => {
    vi.setSystemTime(new Date("2026-06-16T15:00:00Z"));
    const ui = `<table><tbody><tr><td class="Moneda">UNIDAD INDEXADA</td><td class="Fecha">16/06/2026</td>
      <td class="Venta">6,5000</td><td class="Compra">6,5000</td></tr></tbody></table>`;
    vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockRejectedValue(new Error("soap down"));
    vi.spyOn(axios, "get").mockResolvedValue({ data: HTML_FIXTURE + ui });

    expect((await new CambioBCU("bcu").get_data()).map((row) => row.code)).toEqual(["UI"]);
  });

  it("reads the copy pushed from the mini PC without asking the BCU, which drops foreign connections", async () => {
    vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockRejectedValue(new Error("soap down"));
    vi.spyOn(pushedPages, "loadPushedPage").mockResolvedValue(HTML_FIXTURE);
    const axiosSpy = vi.spyOn(axios, "get");

    expect(await new CambioBCU("bcu").get_data()).toEqual([
      { code: "USD", type: "BILLETE", name: "DLS. USA BILLETE", buy: 40, sell: 41 },
    ]);
    expect(axiosSpy).not.toHaveBeenCalled();
  });

  it("does not publish a pushed page that still shows the previous closing", async () => {
    vi.setSystemTime(new Date("2026-06-16T15:00:00Z"));
    vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockRejectedValue(new Error("soap down"));
    vi.spyOn(pushedPages, "loadPushedPage").mockResolvedValue(HTML_FIXTURE);

    const bcu = new CambioBCU("bcu");
    await expect(bcu.get_data()).rejects.toThrow("no quotes for 16/06/2026 (latest: 15/06/2026)");
    // The route still accepts it, so /estado says "no quotes for today" and not a timeout.
    expect(bcu.page_rows(HTML_FIXTURE)).toHaveLength(1);
  });

  it("falls back to the HTML scrape when SOAP throws", async () => {
    vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockRejectedValue(new Error("soap down"));
    vi.spyOn(axios, "get").mockResolvedValue({ data: HTML_FIXTURE });

    const cambio = new CambioBCU("bcu");
    const data = await cambio.get_data();

    expect(data).toEqual([
      { code: "USD", type: "BILLETE", name: "DLS. USA BILLETE", buy: 40, sell: 41 },
    ]);
  });

  it("falls back to the HTML scrape when SOAP returns no rows", async () => {
    vi.spyOn(bcuSoap, "fetchCurrentCotizaciones").mockResolvedValue([]);
    const axiosSpy = vi.spyOn(axios, "get").mockResolvedValue({ data: HTML_FIXTURE });

    const cambio = new CambioBCU("bcu");
    const data = await cambio.get_data();

    expect(axiosSpy).toHaveBeenCalledOnce();
    // The page is served without its intermediate certificates: without this agent it never loads.
    expect(axiosSpy.mock.calls[0]![1]?.httpsAgent?.options.ca).toContain(BCU_CERT_CHAIN);
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ code: "USD", type: "BILLETE" });
  });
});
