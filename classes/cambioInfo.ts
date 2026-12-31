import moment from "moment-timezone";
import { CambioObj } from "../interfaces/Cambio";
import BCU_Details from "./bcu_details";
import { evolutionStatistics } from "./evolution_stats";
import { currentFrozenMarks, markFrozen } from "./frozen_marks";
import { Cambio } from "./cambio";
import { boardAtDayChange, inDayChange } from "./day_change";
import { origins } from "./origins";
import { latestOfficialRates, OFFICIAL_LOOKBACK_DAYS, OfficialRate } from "./official_rates";
import {
  buildRateAnalytics,
  RateAnalyticsQuery,
  RateAnalyticsResponse,
} from "./rate_analytics";
import {
  buildIntraday,
  IntradayQuery,
  IntradayResponse,
} from "./intraday";
import {
  buildMarketChangeSummary,
  listRateChanges,
  MarketChangeSummary,
  RateChange,
  RateChangeQuery,
} from "./rate_changes";

export function mergeOriginDepartments(...sources: unknown[]): string[] {
  const departments = new Set<string>();
  for (const source of sources) {
    if (!Array.isArray(source)) continue;
    for (const value of source) {
      if (typeof value !== "string") continue;
      const department = value.trim().toUpperCase();
      if (department) departments.add(department);
    }
  }
  return [...departments].sort((a, b) => a.localeCompare(b, "es"));
}

/** No rows for an origin/currency (/type) in the window: the caller asked for something that is not there. */
export class NoHistoricalDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoHistoricalDataError";
  }
}

