import axios from "axios";
import { CheerioAPI, load } from "cheerio";
import getDistance from "geolib/es/getDistance";
import https from "https";
import moment from "moment-timezone";
import { CambioObj } from "../interfaces/Cambio";
import { implausibleReason, rateKey, shouldAlert } from "./rate_plausibility";
import { notifyAdmin } from "./notify";
import { MongooseServer, Schema } from "./database";
import { reconcileLocationIds } from "./location_sync";
import {
  detectRateChanges,
  loadLatestRateStates,
  recordRateChanges,
} from "./rate_changes";
moment.tz.setDefault("America/Montevideo");

// Set a default timeout for all axios requests to prevent hanging on unresponsive servers
axios.defaults.timeout = 15000; // 15 seconds

// The BCU currently serves an incomplete certificate chain on some Linux
// hosts. Keep the exception scoped to requests whose URL is hard-coded to the
// official BCU hostname; never weaken TLS for scraper websites in general.
const bcuHttpsAgent = new https.Agent({ rejectUnauthorized: false });

/**
 * La colección de cotizaciones (`cambio-uy`), compartida.
 *
 * Existe como función y no como literal dentro del constructor porque la auditoría entre casas
 * (classes/rate_audit.ts) necesita leer las filas del día SIN construir un scraper. `getInstance`
 * está memoizado por nombre, así que las dos rutas devuelven exactamente la misma instancia.
 */
export function ratesCollection(): MongooseServer {
  const schema = new Schema({
    bcu: { type: String },
    origin: { type: String },
    code: { type: String },
    type: { type: String },
    name: { type: String },
    buy: { type: Number },
    sell: { type: Number },
    date: { type: Date },
  });

  // Esta colección no tenía más índice que `_id`. Medido en producción el 2026-09-04: 243.372
  // documentos y COLLSCAN —`totalDocsExamined: 243372, keysExamined: 0`— en todas sus consultas
  // calientes, que no son pocas:
  //   * `save()` hace `updateOne({origin, date, code, type})` con upsert: un escaneo entero POR FILA,
  //     unas 200 veces cada cinco minutos.
  //   * `auditTodaysRates` lee las filas del día al final de cada corrida.
  //   * `buildRateAnalytics` sirve cada página /historico.
  //   * `reportFrozenQuotes` lee la ventana larga.
  // Los dos índices cubren las dos formas que se consultan y no una tercera hipotética: por serie
  // (origen+moneda+tipo, con la fecha al final para poder recorrerla ordenada) y por fecha sola.
  // `autoIndex` está en su valor por omisión, así que mongoose los crea al iniciar el modelo.
  schema.index({ origin: 1, code: 1, type: 1, date: -1 });
  schema.index({ date: -1 });

  return MongooseServer.getInstance("cambio-uy", schema);
}

abstract class Cambio {
  protected db_suc: MongooseServer;
  protected origin: string;
  protected maps?: string;
  protected bcu: string;
  abstract website: string;
  abstract name: string;
  protected favicon: string;
  protected db: MongooseServer;

  protected async get_web_data() {
    console.log("GET WEB DATA", this.favicon);
    const web_data = await axios.get(this.favicon).then((res) => res.data);
    const $ = load(web_data);
    return {
      origin: this.origin,
      title: $("title").eq(0).text().trim(),
      favicon: $("link[rel='apple-touch-icon']").attr("href"),
    };
  }

  getMaps() {
    if (this.maps) return this.maps;
    return "https://www.google.com.uy/maps/search/" + encodeURI(this.name.toLowerCase());
  }

  async getLocation(n1: string, n2: string) {
    const url = "https://www.bcu.gub.uy/_layouts/15/BCU.Registros/handler/RegistrosHandler.ashx?op=getsucursalbynroinstitucionandnrosucursal";
    const data = { KeyValuePairs: { NroInstitucion: n1, NroSucursal: n2 } };
    const headers = {
      "Content-Type": "application/json; charset=UTF-8",
    };
    const res = await axios
      .post(url, data, { headers, httpsAgent: bcuHttpsAgent })
      .then((res) => res.data);
    return res;
  }

  async updateSuc(id: string, json: any) {
    await this.db_suc.getAnUpdateEntryAlt({ id }, json);
  }

  async createSuc(id: string, json: any) {
    await this.db_suc.getAnUpdateEntryAlt({ id }, json);
  }

  async findSuc(id: string) {
    const res = await this.db_suc.findEntry({ id });
    return res;
  }

  getDistance(origin: { latitude: number; longitude: number }, end: { latitude: number; longitude: number }) {
    return getDistance(origin, end);
  }

