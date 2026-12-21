// La corrida de cada dos horas: mira cada fuente, rehace sólo lo que cambió y nunca pisa algo bueno
// con una lectura fallida. Cada paso falla por separado; sale mal sólo si no anduvo ninguno.
import type { BankosSnapshot } from "../bankos/refresh";
import { benefitsDue, crossReason } from "./plan";

export interface RefreshDeps {
  readBankos(): Promise<BankosSnapshot>;
  storeBankos(snapshot: BankosSnapshot, now: Date): Promise<{ changed: boolean; changedAt: Date }>;
  /** El cambio de Bankos que ya estaba guardado, por si hoy no contesta. */
  bankosChangedAt(): Promise<Date | null>;
  crossGeneratedAt(): Promise<Date | null>;
  tenguiChanged(): Promise<boolean>;
  /** Rehace el cruce con el contraste oficial y lo guarda. */
  refreshCross(bankos: BankosSnapshot | null): Promise<void>;
  /** Anota que se miró y lo publicado sigue vigente. */
  touchCross(now: Date): Promise<void>;
  benefitsCheckedAt(): Promise<string[]>;
  refreshBenefits(now: Date): Promise<void>;
  log(line: string): void;
  now(): Date;
}

export interface RefreshSummary {
  bankos: "changed" | "same" | "error";
  cross: "refreshed" | "same" | "error";
  benefits: "refreshed" | "fresh" | "error";
}

const message = (error: any): string => String(error?.message || error).slice(0, 200);

export async function refreshDiscounts(deps: RefreshDeps): Promise<RefreshSummary> {
  const summary: RefreshSummary = { bankos: "error", cross: "error", benefits: "error" };

  let bankos: BankosSnapshot | null = null;
  let bankosChangedAt: Date | null = null;
  try {
    bankos = await deps.readBankos();
    const stored = await deps.storeBankos(bankos, deps.now());
    bankosChangedAt = stored.changedAt;
    summary.bankos = stored.changed ? "changed" : "same";
    deps.log(`Bankos: ${stored.changed ? "cambió" : "sin cambios"} · ${bankos.counts.brands} marcas · ${bankos.counts.locations} locales`);
  } catch (error) {
    deps.log(`Bankos: se conserva lo anterior (${message(error)})`);
    bankosChangedAt = await deps.bankosChangedAt().catch(() => null);
  }

  try {
    const [generatedAt, tenguiChanged] = await Promise.all([deps.crossGeneratedAt(), deps.tenguiChanged()]);
    const reason = crossReason({ generatedAt, tenguiChanged, bankosChangedAt, now: deps.now() });
    if (reason) {
      deps.log(`Tengui y emisores: se rehace el cruce, ${reason}`);
      await deps.refreshCross(bankos);
      summary.cross = "refreshed";
    } else {
      await deps.touchCross(deps.now());
      summary.cross = "same";
      deps.log("Tengui y emisores: sin cambios");
    }
  } catch (error) {
    deps.log(`Tengui y emisores: se conserva lo anterior (${message(error)})`);
  }

  try {
    if (benefitsDue(await deps.benefitsCheckedAt(), deps.now())) {
      await deps.refreshBenefits(deps.now());
      summary.benefits = "refreshed";
      deps.log("Topes y vigencias: releídos");
    } else {
      summary.benefits = "fresh";
    }
  } catch (error) {
    deps.log(`Topes y vigencias: se conserva lo anterior (${message(error)})`);
  }
  return summary;
}

/** Que un origen no conteste es rutina y hay otra corrida en dos horas; que no ande ninguno, no. */
export function refreshFailed(summary: RefreshSummary): boolean {
  return summary.bankos === "error" && summary.cross === "error";
}
