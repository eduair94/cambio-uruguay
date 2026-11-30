// Núcleo estadístico del termómetro del mercado: matemática pura, sin I/O.
export { normalCdf, twoSidedP } from "./normal";
export { mannKendall, mannKendallAr1, averageRanks, type MannKendallResult, type MannKendallAr1Result } from "./mannKendall";
export { theilSen, senSlope, median, pairwiseSlopes } from "./theilSen";
export { driftTest, defaultNeweyWestLag, fixedBCriticalValue, type DriftResult } from "./neweyWest";
export { pelt, type PeltCost, type PeltOptions } from "./pelt";
export { benjaminiHochberg } from "./fdr";
