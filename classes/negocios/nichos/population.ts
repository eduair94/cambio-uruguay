// Dónde vive la gente: los habitantes del Censo 2023 de cada barrio y localidad, repartidos en celdas de 185 × 153 m.
//
// `censo2023.json` lo arma build_population.py. El total de cada barrio o localidad es el del INE (Censo 2023, cuadros
// 11 y 15); cómo se reparte ADENTRO lo dice WorldPop 2025 (CC BY 4.0), que lo estima mirando edificios. La población
// rural del interior no está: el INE no la publica por lugar.
import data from "./censo2023.json";

export interface PopulationUnit {
  /** Código INE de localidad 2023, o `b` + número de barrio de Montevideo. */
  code: string;
  name: string;
  department: string;
  population: number;
}
export interface PopulationCell {
  unit: number;
  people: number;
  lat: number;
  lng: number;
}
interface PopulationFile {
  origin: readonly number[];
  /** Celdas por grado. */
  perDegree: number;
  /** `cells`: fila, columna y gente de cada celda, la fila y la columna como diferencia con la celda anterior. */
  units: readonly (PopulationUnit & { cells: string })[];
}

export function loadPopulation(file: PopulationFile = data): { units: PopulationUnit[]; cells: PopulationCell[] } {
  const [west, north] = file.origin;
  const cells: PopulationCell[] = [];
  const units = file.units.map(({ cells: packed, ...unit }, index) => {
    const flat = packed.split(",").map(Number);
    let row = 0;
    let column = 0;
    for (let i = 0; i < flat.length; i += 3) {
      row += flat[i];
      column += flat[i + 1];
      cells.push({ unit: index, people: flat[i + 2], lat: north - (row + 0.5) / file.perDegree, lng: west + (column + 0.5) / file.perDegree });
    }
    return unit;
  });
  return { units, cells };
}
