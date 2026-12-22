// El directorio de desarmaderos y casas de autopartes: `/desarmaderos-de-autos-uruguay`.
// Mirror de la forma pública: app/utils/desarmaderos.ts.

export const DESARMADEROS_KEY = "uy";

/** `desarmadero`: el nombre lo dice. `autopartes`: dice autopartes (que también puede ser pieza nueva) o repuestos usados. */
export type DesarmaderoKind = "desarmadero" | "autopartes";

export interface DesarmaderoEntry {
  /** El place id de Google: identidad de la fila y de «Ver teléfono». */
  placeId: string;
  name: string;
  kind: DesarmaderoKind;
  department: string;
  /** «Barros Blancos», «Maldonado»; null si la dirección no nombra una localidad. */
  locality: string | null;
  /** Barrio de Montevideo (INE), por la coordenada de un local con calle. */
  barrio: string | null;
  /** Calle y número, sin el código Plus ni «Unnamed Road»; null si Google no tiene calle. */
  address: string | null;
  rating: { value: number; count: number } | null;
  firstSeen: string;
  lastSeen: string;
}

export interface DesarmaderosSnapshot {
  key: string;
  generatedAt: string;
  /** Día (Uruguay) de la última lectura de Google. */
  readAt: string;
  entries: DesarmaderoEntry[];
}
