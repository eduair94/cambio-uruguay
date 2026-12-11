import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { BoardCell, boardRows, fetchBoardHtml } from "./board";

/**
 * Brimar Servicios Financieros (BCU 2460). Joomla: la pizarra es un artículo escrito a mano,
 * un `h4` por moneda («Dólar:») y debajo un `p` con compra y venta separadas por «/» o «|».
 */
export function brimarPair(text: string): [string, string] | null {
  const m = /([\d.,]+)\s*[/|]\s*([\d.,]+)/.exec(text);
  return m ? [m[1], m[2]] : null;
}

class Brimar extends Cambio {
  name = "Brimar";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2460";
  website = "https://www.brimar.com.uy/";
  favicon = "https://www.brimar.com.uy";
  conversions = {
    Dólar: { code: "USD", type: "" },
    "Peso Argentino": { code: "ARS", type: "" },
    Real: { code: "BRL", type: "" },
    Euro: { code: "EUR", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const $ = load(await fetchBoardHtml(this.website));
    const cells: BoardCell[] = [];
    $(".tm-article-content h4").each((_i, h4) => {
      const pair = brimarPair($(h4).next("p").text());
      if (pair) cells.push({ label: $(h4).text().replace(/:\s*$/, ""), buy: pair[0], sell: pair[1] });
    });
    return boardRows("brimar", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default Brimar;
