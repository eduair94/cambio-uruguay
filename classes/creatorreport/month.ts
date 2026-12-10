// El mes del informe. Puro.
//
// GA4 cuenta los días en la zona de la propiedad (Montevideo), así que el "mes anterior" también se
// decide con la fecha de Montevideo y no con la de UTC: el día 1 a las 22:00 de Montevideo ya es el
// día 2 en UTC.

export const REPORT_TIME_ZONE = "America/Montevideo";

export interface MonthWindow {
  /** YYYY-MM */
  month: string;
  /** YYYY-MM-DD, primer día del mes. */
  startDate: string;
  /** YYYY-MM-DD, último día del mes. */
  endDate: string;
}

const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const pad = (n: number) => String(n).padStart(2, "0");

/** La fecha civil de `now` en `timeZone`. */
export function localYearMonth(now: Date, timeZone = REPORT_TIME_ZONE): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  return { year, month };
}

/** `2026-11` → la ventana del 1 al 30 de noviembre. `null` si no es un mes válido. */
export function monthWindow(month: string): MonthWindow | null {
  const m = /^(\d{4})-(\d{2})$/.exec(String(month || "").trim());
  if (!m) return null;
  const year = Number(m[1]);
  const mon = Number(m[2]);
  if (mon < 1 || mon > 12 || year < 2000) return null;
  // Día 0 del mes siguiente = último día de éste.
  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return { month: `${year}-${pad(mon)}`, startDate: `${year}-${pad(mon)}-01`, endDate: `${year}-${pad(mon)}-${pad(lastDay)}` };
}

/** El mes calendario anterior a `now`, en hora de Montevideo. */
export function previousMonth(now: Date, timeZone = REPORT_TIME_ZONE): MonthWindow {
  const { year, month } = localYearMonth(now, timeZone);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return monthWindow(`${prevYear}-${pad(prevMonth)}`) as MonthWindow;
}

/** `2026-11` → "noviembre de 2026". */
export function monthLabel(month: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return month;
  return `${MONTHS_ES[Number(m[2]) - 1]} de ${m[1]}`;
}

/** `2026-12-10` → "10 de diciembre de 2026". */
export function dayLabel(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return day;
  return `${Number(m[3])} de ${MONTHS_ES[Number(m[2]) - 1]} de ${m[1]}`;
}
