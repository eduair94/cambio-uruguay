// Las zonas que se comparan: los 62 barrios de Montevideo y las localidades de 5.000 habitantes o más.
import { slugify } from "../../autos/normalize";
import { INE_DISPLAY_NAMES } from "../../propertyzones/names";
import type { PopulationUnit } from "./population";

/** Con menos gente, tener uno o ninguno es casualidad y no dice nada. */
export const MIN_POPULATION = 5_000;

/** El INE escribe en mayúsculas y sin tildes; por código de localidad del Censo 2023. */
const LOCALITY_NAMES: Readonly<Record<string, string>> = {
  "02020": "Artigas", "02021": "Bella Unión", "03024": "Paso Carrasco", "03221": "Las Piedras", "03320": "Canelones",
  "03321": "La Paz", "03322": "Pando", "03323": "Santa Lucía", "03343": "18 de Mayo", "03421": "Progreso",
  "03422": "San Ramón", "03521": "Barros Blancos", "03523": "Colonia Nicolich", "03524": "Joaquín Suárez", "03527": "Sauce",
  "03528": "Tala", "03529": "Villa Crespo y San Andrés", "03530": "Camino Andaluz y Ruta 84", "03621": "Atlántida",
  "03627": "Parque del Plata", "03629": "San Jacinto", "03631": "Toledo", "03633": "San José de Carrasco",
  "03722": "Barra de Carrasco", "03726": "Las Toscas", "03727": "Parque Carrasco", "03729": "Salinas", "03732": "Solymar",
  "03828": "El Pinar", "03830": "Pinamar y Pinepark", "03831": "Lagomar", "03953": "Lomas de Solymar", "03957": "Marindia",
  "03959": "Neptunia", "04020": "Melo", "04522": "Río Branco", "05320": "Colonia del Sacramento", "05321": "Carmelo",
  "05323": "Juan Lacaze", "05421": "Nueva Helvecia", "05422": "Rosario", "05423": "Nueva Palmira", "05522": "Tarariras",
  "06020": "Durazno", "06421": "Sarandí del Yí", "07320": "Trinidad", "08220": "Florida", "08421": "Sarandí Grande",
  "09220": "Minas", "09522": "José Pedro Varela", "10020": "Maldonado", "10021": "Punta del Este", "10321": "San Carlos",
  "10522": "Pan de Azúcar", "10523": "Piriápolis", "11120": "Paysandú", "11521": "Guichón", "11522": "Nuevo Paysandú",
  "11951": "Chacras de Paysandú", "12320": "Fray Bentos", "12421": "Young", "13020": "Rivera", "13522": "Tranqueras",
  "14320": "Rocha", "14421": "Castillos", "14422": "Lascano", "14521": "Chuy", "14722": "La Paloma", "15120": "Salto",
  "16021": "Ciudad del Plata", "16220": "San José de Mayo", "16421": "Libertad", "17220": "Mercedes", "17321": "Dolores",
  "18020": "Tacuarembó", "18321": "Paso de los Toros", "19220": "Treinta y Tres", "19956": "Ejido de Treinta y Tres",
};
/** Los barrios de la Ciudad de la Costa son cada uno una localidad para el INE, pero una sola ciudad para la ley. */
const COSTA = new Set(["03633", "03722", "03727", "03732", "03828", "03831", "03953"]);

const DEPARTMENTS = [
  "Montevideo", "Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja", "Maldonado",
  "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres",
] as const;

export interface ZoneName {
  id: string;
  name: string;
  department: string;
  kind: "barrio" | "ciudad";
  /** La ciudad entera, para las reglas que se miden por ciudad. */
  city: string;
}

export const isBarrio = (code: string): boolean => code.startsWith("b");

/** null si el lugar es chico y no se compara. */
export function zoneOf({ code, population }: Pick<PopulationUnit, "code" | "population">): ZoneName | null {
  if (isBarrio(code)) {
    const name = INE_DISPLAY_NAMES[String(Number(code.slice(1)))];
    return { id: slugify(name), name, department: "Montevideo", kind: "barrio", city: "Montevideo" };
  }
  if (population < MIN_POPULATION) return null;
  const name = LOCALITY_NAMES[code];
  if (!name) throw new Error(`La localidad ${code} pasó los ${MIN_POPULATION} habitantes y no tiene nombre en zones.ts`);
  const coast = COSTA.has(code);
  return { id: slugify(name), name, department: DEPARTMENTS[Number(code.slice(0, 2)) - 1], kind: "ciudad", city: coast ? "Ciudad de la Costa" : name };
}
