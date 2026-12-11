import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { boardRows, fetchBoardHtml } from "./board";

/**
 * Bacacay Servicios Financieros (BCU 2575, 7 sucursales). `cotizaciones.php` trae DOS tablas
 * con el mismo markup (`tr.td-tab-cot`): «Cotizaciones contra Pesos Uruguayos» y, al lado, las
 * paridades contra el dólar («Peso Argentino» 1.500/1.750, «Real» 5,25/5,75). Sólo se lee la
 * primera, ubicada por su título; la segunda publicada como pesos sería un error de 40 veces.
 * Los montos vienen con cuatro decimales («40.3000»).
 */
class Bacacay extends Cambio {
  name = "Bacacay";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2575";
  website = "https://www.bacacaysf.com/cotizaciones.php";
  favicon = "https://www.bacacaysf.com";
  conversions = {
    "Dolar USA": { code: "USD", type: "" },
    Euro: { code: "EUR", type: "" },
    "Peso Argentino": { code: "ARS", type: "" },
    Real: { code: "BRL", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const $ = load(await fetchBoardHtml(this.website));
    const title = $("td.titulo-cot")
      .filter((_i, td) => /contra\s+Pesos\s+Uruguayos/i.test($(td).text()))
      .first();
    const cells = title
      .closest("table")
      .find("tr.td-tab-cot")
      .map((_i, tr) => {
        const td = $(tr).children("td");
        return { label: td.eq(1).text(), buy: td.eq(2).text(), sell: td.eq(3).text() };
      })
      .get();
    return boardRows("bacacay", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default Bacacay;
