// Dónde está Uruguay y en qué departamento cae un punto: el barrido de Google no paga búsquedas en
// Buenos Aires, y una ficha sin departamento en su dirección lo toma de acá.
//
// Los contornos (`departments.json`, © OpenStreetMap, ODbL) están simplificados a unos 600 m: sirven para
// decidir qué se busca y para una ficha sin departamento escrito, no para discutir un límite. El
// departamento que escribe la dirección manda siempre.
import data from "./departments.json";

type Ring = readonly (readonly number[])[];
interface Shape {
  name: string;
  rings: readonly Ring[];
  /** oeste, sur, este, norte */
  box: readonly [number, number, number, number];
}

const SHAPES: readonly Shape[] = Object.entries(data.departments as unknown as Record<string, Ring[]>).map(([name, rings]) => {
  const xs = rings.flat().map(point => point[0]);
  const ys = rings.flat().map(point => point[1]);
  return { name, rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
});
export const DEPARTMENTS: readonly string[] = SHAPES.map(shape => shape.name);

function inRing(ring: Ring, lng: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function departmentAt(lat: number, lng: number): string | null {
  const shape = SHAPES.find(({ box, rings }) => lng >= box[0] && lat >= box[1] && lng <= box[2] && lat <= box[3] && rings.some(ring => inRing(ring, lng, lat)));
  return shape?.name ?? null;
}
