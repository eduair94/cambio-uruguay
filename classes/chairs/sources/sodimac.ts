// Moved to `classes/retail/sources/sodimac.ts`. The harvester is bound to the chair spec, like the
// other platform adapters, so the chair harvester map stays exhaustive over `RetailStoreAdapter`.
import { CHAIR_SPEC } from "../spec";
import { harvestSodimacStore as harvest } from "../../retail/sources/sodimac";
import type { ChairSourceResult } from "./mercadolibre";
import type { ChairStore } from "./registry";

export const harvestSodimacStore = (store: ChairStore): Promise<ChairSourceResult> => harvest(store, [CHAIR_SPEC]);
