/** Un 0 km ofrecido en la web de una marca o una concesionaria, todavía sin identificar. */
export interface NewCarOffer {
  brand: string | null;
  name: string;
  version: string | null;
  /** null cuando el sitio no dice de qué año es. */
  year: number | null;
  priceUsd: number;
  from: boolean;
  url: string;
  picture: string | null;
  /** Lo que el sitio dice de motor o combustible fuera del nombre. */
  info: string | null;
}
