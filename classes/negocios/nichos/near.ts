// Quién está cerca de quién, sin recorrer todo contra todo: los puntos se guardan en cuadros de 1,1 km.
export interface Point {
  lat: number;
  lng: number;
}

const KM_LAT = 110.9;
const kmLng = (lat: number): number => 111.32 * Math.cos((lat * Math.PI) / 180);
const SIDE = 0.01;

export function kmBetween(a: Point, b: Point): number {
  return Math.hypot((a.lat - b.lat) * KM_LAT, (a.lng - b.lng) * kmLng((a.lat + b.lat) / 2));
}

export interface Nearby<T extends Point> {
  within(center: Point, km: number): { item: T; km: number }[];
  /** El más cercano hasta `max` km, o null. */
  nearest(center: Point, max: number): { item: T; km: number } | null;
}

export function nearby<T extends Point>(points: readonly T[]): Nearby<T> {
  const boxes = new Map<number, T[]>();
  const box = (value: number): number => Math.floor(value / SIDE);
  const keyOf = (y: number, x: number): number => y * 100_000 + x;
  for (const point of points) {
    const key = keyOf(box(point.lat), box(point.lng));
    const found = boxes.get(key);
    if (found) found.push(point);
    else boxes.set(key, [point]);
  }
  const within: Nearby<T>["within"] = (center, km) => {
    const dLat = km / KM_LAT;
    const dLng = km / kmLng(center.lat);
    const found: { item: T; km: number }[] = [];
    for (let y = box(center.lat - dLat); y <= box(center.lat + dLat); y++)
      for (let x = box(center.lng - dLng); x <= box(center.lng + dLng); x++)
        for (const item of boxes.get(keyOf(y, x)) ?? []) {
          const distance = kmBetween(center, item);
          if (distance <= km) found.push({ item, km: distance });
        }
    return found;
  };
  return {
    within,
    nearest(center, max) {
      for (let km = Math.min(1, max); ; km = Math.min(km * 2, max)) {
        const found = within(center, km);
        if (found.length) return found.reduce((best, one) => (one.km < best.km ? one : best));
        if (km >= max) return null;
      }
    },
  };
}
