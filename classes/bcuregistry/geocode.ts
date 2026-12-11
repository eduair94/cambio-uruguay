// El punto del mapa de una sucursal que el BCU lista sin coordenadas, por el proxy de Google del
// sitio (el mismo de alquileres, `fetchGeocode`). La regla de aceptación es la de alquileres
// (`acceptGeocode`: intersección que comparte una palabra, o dirección exacta con el número del
// texto) MÁS una propia: el departamento de la respuesta tiene que ser el que dice el BCU. Sin
// ella, "18 de Julio 1234" de Rivera cae en Montevideo, que es la más conocida para Google.
import { acceptGeocode, type GeocodePoint } from "../rentals/facebookDetail";
import { fetchGeocode, type GeocodeFetch } from "../rentals/facebookGeocode";

const flat = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(departamento|department|depto)( de| of)?\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** La consulta: dirección, localidad (si no repite el departamento), departamento, país. */
export function branchGeocodeQuery(address: string, locality: string, department: string): string {
  const parts = [address.replace(/\s*-\s*$/, "").trim()];
  if (locality && flat(locality) !== flat(department)) parts.push(locality);
  if (department) parts.push(department);
  parts.push("Uruguay");
  return parts.filter(Boolean).join(", ");
}

/** El departamento que Google le asigna al resultado (administrative_area_level_1), o "". */
function resultDepartment(result: unknown): string {
  const components = (result as { address_components?: Array<{ long_name?: string; types?: string[] }> } | null)?.address_components;
  if (!Array.isArray(components)) return "";
  const area = components.find((c) => Array.isArray(c.types) && c.types.includes("administrative_area_level_1"));
  return area?.long_name ? flat(area.long_name) : "";
}

/** Acepta el resultado sólo si pasa la regla de alquileres y cae en el departamento del BCU. */
export function acceptBranchGeocode(query: string, department: string, result: unknown): GeocodePoint | null {
  const point = acceptGeocode(query, result);
  if (!point) return null;
  const want = flat(department);
  if (!want) return point;
  const got = resultDepartment(result);
  return got && got === want ? point : null;
}

export async function geocodeBranch(
  address: string,
  locality: string,
  department: string,
  fetchImpl: GeocodeFetch = fetchGeocode
): Promise<{ point: GeocodePoint | null; query: string }> {
  const query = branchGeocodeQuery(address, locality, department);
  if (!address.trim()) return { point: null, query };
  return { point: acceptBranchGeocode(query, department, await fetchImpl(query)), query };
}
