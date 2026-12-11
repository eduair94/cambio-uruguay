import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { boardRows, fetchBoardHtml } from "./board";

/**
 * VAL Servicios Financieros (BCU 2556, 12 sucursales). La página «Cotizaciones del día» llega
 * vacía y la llena con AJAX desde `mvdexchange/acotizaciondeldia.aspx`, un fragmento con una
 * tabla (moneda en un `strong`, montos con coma y cuatro decimales). Se lee ese fragmento.
 *
 * Las monedas que siguen a las cuatro de siempre no son pizarra en pesos: «Libra UK» 51,7452 /
 * 0,0163 o «Guaraní Paraguay» 0,0058 / 134,1723 mezclan cotización y paridad en la misma fila,
 * con la venta por debajo de la compra. Por eso el mapa tiene sólo esas cuatro.
 */
class Val extends Cambio {
  name = "VAL Servicios Financieros";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2556";
  website = "https://www.valsf.com.uy/Servicios-Online/Cotizaciones-del-dia-uc3865";
  /** El fragmento que esa página pide por AJAX; `website` es lo que ve una persona. */
  private boardUrl = "https://www.valsf.com.uy/mvdexchange/acotizaciondeldia.aspx";
  favicon = "https://www.valsf.com.uy";
  conversions = {
    "Dólar USA": { code: "USD", type: "" },
    "Peso Argentino": { code: "ARS", type: "" },
    Real: { code: "BRL", type: "" },
    Euros: { code: "EUR", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const $ = load(await fetchBoardHtml(this.boardUrl));
    const cells = $("table tbody tr")
      .map((_i, tr) => {
        const td = $(tr).children("td");
        return { label: td.eq(0).find("strong").text(), buy: td.eq(1).text(), sell: td.eq(2).text() };
      })
      .get();
    return boardRows("val", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default Val;
