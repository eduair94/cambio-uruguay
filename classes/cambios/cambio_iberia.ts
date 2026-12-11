import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { boardRows, fetchBoardHtml } from "./board";

/**
 * Cambio Iberia (empresa de servicios financieros, BCU 2470, 16 sucursales). La portada de
 * WordPress trae la pizarra como una lista `ul.cotizaciones`: cada `li` es bandera, moneda,
 * compra y venta en cuatro `div`. Página en ISO-8859-1.
 */
class CambioIberia extends Cambio {
  name = "Cambio Iberia";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2470";
  website = "https://www.cambioiberia.com/";
  favicon = "https://www.cambioiberia.com";
  conversions = {
    Dólar: { code: "USD", type: "" },
    Euro: { code: "EUR", type: "" },
    Real: { code: "BRL", type: "" },
    Argentino: { code: "ARS", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const $ = load(await fetchBoardHtml(this.website));
    const cells = $("ul.cotizaciones li")
      .not(".titulos-cotizacion")
      .map((_i, li) => {
        const d = $(li).children("div");
        return { label: d.eq(1).text(), buy: d.eq(2).text(), sell: d.eq(3).text() };
      })
      .get();
    return boardRows("cambio_iberia", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default CambioIberia;
