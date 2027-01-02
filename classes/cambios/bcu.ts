import axios from "axios";
import { load } from "cheerio";
import moment from "moment-timezone";
import { CambioObj } from "../../interfaces/Cambio";
import { fetchCurrentCotizaciones } from "../bcu_soap";
import { bcuAgent } from "../bcurates/refresh";
import { Cambio } from "../cambio";
import { loadPushedPage } from "../pushedpages/store";
class CambioBCU extends Cambio {
  name = "Banco Central del Uruguay";
  website = "https://www.bcu.gub.uy/Estadisticas-e-Indicadores/Paginas/Cotizaciones.aspx";

  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/casas_cambio.aspx";
  favicon = "https://www.bcu.gub.uy";

  get_type(moneda: string) {
    return "";
  }

  conversions = {
    "DLS. USA BILLETE": {
      code: "USD",
      type: "BILLETE",
    },
    "DLS. USA CABLE": {
      code: "USD",
      type: "CABLE",
    },
    "DLS.PROMED.FONDO": {
      code: "USD",
      type: "PROMED.FONDO",
    },
    "PESO ARG.BILLETE": {
      code: "ARS",
      type: "BILLETE",
    },
    "REAL BILLETE": {
      code: "BRL",
      type: "BILLETE",
    },
    "UNIDAD INDEXADA": {
      code: "UI",
      type: "",
    },
    "UNIDAD PREVISIONAL": {
      code: "UP",
      type: "",
    },
    "UNIDAD REAJUSTAB": {
      code: "UR",
      type: "",
    },
    EURO: { code: "EUR", type: "" },
    "LIBRA ESTERLINA": { code: "GBP", type: "" },
    "FRANCO SUIZO": { code: "CHF", type: "" },
    GUARANI: { code: "PYG", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    // SOAP is the primary source: it's a stable API, immune to the HTML redesigns
    // that have silently broken the scrape before. Fall back to the HTML page only
    // if SOAP fails or returns nothing.
    try {
      const quotes = await fetchCurrentCotizaciones();
      if (quotes.length > 0) {
        return quotes.map((q) => ({
          code: q.code,
          type: q.type,
          name: q.name,
          buy: q.buy,
          sell: q.sell,
        }));
      }
    } catch (e) {
      console.error("BCU SOAP failed, falling back to HTML scrape:", (e as Error).message);
    }
    return this.get_data_html();
  }

  /**
   * Since 2027-01-01 the BCU drops every connection from outside Uruguay, the VPS included, and
   * answers a home one: the mini PC pushes the page (scripts/casa-push) and that copy goes first.
   */
  async get_data_html(): Promise<CambioObj[]> {
    const pushed = await loadPushedPage(this.origin);
    const html = pushed ?? (await axios.get(this.website, { httpsAgent: bcuAgent() }).then((res) => res.data));
    return this.today_rows(this.page_rows(html));
  }

  /** Every quote on the page with its own date, today's or not: POST /rates/page/bcu checks with this. */
  page_rows(html: string): Array<CambioObj & { fecha: string }> {
    const $ = load(html);
    // 2025 redesign: rows live in tbody[id*='lstCotizaciones'] with class-based cells
    // (td.Moneda / td.Fecha / td.Venta / td.Compra / td.Arbitraje). Select by the
    // presence of td.Moneda so it survives container/id changes.
    return $("tr")
      .filter((i: number, el) => $(el).find("td.Moneda").length > 0)
      .map((i: number, element) => ({
        moneda: $(element).find("td.Moneda").text().trim(),
        fecha: $(element).find("td.Fecha").text().trim(),
        venta: this.fix_money($(element).find("td.Venta").text().trim()),
        compra: this.fix_money($(element).find("td.Compra").text().trim()),
      }))
      .get()
      .filter((el) => this.conversions[el.moneda])
      .map((el) => ({
        ...this.conversions[el.moneda],
        name: el.moneda,
        buy: el.compra,
        sell: el.venta,
        fecha: el.fecha,
      }));
  }

  private today_rows(result: Array<CambioObj & { fecha: string }>): CambioObj[] {
    // The page keeps showing the last closing until the BCU publishes the new one, in the evening,
    // and sync_data stamps every row with today: without this check yesterday's dollar was stored
    // as today's (30/12/2026), and on a holiday nothing would ever overwrite it.
    const today = moment.tz("America/Montevideo").format("DD/MM/YYYY");
    const current = result.filter((el) => el.fecha === today);
    if (result.length > 0 && current.length === 0) {
      throw new Error(`BCU page has no quotes for ${today} (latest: ${result[0]!.fecha})`);
    }
    return current.map(({ fecha, ...row }) => row);
  }
}

export default CambioBCU;
