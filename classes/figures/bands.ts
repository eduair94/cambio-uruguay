// Uruguay's key national figures: salario mínimo, BPC, boleto STM and annual inflación. The
// guardrail is the whole point of this module — a value Gemini proposes must fall inside a
// plausible band or it is rejected and the baseline is kept, so a hallucinated number can never
// ship. Verbatim port of app/server/utils/uyFiguresLive.ts's BASELINE/BANDS/inBand/update-loop
// (lines 24-37, 100-111) — the numbers are already verified; do not re-derive them.
export interface UyFigures {
  /** Salario mínimo nacional (UYU/mes, nominal). */
  salarioMinimo: number;
  /** Base de Prestaciones y Contribuciones (UYU). */
  bpc: number;
  /** Boleto común de Montevideo con tarjeta STM (UYU). */
  boletoStm: number;
  /** Variación anual del IPC (%). */
  inflacionAnual: number;
  /** ISO timestamp of the last successful live refresh, or null (baseline only). */
  asOf: string | null;
  updated: string[];
  sources: Array<{ label: string; url: string }>;
}

/**
 * Salario mínimo por decreto: 319/025 (2026) y 333/026 (2027), con el día en que empieza a regir. La
 * base cambia sola ese día, y un tramo que todavía no empezó no se publica aunque la búsqueda lo traiga.
 */
export const MINIMUM_WAGE_STEPS = [
  { from: "2026-07-01", amount: 25383 },
  { from: "2027-01-01", amount: 26300 },
  { from: "2027-07-01", amount: 27150 },
] as const;

/**
 * Boleto de 1 hora con tarjeta STM, por el día en que empieza cada tarifa que publicó la Intendencia.
 * Espejo de `BOLETO_TABLAS` (app/utils/boletoMontevideo.ts).
 */
export const BOLETO_STEPS = [
  { from: "2026-01-05", amount: 52 },
  { from: "2027-01-01", amount: 54.5 },
] as const;

type DatedStep = { readonly from: string; readonly amount: number };

/** El día en Uruguay (UTC-3), como `YYYY-MM-DD`. */
const uruguayDay = (now: Date): string => new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

const amountOn = (steps: readonly DatedStep[], day: string): number =>
  steps.filter((step) => step.from <= day).at(-1)?.amount ?? steps[0].amount;

/** Las cifras que ya tienen publicado el monto y el día en que empieza cada uno. */
const DATED_FIGURES: Partial<Record<string, readonly DatedStep[]>> = {
  salarioMinimo: MINIMUM_WAGE_STEPS,
  boletoStm: BOLETO_STEPS,
};

// Verified baseline (2026). Kept when Gemini is unavailable or returns nothing usable.
const BASELINE = {
  bpc: 6864, // valor 2026 (BPC 2025 era $6.576)
  inflacionAnual: 4.3, // IPC interanual ~jun-2026
} as const;

export const FIGURE_BANDS = {
  salarioMinimo: [20000, 45000],
  bpc: [6000, 10000],
  boletoStm: [40, 120],
  inflacionAnual: [1, 15],
} as const;

/**
 * Las cifras que en pesos nominales NO BAJAN NUNCA.
 *
 * Es el guardarraíl que faltaba, y su ausencia estuvo publicando cifras de 2024 durante meses. La
 * banda sólo pregunta si un número es PLAUSIBLE, y una cifra vieja es perfectísimamente plausible:
 * el 2026-09-03 la API servía salario mínimo $22.268 y BPC $6.177 —los valores de 2024— con
 * `asOf` del día y las cuatro marcadas como actualizadas, porque Gemini las encontró en la web
 * (están en todos lados) y las cuatro cayeron dentro de banda. O sea que el job "que se actualiza
 * solo" estaba PISANDO una base verificada de 2026 con datos más viejos que ella.
 *
 * El salario mínimo, la BPC y el boleto los fija un decreto y en pesos nominales sólo suben. Así
 * que un valor propuesto por debajo del que ya tenemos no es una actualización: es una lectura
 * vieja o una alucinación, y en los dos casos se descarta. La inflación NO entra acá: baja.
 *
 * Esto no puede trabarse hacia arriba: `refreshUyFigures` arranca de la base verificada en cada
 * corrida, así que el piso siempre es esa base y un valor alto equivocado dura un solo día.
 */
export const MONOTONIC_FIGURES = ["salarioMinimo", "bpc", "boletoStm"] as const;

const inBand = (n: unknown, band: readonly [number, number]): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= band[0] && n <= band[1];

export function baselineFigures(now = new Date()): UyFigures {
  const today = uruguayDay(now);
  return {
    salarioMinimo: amountOn(MINIMUM_WAGE_STEPS, today),
    boletoStm: amountOn(BOLETO_STEPS, today),
    ...BASELINE,
    asOf: null,
    updated: [],
    sources: [],
  };
}

/** A fresh copy of the verified baseline figures, safe to use as the starting point of a merge. */
export const BASELINE_FIGURES: UyFigures = baselineFigures();

/**
 * Merge validated live figures over `current`. Pure + exported so the guardrails are
 * unit-testable without a network call. Out-of-band, non-numeric, null and NaN values are all
 * rejected — `current`'s value for that field is kept and it is left out of `updated`.
 */
export function applyFigureBands(
  current: UyFigures,
  data: Record<string, unknown>,
  now = new Date()
): { figures: UyFigures; updated: string[] } {
  const figures: UyFigures = { ...current, updated: [], sources: current.sources };
  const updated: string[] = [];
  const monotonic = new Set<string>(MONOTONIC_FIGURES);
  const today = uruguayDay(now);
  for (const k of ["salarioMinimo", "bpc", "boletoStm", "inflacionAnual"] as const) {
    if (!inBand(data[k], FIGURE_BANDS[k])) continue;
    const proposed =
      // El boleto lleva centésimos desde 2027 ($ 54,50): redondeado a pesos publicaría $ 55.
      k === "inflacionAnual" || k === "boletoStm"
        ? Math.round((data[k] as number) * 10) / 10
        : Math.round(data[k] as number);
    // Más bajo que lo que ya teníamos verificado = dato viejo, no dato nuevo.
    if (monotonic.has(k) && proposed < current[k]) continue;
    // Un monto ya publicado que rige más adelante, o ese monto redondeado a pesos, todavía no es el vigente.
    if (DATED_FIGURES[k]?.some((step) => step.from > today && Math.abs(step.amount - proposed) < 1)) continue;
    figures[k] = proposed;
    updated.push(k);
  }
  figures.updated = updated;
  return { figures, updated };
}
