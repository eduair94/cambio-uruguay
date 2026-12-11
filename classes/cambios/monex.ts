import { load } from "cheerio";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { boardRows, fetchBoardHtml } from "./board";

/**
 * Monex Servicios Financieros (BCU 2450). La portada trae `table.cotizaciones-table` con la
 * leyenda «Fecha de vigencia: dd/mm/aaaa» y la aclaración «Válidas únicamente para Casa
 * Central». Si la fecha de vigencia tiene más de `MAX_AGE_DAYS` no se publica: la casa misma
 * dice que esos precios ya no rigen.
 */
const MAX_AGE_DAYS = 7;

export function monexValidity(html: string): Date | null {
  const m = /Fecha de vigencia:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(html);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12));
}

class Monex extends Cambio {
  name = "Monex";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2450";
  website = "https://www.monex.com.uy/";
  favicon = "https://www.monex.com.uy";
  conversions = {
    DOLAR: { code: "USD", type: "" },
    ARG: { code: "ARS", type: "" },
    REAL: { code: "BRL", type: "" },
    EURO: { code: "EUR", type: "" },
  };

  async get_data(): Promise<CambioObj[]> {
    const html = await fetchBoardHtml(this.website);
    const validity = monexValidity(html);
    if (validity && Date.now() - validity.getTime() > MAX_AGE_DAYS * 86_400_000) {
      throw new Error(`monex: la pizarra dice «Fecha de vigencia» ${validity.toISOString().slice(0, 10)}`);
    }
    const $ = load(html);
    const cells = $("table.cotizaciones-table tr")
      .map((_i, tr) => {
        const td = $(tr).children("td");
        return { label: td.eq(0).text(), buy: td.eq(1).text(), sell: td.eq(2).text() };
      })
      .get();
    return boardRows("monex", cells, this.conversions, (v) => this.fix_money(v));
  }
}

export default Monex;
