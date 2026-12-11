import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { boardRows, fetchBoardHtml } from "./board";

/**
 * Nixus Servicios Financieros (BCU 2587). La portada repite la misma tabla tres veces (cinta,
 * carrusel y bloque); cada fila `tr.cotizacion` dice la moneda también en la clase del ícono
 * (`i.moneda.dolarUs`), que es lo que se lee: no depende de tildes ni de `&nbsp;`.
 */
class Nixus extends Cambio {
  name = "Nixus";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2587";
  website = "https://www.nixus.com.uy/";
  favicon = "https://www.nixus.com.uy";
  conversions = {
    dolarUs: { code: "USD", type: "" },
    pesoAr: { code: "ARS", type: "" },
    real: { code: "BRL", type: "" },
    euro: { code: "EUR", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const $ = load(await fetchBoardHtml(this.website));
    const known = Object.keys(this.conversions);
    const cells = $("tr.cotizacion")
      .map((_i, tr) => {
        const icon = ($(tr).find("i.moneda").attr("class") ?? "").split(/\s+/);
        const label = known.find((k) => icon.includes(k)) ?? "";
        return { label, buy: $(tr).find("td.compra").text(), sell: $(tr).find("td.venta").text() };
      })
      .get();
    return boardRows("nixus", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default Nixus;
