import axios from "axios";
import moment from "moment-timezone";
import {
  DOLAR_AHORA_INSTITUTIONS,
  DolarAhoraInstitution,
  getDolarAhoraRateIdentity,
} from "./cambios/dolarahora";

const DOLAR_AHORA_CHART_BASE = "https://dolarahora.uy/chart/basic";

export type DolarAhoraChartPoint = {
  time: string;
  value: number | null;
};

export type DolarAhoraHistoryRow = {
  institution: DolarAhoraInstitution;
  origin: string;
  date: Date;
  code: string;
  type: string;
  name: string;
  buy: number;
  sell: number;
};

export type DolarAhoraChartData = Partial<
  Record<DolarAhoraInstitution, DolarAhoraChartPoint[]>
>;

const chartDataPattern = /\bconst\s+data\s*=\s*(\{[^\r\n]+\});/;

export function parseDolarAhoraChartData(payload: string): DolarAhoraChartData {
  const trimmed = payload.trim();
  let parsed: {
    series?: Record<string, unknown>;
  } & Record<string, unknown>;

  if (trimmed.startsWith("{")) {
    // The live endpoint answers application/json with `{ series: {...} }`.
    parsed = JSON.parse(trimmed);
  } else {
    // Older/embedded payload: `const data = {...};` inside an HTML script.
    const match = trimmed.match(chartDataPattern);
    if (!match) {
      throw new Error("DolarAhora chart payload was not found");
    }
    parsed = JSON.parse(match[1]);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("DolarAhora chart payload is not an object");
  }
  const container =
    parsed.series && typeof parsed.series === "object" ? parsed.series : parsed;
  const series = container as Record<
    string,
    Array<{ time?: unknown; value?: unknown } | null> | undefined
  >;
  // An error body (`{"error": ...}`) or a renamed key must fail loudly, not
  // look like "no history" and insert nothing.
  if (!DOLAR_AHORA_INSTITUTIONS.some((key) => Array.isArray(series[key]))) {
    throw new Error("DolarAhora chart payload has no institution series");
  }
  const result: DolarAhoraChartData = {};

  for (const institution of DOLAR_AHORA_INSTITUTIONS) {
    const points = series[institution];
    if (!Array.isArray(points)) continue;
    result[institution] = points
      .filter(
        (point): point is { time: string; value?: unknown } =>
          typeof point?.time === "string"
      )
      .map((point) => ({
        time: point.time,
        value:
          typeof point.value === "number" && Number.isFinite(point.value)
            ? point.value
            : null,
      }));
  }

  return result;
}

export function buildDolarAhoraHistoryRows(
  buyHtml: string,
  sellHtml: string,
  institutions: readonly DolarAhoraInstitution[] = DOLAR_AHORA_INSTITUTIONS
): DolarAhoraHistoryRow[] {
  const buys = parseDolarAhoraChartData(buyHtml);
  const sells = parseDolarAhoraChartData(sellHtml);
  const rows: DolarAhoraHistoryRow[] = [];

  for (const institution of institutions) {
    const identity = getDolarAhoraRateIdentity(institution);
    const sellsByDate = new Map(
      (sells[institution] || []).map((point) => [point.time, point.value])
    );

    for (const point of buys[institution] || []) {
      const buy = point.value;
      const sell = sellsByDate.get(point.time);
      const date = moment.tz(
        point.time,
        "DD-MM-YYYY",
        true,
        "America/Montevideo"
      );

      if (
        !date.isValid() ||
        typeof buy !== "number" ||
        typeof sell !== "number" ||
        !Number.isFinite(buy) ||
        !Number.isFinite(sell) ||
        buy <= 0 ||
        sell <= 0 ||
        buy >= sell
      ) {
        continue;
      }

      rows.push({
        institution,
        ...identity,
        date: date.startOf("day").toDate(),
        buy,
        sell,
      });
    }
  }

  return rows;
}

export function dolarAhoraHistoryKey(
  row: Pick<DolarAhoraHistoryRow, "origin" | "date" | "code" | "type">
): string {
  return [
    row.origin,
    moment.tz(row.date, "America/Montevideo").format("YYYY-MM-DD"),
    row.code,
    row.type,
  ].join("|");
}

export function missingDolarAhoraHistoryRows(
  rows: readonly DolarAhoraHistoryRow[],
  existingKeys: ReadonlySet<string>
): DolarAhoraHistoryRow[] {
  return rows.filter((row) => !existingKeys.has(dolarAhoraHistoryKey(row)));
}

export async function fetchDolarAhoraChart(
  operation: "buy_internet" | "sell_internet",
  period = "3m",
  institutions: readonly DolarAhoraInstitution[] = DOLAR_AHORA_INSTITUTIONS
): Promise<string> {
  const response = await axios.get(
    `${DOLAR_AHORA_CHART_BASE}/${operation}/${period}`,
    {
      params: {
        chart_id: "usd_chart",
        institutions: institutions.join(","),
        chart_type: "currency",
        function: "close",
        force_same_start: "False",
        _cb: Date.now(),
      },
      headers: {
        Accept: "*/*",
        "Accept-Language": "es-UY,es;q=0.9",
        Referer: "https://dolarahora.uy/",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36",
        "X-Requested-With": "XMLHttpRequest",
      },
      timeout: 20_000,
    }
  );

  if (typeof response.data === "string") return response.data;
  if (response.data && typeof response.data === "object") {
    return JSON.stringify(response.data);
  }
  throw new Error(`DolarAhora ${operation} chart returned an unusable payload`);
}