class CambioInfo extends Cambio {
  name: string;
  website: string;
  bcu: string;
  private localData: any;
  async delete_current_date() {
    console.log("Start");
    this.remove_date();
    console.log("End");
  }
  async getAllMarkets(): Promise<any> {
    return this.db_suc.allEntries({});
  }
  async getMarkets(entry: any): Promise<any> {
    return this.db_suc.allEntries(entry);
  }
  /** Saca del mapa todas las sucursales de un origen cuyo negocio cerró. Devuelve cuántas cerró. */
  async retireOriginBranches(origin: string, closedSource: string, sourceUrl: string): Promise<number> {
    const res = await this.db_suc.updateMany(
      { origin, status: { $ne: 0 } },
      { status: 0, closedAt: new Date(), closedSource, sourceUrl }
    );
    return Number(res?.modifiedCount ?? 0);
  }
  async getMapLocations(): Promise<any[]> {
    const sucs = await this.db_suc.allEntries({
      latitude: { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
      status: { $ne: 0 },
    });
    return sucs
      .map((s: any) => ({
        origin: s.origin,
        id: s.id,
        name: s.Nombre || "",
        dept: s.Departamento || "",
        locality: s.Localidad || "",
        address: s.Direccion || "",
        phone: s.Telefono || "",
        email: s.CorreoElectronico || "",
        hours: s.Horarios || "",
        lat: Number(s.latitude),
        lng: Number(s.longitude),
        mapUrl: s.map || "",
      }))
      .filter((b: any) => !isNaN(b.lat) && !isNaN(b.lng) && b.lat !== 0 && b.lng !== 0);
  }
  async getAnalyticsBranches(): Promise<any[]> {
    const branches = await this.db_suc.allEntries({
      status: { $ne: 0 },
    });
    return branches
      .filter(
        (branch: any) =>
          typeof branch?.origin === "string" &&
          Boolean((origins as Record<string, unknown>)[branch.origin])
      )
      .map((branch: any, index: number) => {
        const origin = branch.origin.trim().toLowerCase();
        const id = String(branch.id || `${origin}-${index}`);
        return {
          key: `${origin}:${id}`,
          origin,
          id,
          name: String(branch.Nombre || "").trim(),
          dept: String(branch.Departamento || "").trim().toUpperCase(),
          locality: String(branch.Localidad || "").trim(),
          address: String(branch.Direccion || "").trim(),
        };
      })
      .sort((a: any, b: any) =>
        `${a.dept}|${a.origin}|${a.name}`.localeCompare(
          `${b.dept}|${b.origin}|${b.name}`,
          "es"
        )
      );
  }
  async get_local_data() {
    if (!this.localData) {
      const localData = {};
      const bcu_details = new BCU_Details();
      const activeBranches = await this.db_suc.allEntries({
        status: { $ne: 0 },
      });
      const branchDepartments: Record<string, string[]> = {};
      if (Array.isArray(activeBranches)) {
        for (const branch of activeBranches) {
          const origin = branch?.origin;
          const department = branch?.Departamento;
          if (typeof origin !== "string" || typeof department !== "string") {
            continue;
          }
          if (!branchDepartments[origin]) branchDepartments[origin] = [];
          branchDepartments[origin].push(department);
        }
      }
      for (let origin in origins) {
        try {
          const exchange: Cambio = new origins[origin](origin);
          const data = await bcu_details.get_by_origin(origin);
          localData[origin] = {
            name: exchange.name,
            website: exchange.website,
            maps: exchange.getMaps(),
            bcu: (exchange as any).bcu,
            departments: mergeOriginDepartments(
              data?.departments,
              branchDepartments[origin]
            ),
          };
        } catch (e) {
          console.error(e);
          console.log(origin, e.message);
        }
      }
      this.localData = localData;
    }
    console.log("/GET LocalData");
    return this.localData;
  }
  async getExchanges(origin: string, location: string) {
    let res: any = [];
    if (location) location = location.toUpperCase().trim();
    if (location === "TODOS" || !location) {
      res = await this.db_suc.allEntries({ origin, status: { $ne: 0 } });
    } else {
      res = await this.db_suc.allEntries({
        origin,
        Departamento: location,
        status: { $ne: 0 },
      });
    }
    return res;
  }
  /** GET /official-rates: la última cotización oficial del BCU por moneda (ver classes/official_rates.ts). */
  async get_official_rates(): Promise<OfficialRate[]> {
    const since = moment.tz("America/Montevideo").subtract(OFFICIAL_LOOKBACK_DAYS, "days").startOf("day").toDate();
    const rows = (await this.db.allEntriesSort({ origin: "bcu", date: { $gte: since } }, { date: -1 })) as CambioObj[];
    return latestOfficialRates(rows as any);
  }
  get_bcu() {
    const data = {};
    for (let origin in origins) {
      try {
        const cambio: Cambio = new origins[origin](origin);
        data[origin] = (cambio as any).bcu;
      } catch (e) {
        console.error(e);
        console.log(origin, e.message);
      }
    }
    return data;
  }
  async get_distances(latitude: number, longitude: number) {
    const sucs = await this.db_suc.allEntries({
      latitude: { $exists: true, $ne: null },
      status: { $ne: 0 },
    });
    let origins = {};
    let distanceData = {};
    for (let suc of sucs) {
      const distance = this.getDistance({ latitude, longitude }, { latitude: suc.latitude, longitude: suc.longitude });
      if (distance && !isNaN(distance)) {
        if (suc.origin) {
          if (!origins[suc.origin]) {
            origins[suc.origin] = [];
          }
          distanceData[distance] = {
            latitude: suc.latitude,
            longitude: suc.longitude,
            map: suc.map,
          };
          origins[suc.origin].push(distance);
        }
      }
    }
    const res = {};
    for (let key in origins) {
      res[key] = Math.min(...origins[key]);
    }
    return { ...res, distanceData };
  }
  async get_entry(date: Date, origin: string, code?: string): Promise<CambioObj[]> {
    if (!date) {
      // Ensure default date is in Uruguay timezone for consistency
      date = moment.tz("America/Montevideo").startOf("day").toDate();
    }
    const toGet: any = { date, origin: origin.toLowerCase() };
    if (code) {
      toGet.code = code.toUpperCase();
    }
    console.log("toGet", toGet);
    const obj = await this.db.allEntries(toGet);
    if (obj.length === 1) {
      return obj[0] as any;
    }
    return obj as any;
  }

  async get_data(date?: Date, query?: any): Promise<CambioObj[]> {
    // Ensure default date is in Uruguay timezone for consistency
    const today = moment.tz("America/Montevideo").startOf("day").toDate();
    if (!date) date = today;
    const obj = await this.db.allEntriesSort({ date }, { code: -1, sell: 1, buy: 1 });
    // La marca de pizarra quieta (classes/frozen_marks.ts) sólo va en las filas de hoy: el informe
    // describe el presente, y un día del archivo no tiene con qué juzgarse.
    if (date.getTime() === today.getTime()) return markFrozen(obj, currentFrozenMarks()) as any;
    return obj as any;
  }
  /**
   * The board a reader sees: `get_data`, completed during the first minutes of a day with yesterday's
   * last rows (day_change.ts). Only for answers. A job that stores or compares what it reads uses
   * `get_data`: yesterday's price saved as today's stays wrong for good on a holiday.
   */
  async get_board(date?: Date): Promise<CambioObj[]> {
    const rows = await this.get_data(date);
    const today = moment.tz("America/Montevideo").startOf("day").toDate();
    if ((date && date.getTime() !== today.getTime()) || !inDayChange(new Date(), today)) return rows;
    const yesterday = moment.tz(today, "America/Montevideo").subtract(1, "day").toDate();
    // `get_data` marks the still boards of today only; these rows stand in for today's.
    return boardAtDayChange(rows as any[], markFrozen((await this.get_data(yesterday)) as any[], currentFrozenMarks())) as any;
  }
  private house_names(): Record<string, string> {
    return Object.fromEntries(
      Object.keys(origins).map(origin => {
        const exchange: Cambio = new (origins as any)[origin](origin);
        return [origin, exchange.name];
      })
    );
  }
  async get_rate_changes(query: RateChangeQuery = {}): Promise<RateChange[]> {
    return listRateChanges(query, this.db, this.house_names());
  }
  async get_intraday(query: IntradayQuery): Promise<IntradayResponse> {
    return buildIntraday(this.db, query, this.house_names());
  }
  async get_market_change(hours = 24): Promise<MarketChangeSummary> {
    const current = await this.get_board();
    return buildMarketChangeSummary(current, this.db, hours);
  }
  async get_rate_analytics(
    query: RateAnalyticsQuery
  ): Promise<RateAnalyticsResponse> {
    const current = await this.get_board();
    return buildRateAnalytics(current, this.db, query, this.house_names());
  }
  async get_currency_evolution(origin: string, code: string, periodMonths: number = 6, type?: string): Promise<any> {
    // Calculate date range based on the period requested
    origin = origin.toLowerCase();
    const endDate = moment.tz("America/Montevideo").startOf("day").toDate();
    const startDate = moment.tz("America/Montevideo").subtract(periodMonths, "months").startOf("day").toDate();

    console.log(`Getting currency evolution for ${origin}/${code}${type ? `/${type}` : ""} from ${startDate} to ${endDate}`);

    // Query the database for historical data within the date range
    const query: any = {
      origin: origin,
      code: code.toUpperCase(),
      date: {
        $gte: startDate,
        $lte: endDate,
      },
    };

    // Add type filter if specified
    if (type) {
      query.type = type.toUpperCase();
    }

    const historicalData: CambioObj[] = (await this.db.allEntriesSort(
      query,
      { date: 1 } // Sort by date ascending
    )) as CambioObj[];

    if (!historicalData || historicalData.length === 0) {
      throw new NoHistoricalDataError(`No historical data found for ${origin}/${code} in the last ${periodMonths} months`);
    }

    // Process the data to create evolution points
    const evolution = historicalData.map((entry) => ({
      date: entry.date,
      buy: entry.buy,
      sell: entry.sell,
      origin: entry.origin,
      code: entry.code,
      type: entry.type,
      name: entry.name,
    }));

    // De una sola serie: la consulta sin tipo trae todos los precios de la casa intercalados.
    const statistics = {
      ...evolutionStatistics(evolution),
      dateRange: {
        start: startDate,
        end: endDate,
        periodMonths,
      },
    };

    const bcu_details = new BCU_Details();
    const exchange: Cambio = new origins[origin](origin);

    const data = await bcu_details.get_by_origin(origin);
    const localData = {
      name: exchange.name,
      website: exchange.website,
      maps: exchange.getMaps(),
      bcu: (exchange as any).bcu,
      departments: data && data.departments ? data.departments : [],
    };

    return {
      origin: origin,
      code: code.toUpperCase(),
      type: type?.toUpperCase() || null,
      statistics,
      evolution,
      localData,
    };
  }
}

const cambio_info = new CambioInfo("");
export { cambio_info };
