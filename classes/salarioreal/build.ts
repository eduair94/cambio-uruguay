// /salario-real-uruguay: ¿los sueldos le ganan a la inflación?
//
// Todo sale de dos planillas del INE, ninguna cifra se estima: el Índice de Salario Real (general,
// privado y público, base julio 2008 = 100, que el INE ya publica deflactado por el IPC) y el Índice
// Medio de Salarios Nominales del nivel general. La inflación que se muestra al lado es la
// IMPLÍCITA entre las dos —(1 + nominal) / (1 + real) − 1—, no otra serie: así las tres cifras de la
// tarjeta cierran entre sí por construcción y nadie puede encontrar una que no sume.
//
// Puro a propósito (sin red ni base), para poder testear cada cuenta con series chicas.

export interface Obs {
  /** "AAAA-MM" */
  periodo: string;
  valor: number;
}

export interface SalarioRealInput {
  general: Obs[];
  privado: Obs[];
  publico: Obs[];
  /** Índice nominal, nivel general. */
  nominal: Obs[];
}

export interface SalarioRealSource {
  label: string;
  url: string;
  page: string;
}

export interface SectorNow {
  /** Índice real del último mes (julio 2008 = 100). */
  index: number;
  /** Variación real contra el mismo mes del año anterior, en %. */
  yoy: number | null;
}

export interface MonthRow {
  periodo: string;
  general: number;
  privado: number | null;
  publico: number | null;
  /** Variación real interanual del nivel general, en %. */
  yoyGeneral: number | null;
  yoyPrivado: number | null;
  yoyPublico: number | null;
}

export interface YearRow {
  year: number;
  /** Promedio del índice real general del año. */
  avg: number;
  /** Variación del promedio contra el año anterior, en %. */
  change: number | null;
}

export interface SalarioRealSnapshot {
  asOf: string;
  /** Último mes publicado, "AAAA-MM". */
  latest: string;
  general: SectorNow;
  privado: SectorNow;
  publico: SectorNow;
  /** Variación real del último mes contra el anterior (nivel general), en %. */
  monthChange: number | null;
  /** Variación nominal interanual (nivel general), en %. */
  nominalYoy: number | null;
  /** Inflación implícita de los mismos doce meses, en %. */
  impliedInflation: number | null;
  /** Máximo histórico del índice real general desde 1996 y cuánto falta (o sobra) hoy. */
  record: { periodo: string; index: number; gapPct: number };
  /** Promedio de los últimos 12 meses contra el promedio de 2019 (antes de la pandemia), en %. */
  vs2019: number | null;
  /** Último mes contra julio 2008 (= 100), en %. */
  vsBase: number;
  /** Meses de los últimos 12 con salario real en baja interanual. */
  monthsDownLast12: number;
  /** Desde 2015, para la tabla y el gráfico. */
  months: MonthRow[];
  /** Promedios anuales desde 2009 (el primer año entero con base 2008). */
  years: YearRow[];
  sources: SalarioRealSource[];
}

const round = (n: number, d = 2): number => Math.round(n * 10 ** d) / 10 ** d;

const byPeriod = (obs: Obs[]): Map<string, number> => {
  const m = new Map<string, number>();
  for (const o of obs) if (Number.isFinite(o.valor) && /^\d{4}-\d{2}$/.test(o.periodo)) m.set(o.periodo, o.valor);
  return m;
};

/** "2026-09" → "2025-09" (k = 12) o "2026-08" (k = 1). */
export function shiftPeriod(periodo: string, k: number): string {
  const [y, m] = periodo.split("-").map(Number);
  const total = y * 12 + (m - 1) - k;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** Variación porcentual entre el mes y el mismo mes k meses antes, o null si falta alguno. */
export function change(series: Map<string, number>, periodo: string, k: number): number | null {
  const now = series.get(periodo);
  const before = series.get(shiftPeriod(periodo, k));
  if (now == null || before == null || before <= 0) return null;
  return round((now / before - 1) * 100);
}

const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

export function buildSalarioReal(input: SalarioRealInput, sources: SalarioRealSource[], now = new Date()): SalarioRealSnapshot {
  const general = byPeriod(input.general);
  const privado = byPeriod(input.privado);
  const publico = byPeriod(input.publico);
  const nominal = byPeriod(input.nominal);
  const periods = [...general.keys()].sort();
  if (!periods.length) throw new Error("serie de salario real vacía");
  const latest = periods[periods.length - 1];

  const sector = (s: Map<string, number>): SectorNow => ({
    index: round(s.get(latest) ?? NaN),
    yoy: change(s, latest, 12),
  });

  const realYoy = change(general, latest, 12);
  const nominalYoy = change(nominal, latest, 12);
  const impliedInflation =
    realYoy != null && nominalYoy != null ? round(((1 + nominalYoy / 100) / (1 + realYoy / 100) - 1) * 100) : null;

  let recordPeriod = periods[0];
  for (const p of periods) if (general.get(p)! > general.get(recordPeriod)!) recordPeriod = p;
  const recordIndex = general.get(recordPeriod)!;
  const latestIndex = general.get(latest)!;

  const last12 = Array.from({ length: 12 }, (_, i) => general.get(shiftPeriod(latest, i))).filter((v): v is number => v != null);
  const y2019 = periods.filter((p) => p.startsWith("2019-")).map((p) => general.get(p)!);
  const vs2019 = last12.length === 12 && y2019.length === 12 ? round((avg(last12) / avg(y2019) - 1) * 100) : null;

  let monthsDownLast12 = 0;
  for (let i = 0; i < 12; i++) {
    const c = change(general, shiftPeriod(latest, i), 12);
    if (c != null && c < 0) monthsDownLast12++;
  }

  const months: MonthRow[] = periods
    .filter((p) => p >= "2015-01")
    .map((p) => ({
      periodo: p,
      general: round(general.get(p)!),
      privado: privado.has(p) ? round(privado.get(p)!) : null,
      publico: publico.has(p) ? round(publico.get(p)!) : null,
      yoyGeneral: change(general, p, 12),
      yoyPrivado: change(privado, p, 12),
      yoyPublico: change(publico, p, 12),
    }));

  const yearsAvailable = [...new Set(periods.map((p) => Number(p.slice(0, 4))))].filter((y) => y >= 2008);
  const years: YearRow[] = [];
  let prev: { year: number; raw: number } | null = null;
  for (const y of yearsAvailable) {
    const vals = periods.filter((p) => p.startsWith(`${y}-`)).map((p) => general.get(p)!);
    if (vals.length !== 12) continue; // sólo años completos: un año a medias no es un promedio anual
    const a = avg(vals);
    years.push({ year: y, avg: round(a), change: prev && prev.year === y - 1 ? round((a / prev.raw - 1) * 100) : null });
    prev = { year: y, raw: a };
  }

  return {
    asOf: now.toISOString(),
    latest,
    general: sector(general),
    privado: sector(privado),
    publico: sector(publico),
    monthChange: change(general, latest, 1),
    nominalYoy,
    impliedInflation,
    record: { periodo: recordPeriod, index: round(recordIndex), gapPct: round((latestIndex / recordIndex - 1) * 100) },
    vs2019,
    vsBase: round(latestIndex - 100),
    monthsDownLast12,
    months,
    years: years.filter((y) => y.year >= 2009),
    sources,
  };
}
