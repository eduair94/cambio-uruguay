import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { boardRows, fetchBoardHtml } from "./board";

/**
 * Delta Servicios Financieros (BCU 2564). La portada trae la tabla entera en
 * `#cotizaciones-todas` (moneda en la segunda celda, compra y venta en la tercera y la cuarta).
 * La misma tabla lleva filas que no son pizarra de mostrador —«Usd Tt Bco Local» 22,72/75,00,
 * «$ Bco Local Canje»— y monedas con diferencial de 30 %: se publican sólo las cuatro de siempre.
 */
class Delta extends Cambio {
  name = "Delta Servicios Financieros";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2564";
  website = "https://www.delta.uy/";
  favicon = "https://www.delta.uy";
  conversions = {
    "Dolares Americanos": { code: "USD", type: "" },
    "Pesos Argentinos": { code: "ARS", type: "" },
    Reales: { code: "BRL", type: "" },
    Euros: { code: "EUR", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const $ = load(await fetchBoardHtml(this.website));
    const cells = $("#cotizaciones-todas table tbody tr")
      .map((_i, tr) => {
        const td = $(tr).children("td");
        return { label: td.eq(1).text(), buy: td.eq(2).text(), sell: td.eq(3).text() };
      })
      .get();
    return boardRows("delta", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default Delta;
