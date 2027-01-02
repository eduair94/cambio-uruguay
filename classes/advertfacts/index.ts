// What an advert says, one entry per directory. Called while a job builds its public rows
// (classes/autos/project.ts, classes/propertysales/project.ts…), so nobody waits for it on a page.
import { goodsClaims, homeSaleClaims, rentalClaims, vehicleClaims, type RentalTermsSaid } from "./claims";
import { readFinancing } from "./financing";
import { ADVERT_CLAIMS, type AdvertClaim, type AdvertFacts, type AdvertPrice } from "./types";

export * from "./types";
export type { RentalTermsSaid } from "./claims";

/** In the order of the closed list, so the same advert always gives the same row. */
const ordered = (claims: Iterable<AdvertClaim>): AdvertClaim[] => {
  const set = new Set(claims);
  return ADVERT_CLAIMS.filter(claim => set.has(claim));
};
/** An advert that says nothing of all this keeps no block at all. */
const factsOf = (claims: Iterable<AdvertClaim>, financing: AdvertFacts["financing"]): AdvertFacts | null => {
  const says = ordered(claims);
  return says.length || financing ? { says, financing } : null;
};

/** What the portal's own form answers about a vehicle. */
export interface VehicleForm {
  singleOwner?: boolean | null;
  acceptsTrade?: boolean | null;
  negotiable?: boolean | null;
  factoryWarranty?: boolean | null;
  mechanicalWarranty?: boolean | null;
}
/** The form fills what the text does not say; where both speak, the seller's own words stay. */
function withForm(claims: readonly AdvertClaim[], form: VehicleForm | null | undefined): Set<AdvertClaim> {
  const all = new Set(claims);
  if (!form) return all;
  if (form.singleOwner) all.add("unico_dueno");
  if (form.negotiable) all.add("negociable");
  if (form.factoryWarranty) all.add("garantia_fabrica");
  else if (form.mechanicalWarranty && !all.has("garantia_fabrica")) all.add("garantia");
  if (typeof form.acceptsTrade === "boolean" && !all.has("permuta") && !all.has("no_permuta")) all.add(form.acceptsTrade ? "permuta" : "no_permuta");
  return all;
}

/** Seven years is the longest car credit in the adverts read (1/1/2027: 72 instalments). */
const VEHICLE_MONTHS = 84;
const HOME_MONTHS = 360;

export function vehicleAdvertFacts(title: string, description: string | null | undefined, price: AdvertPrice, form?: VehicleForm | null): AdvertFacts | null {
  const text = description ?? "";
  const money = readFinancing(title, text, price, { maxMonths: VEHICLE_MONTHS });
  return factsOf([...money.claims, ...withForm(vehicleClaims(title, text), form)], money.financing);
}

export function homeSaleAdvertFacts(title: string, description: string | null | undefined, price: AdvertPrice, house: boolean): AdvertFacts | null {
  const text = description ?? "";
  const money = readFinancing(title, text, price, { maxMonths: HOME_MONTHS, home: true });
  return factsOf([...money.claims, ...homeSaleClaims(title, text, house)], money.financing);
}

/** Land: how it is paid. Its other facts are in classes/terrenos/facts.ts. */
export function landAdvertFacts(title: string, description: string | null | undefined, price: AdvertPrice): AdvertFacts | null {
  const text = description ?? "";
  const money = readFinancing(title, text, price, { maxMonths: HOME_MONTHS });
  return factsOf([...money.claims, ...goodsClaims(title, text).filter(claim => claim !== "garantia")], money.financing);
}

export interface RentalAdvertFacts { says: AdvertClaim[]; terms: RentalTermsSaid }
export function rentalAdvertFacts(title: string, description: string | null | undefined, house: boolean): RentalAdvertFacts | null {
  const { claims, terms } = rentalClaims(title, description ?? "", house);
  return claims.length || terms.contractMonths !== null || terms.depositMonths !== null ? { says: ordered(claims), terms } : null;
}

export function goodsAdvertFacts(title: string, description: string | null | undefined): AdvertFacts | null {
  return factsOf(goodsClaims(title, description ?? ""), null);
}