  async getLocations($?: CheerioAPI, bcu?: string) {
    if (!bcu) {
      bcu = this.bcu;
    }
    if (!$) {
      const parsedBcuUrl = new URL(bcu);
      if (parsedBcuUrl.hostname !== "www.bcu.gub.uy") {
        throw new Error("Unexpected BCU branch source hostname");
      }
      const res = await axios
        .get(bcu, { httpsAgent: bcuHttpsAgent })
        .then((res) => res.data);
      $ = load(res);
    }
    const locations = $("#lstSucursales tr")
      .map((idx, el) => {
        // El NroSucursal real está en `span.sucursal`; la primera celda es el ordinal de la fila,
        // que coincide sólo mientras el BCU no saltee números.
        return ($(el).find("span.sucursal").first().text() || $(el).find("td span").eq(0).text()).trim();
      })
      .get()
      .filter((n: string) => /^\d+$/.test(n));
    const intNumber = new URL(bcu).searchParams.get("nroinst");
    if (!intNumber) throw new Error("No institution number");
    if (locations.length === 0) {
      throw new Error("BCU returned no branches; refusing to reconcile");
    }

    console.log(this.origin, "Sucursales:", locations.length);
    const details: Array<{ n: string; sucursal: Record<string, unknown> }> = [];
    for (let loc of locations) {
      const locInfo = await this.getLocation(intNumber, loc);
      if (!locInfo?.sucursal) {
        throw new Error(`BCU returned no details for branch ${loc}`);
      }
      details.push({ n: loc, sucursal: locInfo.sucursal });
    }
    return this.applyBcuBranches(intNumber, details, bcu);
  }

  /**
   * Escribe en `bcu_suc` las sucursales que el BCU lista hoy para esta institución y cierra las que
   * dejó de listar. Separado de la lectura para que el job del registro (`sync_bcu_registry.ts`),
   * que ya bajó cada sucursal, no la vuelva a pedir. `details` = el objeto `sucursal` crudo del BCU.
   * Devuelve los departamentos con sucursal.
   */
  async applyBcuBranches(
    intNumber: string,
    details: Array<{ n: string; sucursal: Record<string, unknown>; latitude?: number; longitude?: number }>,
    bcu: string
  ): Promise<string[]> {
    if (details.length === 0) {
      throw new Error("BCU returned no branches; refusing to reconcile");
    }
    const existing = await this.db_suc.allEntries({ origin: this.origin });
    const currentIds = details.map((d) => `${intNumber}-${d.n}`);
    const reconciliation = reconcileLocationIds(
      existing,
      currentIds,
      "bcu",
      (id) => id.startsWith(`${intNumber}-`)
    );
    const existingById = new Map(existing.map((e: any) => [e.id, e]));
    const verifiedAt = new Date();
    const departments: string[] = [];
    for (const { n, sucursal, latitude, longitude } of details) {
      const department = sucursal.Departamento as string | undefined;
      const id = intNumber + "-" + n;
      const status = reconciliation.currentStatusById.get(id) ?? 1;
      const stored: any = existingById.get(id);
      // Coordenadas: sólo se completan si la sucursal no tenía (nunca se pisa una cargada a mano).
      const fillCoords =
        Number.isFinite(latitude) && Number.isFinite(longitude) && !(Number(stored?.latitude) && Number(stored?.longitude));
      await this.db_suc.getAnUpdateEntryAlt(
        { id },
        {
          origin: this.origin,
          ...sucursal,
          status,
          source: "bcu",
          sourceUrl: bcu,
          sourceLastSeenAt: verifiedAt,
          ...(fillCoords ? { latitude, longitude, coordsSource: "google-geocode" } : {}),
          ...(status === 1 ? { closedAt: null, closedSource: null } : {}),
        }
      );
      if (department && !departments.includes(department)) {
        departments.push(department);
      }
    }

    for (const id of reconciliation.idsToClose) {
      await this.db_suc.updateOneAlt(
        { id },
        {
          status: 0,
          closedAt: verifiedAt,
          closedSource: "bcu",
          sourceUrl: bcu,
        }
      );
    }
    console.log(
      this.origin,
      "Sucursales cerradas por reconciliación BCU:",
      reconciliation.idsToClose.length
    );
    return departments;
  }

  constructor(origin?: string) {
    this.origin = origin;
    this.db = ratesCollection();
    this.db_suc = MongooseServer.getInstance(
      "bcu_suc",
      new Schema(
        {
          id: { type: String, unique: true },
          origin: { type: String },
        },
        { strict: false }
      )
    );
  }

  async obtener_datos(): Promise<CambioObj[]> {
    const today = new Date();
    const current_date = this.getCurrentDateObj(today);
    const db: any = await this.db.findEntry({
      origin: this.origin,
      date: current_date,
    });
    return db;
  }
  getCurrentDateObj(today: Date) {
    // Ensure the date is processed in Uruguay timezone for consistency
    return moment.tz(today, "America/Montevideo").startOf("day").toDate();
  }

  async obtener_all_datos_historico(date: Date): Promise<CambioObj[]> {
    const current_date = this.getCurrentDateObj(date);
    const db: any = await this.db.allEntries({
      origin: this.origin,
      date: current_date,
    });
    return db;
  }

