// Núcleo estadístico del termómetro del mercado: matemática pura, sin I/O.
export { normalCdf, twoSidedP } from "./normal";
export { mannKendall, averageRanks, type MannKendallResult } from "./mannKendall";
export { theilSen, median, pairwiseSlopes } from "./theilSen";
export { driftTest, defaultNeweyWestLag, type DriftResult } from "./neweyWest";
export { pelt } from "./pelt";
export { benjaminiHochberg } from "./fdr";
