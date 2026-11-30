import moment from "moment-timezone";

/**
 * GET /official-rates: la última cotización OFICIAL del Banco Central del Uruguay de cada moneda,
 * con el día al que corresponde.
 *
 * Existe porque `GET /` sólo devuelve las filas fechadas HOY, y el BCU fecha sus cotizaciones con
 * el día hábil que publica: un sábado, un domingo o un lunes a la mañana el dólar oficial no está
 * en `GET /` (las UI/UP/UR sí, porque se publican todos los días). Quien integra un ERP —el módulo
 * de Odoo de app/integrations/odoo— necesita "la última vigente", no "la de hoy si ya salió".
 *
 * Una fila por (moneda, tipo). El dólar viene en tres tipos (BILLETE, CABLE, PROMED.FONDO) y el
 * peso argentino y el real como BILLETE; `primary` marca la que corresponde usar por moneda (el
 * billete cuando existe), para que un cliente no tenga que conocer los nombres del BCU.
 */

export interface OfficialRateRow {
  code: string;
  type?: string;
  name?: string;
  date: Date | string;
  buy?: number;
  sell?: number;
}

export interface OfficialRate {
  code: string;
  type: string;
  name: string;
  /** Día de la cotización en Uruguay (YYYY-MM-DD), el que publica el BCU. */
  day: string;
  buy: number;
  sell: number;
  /** La fila a usar para esta moneda (el billete si existe, si no la única). */
  primary: boolean;
}

/** Cuántos días hacia atrás se busca: cubre un fin de semana largo con feriados. */
export const OFFICIAL_LOOKBACK_DAYS = 14;

const typePreference = (type: string) => (type === "BILLETE" ? 0 : type === "" ? 1 : 2);

export function latestOfficialRates(rows: readonly OfficialRateRow[]): OfficialRate[] {
  const latest = new Map<string, OfficialRate>();
  for (const row of rows) {
    const value = Number(row.sell) || Number(row.buy) || 0;
    if (!row.code || value <= 0) continue;
    const type = row.type || "";
    const day = moment.tz(row.date, "America/Montevideo").format("YYYY-MM-DD");
    const key = `${row.code}|${type}`;
    const current = latest.get(key);
    if (current && current.day >= day) continue;
    latest.set(key, {
      code: row.code,
      type,
      name: row.name || "",
      day,
      buy: Number(row.buy) || value,
      sell: Number(row.sell) || value,
      primary: false,
    });
  }
  const out = [...latest.values()].sort(
    (a, b) => a.code.localeCompare(b.code) || typePreference(a.type) - typePreference(b.type) || a.type.localeCompare(b.type)
  );
  // Primaria: la primera de cada moneda en ese orden (BILLETE, después sin tipo, después el resto).
  const seen = new Set<string>();
  for (const rate of out) {
    if (seen.has(rate.code)) continue;
    rate.primary = true;
    seen.add(rate.code);
  }
  return out;
}
