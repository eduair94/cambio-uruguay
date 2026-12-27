import type { DepositoReading } from "../types";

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
