import type { DepositoSource } from "../depositos/types";

/** PRIVATE (`shopsales`): one shop for sale, as published. The page shows a few of each zone with a link to the advert. */
export interface ShopSale {
  id: string;
  source: DepositoSource;
  url: string;
  title: string;
  priceUsd: number;
  m2: number;
  department: string;
  /** As the portal writes it. "" when it names none. */
  place: string;
  /** The point the portal draws, exact or of the surroundings. */
  geo: { lat: number; lng: number } | null;
  image: string | null;
}
