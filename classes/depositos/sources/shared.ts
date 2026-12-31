import type { DepositoOp, DepositoReading } from "../types";

/** One kind of commercial property and the lists where each portal keeps it. */
export interface PropertyLists {
  ops: readonly DepositoOp[];
  infocasas: { path: string; type: string; byDepartment: boolean };
  casasweb: { paths: readonly string[]; types: readonly string[]; details: boolean };
  mercadolibre: ReadonlyArray<{ id: string; op: DepositoOp }>;
}

export const WAREHOUSE_LISTS: PropertyLists = {
  ops: ["alquiler", "venta"],
  infocasas: { path: "local-industrial-o-galpon", type: "local industrial o galpon", byDepartment: false },
  casasweb: { paths: ["depositos", "locales-industriales"], types: ["deposito", "local industrial"], details: true },
  mercadolibre: [{ id: "MLU455467", op: "alquiler" }, { id: "MLU455468", op: "venta" }],
};

export interface HarvestOptions {
  fetchPage?: (url: string) => Promise<string | null>;
  now?: () => Date;
  maxDurationMs?: number;
}

export interface DepositoHarvest {
  readings: DepositoReading[];
  /** At least one advert came. */
  ok: boolean;
  /** Every list was read to its end. */
  complete: boolean;
  note: string;
}

/** A portal that fails brings nothing, and does not stop the others. */
export const safely = async (task: Promise<DepositoHarvest>): Promise<DepositoHarvest> =>
  task.catch((error: unknown) => ({ readings: [], ok: false, complete: false, note: `error: ${error instanceof Error ? error.message : "desconocido"}`.slice(0, 200) }));
