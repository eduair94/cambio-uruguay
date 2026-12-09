import axios from "axios";
import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { withDolarAhoraFallback } from "./dolarahora";

const BBVA_COTIZACIONES_URL =
  "https://bbvanet.bbva.com.uy/WebInst/Cotizaciones";

const currencies: Record<string, Pick<CambioObj, "code" | "type" | "name">> = {
  USD: { code: "USD", type: "", name: "Dólar" },
  EUR: { code: "EUR", type: "", name: "Euro" },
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

/** Parses BBVA's public quotation table (bbvanet WebInst). */
export function parseBbvaCotizaciones(html: string): CambioObj[] {
  if (!html) return [];

  const $ = load(html);
  const rows: CambioObj[] = [];

  $("table.table_general tbody tr").each((_, element) => {
    const row = $(element);
    const key = row.find("td.currencies_lat").text().trim().toUpperCase();
    const currency = currencies[key];
    if (!currency) return;

    const buy = parseMoney(row.find("td.buy_lat").text());
    const sell = parseMoney(row.find("td.sell_lat").text());
    if (
      !Number.isFinite(buy) ||
      !Number.isFinite(sell) ||
      buy <= 0 ||
      sell <= 0 ||
      buy >= sell
    ) {
      return;
    }

    // A row only publishes once per code; the table is small and stable.
    if (rows.some((rate) => rate.code === currency.code)) return;
    rows.push({ ...currency, buy, sell });
  });

  return rows;
}

class CambioBbva extends Cambio {
  name = "BBVA";
  bcu =
    "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=1153";
  website = "https://www.bbva.com.uy/";
  favicon = "https://www.bbva.com.uy/favicon.ico";

  async get_data(): Promise<CambioObj[]> {
    return withDolarAhoraFallback("bbva", "BBVA", async () => {
      const response = await axios.get(BBVA_COTIZACIONES_URL, {
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "es-UY,es;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
            "(KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36",
        },
        timeout: 20000,
      });
      if (typeof response.data !== "string") return [];
      return parseBbvaCotizaciones(response.data);
    });
  }
}

export default CambioBbva;