  async obtener_datos_historico(date: Date): Promise<CambioObj[]> {
    const current_date = this.getCurrentDateObj(date);
    const db: any = await this.db.findEntry({
      origin: this.origin,
      date: current_date,
    });
    return db;
  }

  fix_money = function (value: string, code = "", cambio = "") {
    let no_dots = value;
    if (code === "XAU") {
      if (cambio === "lafavorita") {
        no_dots = no_dots.replaceAll(",", "");
      } else {
        no_dots = no_dots.replaceAll(".", "");
      }
    }
    no_dots = no_dots.replaceAll(",", ".");
    const res = parseFloat(no_dots);
    if (isNaN(res)) return 0;
    return res;
  };
  async remove_date() {
    // Ensure the date is processed in Uruguay timezone for consistency
    const date = moment.tz("America/Montevideo").startOf("day").toDate();
    const res = await this.db.deleteMany({ date });
    return res;
  }

  async remove_bcu() {
    console.log("REMOVE BCU");
    const res = await this.db.updateMany({}, { $unset: { bcu: "" } });
    console.log("Response", res);
    return res;
  }
  async save(data: CambioObj): Promise<CambioObj> {
    // Ensure date is in Uruguay timezone for consistency
    const date = moment.tz("America/Montevideo").startOf("day").toDate();
    const obj = {
      origin: this.origin,
      date: date,
      code: data.code,
      type: data.type,
      name: data.name,
      buy: data.buy,
      sell: data.sell,
    } as CambioObj;
    if (obj.buy === 0 && obj.sell === 0) {
      console.log(obj);
      process.exit(1);
    }
    console.log("Data", obj);
    const db: any = await this.db.getAnUpdateEntry(
      {
        origin: this.origin,
        date: date,
        code: data.code,
        type: data.type,
      },
      data
    );
    return db;
  }

  async clearDB() {
    await this.db.deleteAll();
  }

  async sync_favicon() {
    const data = await this.get_web_data();
    console.log("Data", data);
  }

  async sync_data(): Promise<void> {
    const data = await this.get_data();
    console.log("Data", data, this.origin);
    if (data.length === 0) {
      console.error("Empty", this.origin);
      return;
    }

    // Verification runs constantly, but the append-only ledger only receives
    // rows when either side of a quote actually changed.
    const previous = await loadLatestRateStates(this.origin, this.db);
    const observedAt = new Date();
    const changes = detectRateChanges(
      this.origin,
      this.name,
      data,
      previous,
      observedAt
    );
    // Persist the transition before overwriting today's snapshot. If the
    // snapshot upsert fails, the ledger remains the exact state for the retry.
    await recordRateChanges(changes);

    // Batch all saves into a single bulkWrite operation instead of individual findOneAndUpdate calls
    const date = moment.tz("America/Montevideo").startOf("day").toDate();
    const operations: { filter: Record<string, any>; update: Record<string, any> }[] = [];
    const rejected: { key: string; line: string }[] = [];

    for (let obj of data) {
      const saveObj = {
        origin: this.origin,
        date: date,
        code: obj.code,
        type: obj.type,
        name: obj.name,
        buy: obj.buy,
        sell: obj.sell,
      } as CambioObj;

      if (saveObj.buy === 0 && saveObj.sell === 0) {
        console.log("Skipping zero buy/sell:", saveObj);
        continue;
      }

      // An impossible quote is dropped rather than stored. Serving yesterday's number, or none, is
      // recoverable; publishing "Compra $ 3.905,00" as the best rate in the country is not.
      const bad = implausibleReason(saveObj);
      if (bad) {
        rejected.push({
          key: rateKey(saveObj),
          line: `${saveObj.code}${saveObj.type ? "/" + saveObj.type : ""}: ${bad}`,
        });
        console.error(`[plausibility] descartada ${this.origin} ${saveObj.code}: ${bad}`);
        continue;
      }

      console.log("Data", saveObj);

      const filter = {
        origin: this.origin,
        date: date,
        code: obj.code,
        type: obj.type,
      };

      // Build the update fields (excluding filter keys, matching getAnUpdateEntry behavior)
      const update: Record<string, any> = { ...obj };
      Object.keys(filter).forEach((key) => {
        delete update[key];
      });

      operations.push({ filter, update });
    }

    if (operations.length > 0) {
      await this.db.bulkUpsert(operations);
      console.log(`Bulk upserted ${operations.length} entries for ${this.origin}`);
    }

    // One message the first time a quote is rejected on a given day. The scrape runs every five
    // minutes; an alert per run would be 288 copies of the same sentence.
    if (rejected.length) {
      const day = moment.tz("America/Montevideo").format("YYYY-MM-DD");
      const fresh = rejected.filter((r) => shouldAlert(r.key, day)).map((r) => r.line);
      if (fresh.length) {
        await notifyAdmin([`*Cotización descartada* (${this.origin})`, ...fresh].join("\n"));
      }
    }
  }

  abstract get_data(): Promise<CambioObj[]>;
}

export { Cambio };
