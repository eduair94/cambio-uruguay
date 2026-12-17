// La calibración del modelo base medida sobre la historia propia, para publicarla desde el primer
// día (antes de que haya proyecciones reales puntuadas). Desde cada arranque, con sólo los precios
// anteriores, se arma el abanico sin eventos y se mira dónde cayó el precio real a cada plazo.
// La misma cuenta que dio, al diseñarlo, 81 % / 75 % / 74 % de cobertura del 80 % a 5/21/63 días.
import { calibration, LAGS } from "./corrections";
import { bandOf, demeanedLogReturns, scenarioFan, type FanBand } from "./fan";

export interface BacktestOptions {
  /** Precios (días hábiles) que alimentan cada abanico. */
  window?: number;
  /** Cada cuántos días hábiles arranca una proyección. */
  step?: number;
  paths?: number;
}

export function backtestCoverage(prices: readonly number[], options: BacktestOptions = {}) {
  const window = options.window ?? 500;
  const step = options.step ?? 10;
  const paths = options.paths ?? 500;
  const horizon = Math.max(...LAGS);
  const rows: { lag: number; band: FanBand }[] = [];
  for (let start = window; start + horizon < prices.length; start += step) {
    const anchor = prices[start]!;
    const returns = demeanedLogReturns(prices.slice(start - window, start + 1));
    if (returns.length < 100 || !(anchor > 0)) continue;
    const fan = scenarioFan({ returns, horizon, paths, seed: start });
    for (const lag of LAGS) {
      const actual = prices[start + lag];
      if (actual && actual > 0) rows.push({ lag, band: bandOf(actual / anchor, fan[lag - 1]!) });
    }
  }
  return calibration(rows);
}
