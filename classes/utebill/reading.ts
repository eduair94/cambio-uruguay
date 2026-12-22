// Lo que se lee de una factura de UTE y su lista de permitidos. Copia de la primera mitad de
// `app/utils/uteBillReading.ts` (la raíz no compila `app/`); `app/tests/unit/uteBillReadingParity.test.ts`
// compara las dos. Todo lo que contesta `POST /admin/ute-bill` sale de `sanitizeUteBillReading`: números
// dentro de rango, fechas, meses y una de tres tarifas. Un texto libre no tiene por dónde salir.

export interface UteBillReading {
  tariff: "simple" | "doble" | "triple" | null;
  contractedKw: number | null;
  /** AAAA-MM-DD. */
  periodFrom: string | null;
  /** AAAA-MM-DD. */
  periodTo: string | null;
  kwhTotal: number | null;
  /** Lo cobrado a precio de punta: la punta de los días hábiles. */
  kwhPeak: number | null;
  /** «Llano» en la Triple, «fuera de punta» en la Doble. Suma la punta de sábados, domingos y
   *  feriados, que el medidor cuenta como punta y UTE cobra a este precio. */
  kwhFlat: number | null;
  kwhValley: number | null;
  /** Los cargos del mes, sin deuda anterior. */
  totalUyu: number | null;
  /** El gráfico de consumos anteriores. `month` = AAAA-MM. */
  monthlyKwh: { month: string; kwh: number }[];
}

export const UTE_BILL_MAX = Object.freeze({ kw: 50, kwh: 30_000, uyu: 1_000_000, months: 24 });

export const emptyUteBillReading = (): UteBillReading => ({
  tariff: null,
  contractedKw: null,
  periodFrom: null,
  periodTo: null,
  kwhTotal: null,
  kwhPeak: null,
  kwhFlat: null,
  kwhValley: null,
  totalUyu: null,
  monthlyKwh: [],
});

const DAY_MS = 86_400_000;

const amount = (value: unknown, max: number, min = 0): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? Math.round(value * 100) / 100
    : null;

/** Un día que existe, entre 2010 y 2099. */
const day = (value: unknown): string | null => {
  if (typeof value !== "string" || !/^20[1-9]\d-\d{2}-\d{2}$/.test(value)) return null;
  const at = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== value ? null : value;
};

/** Una lectura con las diez claves del contrato y ninguna otra; lo que no sirve queda en `null`. */
export function sanitizeUteBillReading(input: unknown): UteBillReading {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const tariff = raw.tariff === "simple" || raw.tariff === "doble" || raw.tariff === "triple" ? raw.tariff : null;
  let periodFrom = day(raw.periodFrom);
  let periodTo = day(raw.periodTo);
  if (periodFrom && periodTo && Date.parse(periodTo) - Date.parse(periodFrom) < DAY_MS) {
    periodFrom = null;
    periodTo = null;
  }
  const months = new Map<string, number>();
  for (const row of Array.isArray(raw.monthlyKwh) ? raw.monthlyKwh.slice(0, 100) : []) {
    const month = (row as { month?: unknown } | null)?.month;
    const kwh = amount((row as { kwh?: unknown } | null)?.kwh, UTE_BILL_MAX.kwh);
    if (typeof month === "string" && /^20[1-9]\d-(?:0[1-9]|1[0-2])$/.test(month) && kwh !== null) months.set(month, kwh);
  }
  const banded = tariff !== "simple";
  return {
    tariff,
    contractedKw: amount(raw.contractedKw, UTE_BILL_MAX.kw, 0.5),
    periodFrom,
    periodTo,
    kwhTotal: amount(raw.kwhTotal, UTE_BILL_MAX.kwh),
    // La Simple no tiene franjas y la Doble no tiene valle.
    kwhPeak: banded ? amount(raw.kwhPeak, UTE_BILL_MAX.kwh) : null,
    kwhFlat: banded ? amount(raw.kwhFlat, UTE_BILL_MAX.kwh) : null,
    kwhValley: banded && tariff !== "doble" ? amount(raw.kwhValley, UTE_BILL_MAX.kwh) : null,
    totalUyu: amount(raw.totalUyu, UTE_BILL_MAX.uyu),
    monthlyKwh: [...months]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-UTE_BILL_MAX.months)
      .map(([month, kwh]) => ({ month, kwh })),
  };
}
