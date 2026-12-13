// The directory link a reply carries: `/alquileres-uruguay` or `/autos-usados-uruguay` with the
// request's filters in the parameters the pages read (app/utils/rentals.ts `normalizeRentalQuery`,
// app/utils/cars.ts `normalizeCarsQuery`; parity in tests/fbgroups/links.test.ts). Three traps of
// those parsers, measured 2026-12-12: a rental `priceMax` is always pesos (whatever `currency`
// says), a car `priceMax` is always dollars, and a car `model` carries its brand (`volkswagen-gol`).
// requests.ts already drops a price in the other currency, so every filter here is one the page
// applies, and the reply's words (describeRequest) say no more than the link shows.
import { slugify } from "../autos/normalize";
import type { ParsedRequest } from "./requests";

export const SITE_ORIGIN = "https://cambio-uruguay.com";

/** So GA4 can count the visits the replies bring (the LinkedIn posts carry utm_source=linkedin). */
const UTM = { utm_source: "facebook", utm_medium: "grupos", utm_campaign: "respuesta-busco" };

export function requestLink(request: ParsedRequest): string {
  const params = new URLSearchParams();
  if (request.vertical === "alquiler") {
    if (request.department) params.set("department", request.department);
    if (request.neighborhoods.length === 1) params.set("neighborhood", request.neighborhoods[0]!);
    else if (request.neighborhoods.length > 1) params.set("neighborhoods", request.neighborhoods.join(","));
    if (request.propertyType) params.set("type", request.propertyType);
    // A minimum: «2 dormitorios» also shows the 3-bedroom ones; a monoambiente is exact (0).
    if (request.bedrooms !== null) params.set("bedrooms", String(request.bedrooms));
    if (request.maxPrice && request.currency === "UYU") params.set("priceMax", String(request.maxPrice));
    if (request.pets) params.set("pets", "1");
  } else {
    if (request.brand) params.set("brand", slugify(request.brand));
    if (request.brand && request.model) params.set("model", `${slugify(request.brand)}-${slugify(request.model)}`);
    if (request.minYear) params.set("yearMin", String(request.minYear));
    if (request.maxPrice && request.currency === "USD") params.set("priceMax", String(request.maxPrice));
  }
  for (const [key, value] of Object.entries(UTM)) params.set(key, value);
  const path = request.vertical === "alquiler" ? "/alquileres-uruguay" : "/autos-usados-uruguay";
  return `${SITE_ORIGIN}${path}?${params.toString()}`;
}
