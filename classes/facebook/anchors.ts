/**
 * Marketplace anchors for the interior: department capitals read with Marketplace's own radius.
 *
 * A Marketplace search is anchored on one place, and every reader anchors on Montevideo by default,
 * so an advert in Salto or Tacuarembó only shows up when Facebook happens to rank it in. Without a
 * radius an anchor barely filters: the category "from Rivera" was Paysandú, Salto and Florida, and
 * "from Tacuarembó" mostly Montevideo. With `radius=40` it is the town (2026-10-11, new rental
 * adverts in the anchor's own department): Salto 79 of 80, Tacuarembó 86/86, Colonia 60/60, Paysandú
 * 40/40, Rivera 24/24, Rocha 23/23, Maldonado 27/35, San José 31/33, Durazno 25/29, Treinta y Tres
 * 14/15, Artigas 12/12, Canelones 19/42 (the rest Montevideo's edge). Not here because Facebook does
 * not resolve the slug and answers the national list: melo, fray-bentos, mercedes, trinidad,
 * florida, minas and, with a radius, ciudad-de-la-costa. Small towns can end on their first page,
 * so a list read from one of these is `narrow`.
 *
 * Read by rentals (the category), and since 2026-12-19 as text searches by the lawn mowers, autos
 * (the capitals its national slices leave out), computadoras, equipar (heladera, lavarropas, cocina)
 * and movilidad. A text search within the radius answers the town; the vehicles CATEGORY within one
 * was measured to answer mostly Montevideo (classes/autos/sources/facebookBrowser.ts).
 *
 * The radius stays at the measured 40 km: Colonia is ~50 km from Buenos Aires and Rivera is one
 * street from Santana do Livramento, and a wider radius was never measured against that.
 */
export const UY_INTERIOR_ANCHORS = [
  "salto", "tacuarembo", "colonia-del-sacramento", "paysandu", "rivera", "rocha", "maldonado", "san-jose-de-mayo",
  "durazno", "treinta-y-tres", "artigas", "canelones",
] as const;

/** Marketplace's radius filter (km) for {@link UY_INTERIOR_ANCHORS}; see there. */
export const UY_INTERIOR_ANCHOR_RADIUS_KM = 40;
