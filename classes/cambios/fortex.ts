import axios from "axios";
import moment from "moment-timezone";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";
import { MongooseServer, Schema } from "../database";
import { loadPushedPage } from "../pushedpages/store";

const API_URL = "https://www.fortex.com.uy/api/ex";

/**
 * Las filas de la respuesta de /api/ex, como texto o ya leída. Un desafío de Cloudflare (HTML) o un
 * JSON sin cotizaciones da cero filas: POST /rates/page/:origin la usa para rechazarlos.
 */
export function fortexRows(body: unknown): CambioObj[] {
  let data: any = body;
  if (typeof body === "string") {
    try {
      data = JSON.parse(body);
    } catch {
      return [];
    }
  }
  const conversions = data?.conversions ?? {};
  const sells = data?.visual_conversions?.UYU ?? {};
  return Object.keys(conversions)
    .filter((code) => code !== "UYU" && conversions[code]?.UYU > 0 && sells[code] > 0)
    .map((code) => ({ code, type: "", name: "", buy: conversions[code].UYU, sell: sells[code] }));
}

class CambioFortex extends Cambio {
  name = "Fortex";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2452";
  website = "https://www.fortex.com.uy";
  favicon = "https://www.fortex.com.uy";
  dbFortex: MongooseServer;

  constructor(origin?:string) {
    super(origin);
    this.dbFortex = MongooseServer.getInstance(
      "fortex_conversions",
      new Schema(
        {
          date: { type: Date, required: true },
        },
        { strict: false }
      )
    );
  }

  async get_conversions(date: Date) {
    const response: any = await this.dbFortex.findEntry({ date });
    return response;
  }

  /**
   * Desde el 30/12/2026 Cloudflare le contesta 403 al VPS y 200 a una conexión de hogar: si el
   * pedido directo falla, se lee la copia que empuja el mini PC (scripts/casa-push).
   */
  private async fetch_rates(): Promise<any> {
    try {
      return await axios.get(API_URL).then((res) => res.data);
    } catch (error) {
      const pushed = await loadPushedPage(this.origin);
      if (!pushed) throw error;
      return JSON.parse(pushed);
    }
  }

  async get_data(): Promise<CambioObj[]> {
    const result = await this.fetch_rates();
    const items = fortexRows(result);
    if (!items.length) throw new Error("fortex: /api/ex contestó sin cotizaciones");
    const fortex_conversions = result.visual_conversions;
    // Ensure date is in Uruguay timezone for consistency
    const date = moment.tz("America/Montevideo").startOf("day").toDate();
    await this.dbFortex.getAnUpdateEntry({ date }, fortex_conversions);
    return items;
  }
}

export default CambioFortex;
