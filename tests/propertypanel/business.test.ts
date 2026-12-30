import { describe, expect, it } from "vitest";
import { buildAgencies, businessCore, type PanelAdvert } from "../../classes/propertypanel/agencies";
import { agencyProfiles, businessQueries, digitsOf, linkBusiness, ownDomain, type AgencyProfile, type GooglePlace } from "../../classes/propertypanel/business";
import { businessRefusal, judgeBusinesses, placesByNode, readBusinesses, type StoredBusiness } from "../../classes/propertypanel/businessStore";
import { placeOf } from "../../classes/propertypanel/google";

let next = 0;
const place = (name: string, over: Partial<GooglePlace> = {}): GooglePlace => ({
  placeId: `p${++next}`, name, address: "", country: "UY", department: "Montevideo", types: ["real_estate_agency"], status: "OPERATIONAL",
  phone: null, website: null, mapsUrl: null, rating: 4.5, reviews: 10, hours: [], point: null, ...over,
});
const agency = (name: string, over: Partial<AgencyProfile> = {}): AgencyProfile => ({
  id: `infocasas:${name}`, name, names: [name], departments: [{ name: "Montevideo", adverts: 40 }], phones: new Set(), domains: new Set(), ...over,
});
const mainOf = (who: AgencyProfile, places: GooglePlace[]) => { const link = linkBusiness(who, places); return link && link !== "ambiguous" ? link.main.name : link; };

describe("which business of Google Maps is an agency", () => {
  it("is the one of its name, its trade and its department", () => {
    expect(mainOf(agency("Acsa"), [place("ACSA Inmobiliaria")])).toBe("ACSA Inmobiliaria");
    expect(mainOf(agency("Acsa"), [place("Acsa", { types: ["store"] })])).toBeNull();
    expect(mainOf(agency("Acsa"), [place("Acsa Propiedades", { department: "Salto" })])).toBeNull();
    expect(mainOf(agency("Libra Inmobiliaria"), [place("Libra Propiedades", { country: "AR" })])).toBeNull();
    expect(mainOf(agency("Acsa"), [place("ACSA Inmobiliaria", { status: "CLOSED_PERMANENTLY" })])).toBeNull();
  });

  it("reads through the trade, the legal form and the city, never through a neighbourhood or another word", () => {
    for (const [ours, google] of [
      ["Inmobiliaria Nicolás De Módena", "Nicolás De Módena Inmobiliaria / Real Estate en Punta del Este y Montevideo"],
      ["Inmobiliaria Scrollini Propiedades", "ScrolliniPropiedades"], ["ARQUIBROKERS SAS", "Arquibrokers Servicios Inmobiliarios"],
      ["Boston-Clarks-Inmuebles", "Boston Clarks Investments"],
    ] as const) expect(mainOf(agency(ours), [place(google)])).toBe(google);
    for (const [ours, google] of [["Foti Carrasco", "Foti Negocios Inmobiliarios"], ["RE/MAX", "REMAX Focus"], ["Imperium", "Imperium Lion"], ["Meikle", "Alejandra Meikle Negocios Inmobiliarios"]] as const)
      expect(mainOf(agency(ours), [place(google)])).toBeNull();
  });

  it("gives none when two businesses of the same name could be it", () => {
    const two = [place("Meikle Bienes Raíces", { website: "https://meikle.uy" }), place("Meikle Inmobiliaria", { website: "https://otromeikle.com" })];
    expect(linkBusiness(agency("Meikle"), two)).toBe("ambiguous");
  });

  it("takes the one with the agency's phone or website, whatever the other has", () => {
    const rival = place("Meikle Inmobiliaria", { reviews: 900 });
    const byPhone = linkBusiness(agency("Meikle", { phones: new Set(["59899123456"]) }), [rival, place("Alejandra Meikle", { phone: "+598 99 123 456" })]);
    expect(byPhone).toMatchObject({ main: { name: "Alejandra Meikle" }, offices: [], proof: "phone" });
    const bySite = linkBusiness(agency("Meikle", { domains: new Set(["meikle.uy"]) }), [rival, place("Meikle Bienes Raíces", { website: "http://www.meikle.uy/contacto" })]);
    expect(bySite).toMatchObject({ main: { name: "Meikle Bienes Raíces" }, proof: "website" });
    // A phone alone, of a business with nothing of its name, is a shared line.
    expect(linkBusiness(agency("Meikle", { phones: new Set(["59899123456"]) }), [place("Edificio Alfa", { phone: "+598 99 123 456" })])).toBeNull();
  });

  it("lists its other offices, the one with most reviews first", () => {
    const site = { website: "https://acsa.com.uy/" };
    const link = linkBusiness(agency("Acsa"), [place("ACSA Inmobiliaria - Sucursal Pocitos", { ...site, reviews: 141 }), place("ACSA Inmobiliaria", { ...site, reviews: 893 })]);
    expect(link).toMatchObject({ main: { reviews: 893 }, offices: [{ reviews: 141 }], proof: "name" });
  });
});

describe("what proves it", () => {
  it("is a phone or a site that only that agency uses, from adverts that name it", () => {
    const names = (id: string) => ({ id, name: id, names: [{ name: id }] });
    const advert = (agencyId: string, listingId: string, agencyBasis = "named") => ({ agencyId, listingId, agencyBasis, department: "Montevideo" });
    const [a, b] = agencyProfiles([names("a"), names("b")], [advert("a", "1"), advert("a", "2"), advert("b", "3"), advert("b", "4", "matched")], [
      { listingId: "1", phone: "099 123 456" }, { listingId: "2", phone: "098111222" }, { listingId: "3", phone: "+598 98 111 222" }, { listingId: "4", phone: "091000000" },
      { listingId: "1", site: "ventas@a.com.uy" }, { listingId: "3", site: "b@gmail.com" },
    ]);
    expect([...a!.phones]).toEqual(["59899123456"]);
    expect([...a!.domains]).toEqual(["a.com.uy"]);
    expect([b!.phones.size, b!.domains.size]).toEqual([0, 0]);
    expect(a!.departments).toEqual([{ name: "Montevideo", adverts: 2 }]);
  });

  it("reads one number written in many ways, and no site shared by many", () => {
    for (const phone of ["099123456", "+598 99 123 456", "0059899123456", "99123456"]) expect(digitsOf(phone)).toBe("59899123456");
    expect(digitsOf("2604 7480")).toBe("59826047480");
    for (const shared of ["https://www.facebook.com/x", "https://instagram.com/x", "x@gmail.com", "https://www.infocasas.com.uy/x", "", null]) expect(ownDomain(shared)).toBeNull();
    expect(ownDomain("www.foti.com.uy/venta")).toBe("foti.com.uy");
  });

  it("searches with the department first and does not repeat the trade", () => {
    expect(businessQueries({ names: ["Acsa"], departments: [{ name: "Montevideo", adverts: 1 }] })).toEqual(["Acsa inmobiliaria Montevideo Uruguay", "Acsa inmobiliaria Uruguay"]);
    expect(businessQueries({ names: ["Bonsai Propiedades"], departments: [] })).toEqual(["Bonsai Propiedades Uruguay"]);
  });
});

describe("one agency split between portals", () => {
  const advert = (source: string, sellerName: string): PanelAdvert => ({
    id: `${source}:${++next}`, source, operation: "rent", sellerName, agencyKey: null, owner: false, title: `Casa ${next}`, department: "Montevideo", neighborhood: "Pocitos", propertyType: "casa", bedrooms: 2, price: 1_000 + next, currency: "USD",
  });

  it("is joined when Google takes both names for one business", () => {
    const rows = [advert("elpais", "ONEX"), advert("casasweb", "Onex Propiedades"), advert("casasweb", "Otra")];
    const places = new Map([["elpais:onex", "p"], ["casasweb:onex-propiedades", "p"], ["casasweb:otra", "p"]]);
    expect(buildAgencies(rows).agencies).toHaveLength(3);
    const joined = buildAgencies(rows, places);
    // Same place under another name: not enough.
    expect(joined.agencies.map(row => row.names.length)).toEqual([2, 1]);
    expect(joined.of(rows[1]!.id)!.agencyId).toBe(joined.of(rows[0]!.id)!.agencyId);
  });

  it("keeps a neighbourhood in the name", () => {
    expect(businessCore("Foti Carrasco")).not.toBe(businessCore("Foti Propiedades"));
    expect(businessCore("La Casa")).toBe("lacasa");
  });
});

describe("a run", () => {
  const google = (answers: Record<string, string[] | null>, details: Record<string, GooglePlace | "gone" | null>) => ({
    search: async (query: string) => Object.entries(answers).find(([name]) => query.startsWith(name))?.[1] ?? null,
    details: async (id: string) => details[id] ?? null,
  });

  it("knows nothing of an agency when Google failed on it, and reads again the place it had", async () => {
    const here = place("ACSA Inmobiliaria", { placeId: "acsa" });
    const agencies = [agency("Acsa"), agency("Braglia"), agency("Kaplan")];
    const found = await readBusinesses(agencies, google({ Acsa: [], Kaplan: ["lost"] }, { acsa: here }), new Map([["infocasas:Acsa", ["acsa"]]]));
    expect([...found]).toEqual([["infocasas:Acsa", [here]]]);
  });

  it("keeps each answer with the names it is about, without a phone that asked not to be shown", async () => {
    const { phoneHash } = await import("../../classes/negocios/whatsapp");
    const acsa = agency("Acsa"), phone = "+598 2902 0000";
    const [row, ...rest] = judgeBusinesses([acsa, agency("Braglia")], new Map([[acsa.id, ["elpais:acsa"]]]), new Map([[acsa.id, [place("Acsa Inmobiliaria", { phone })]]]), new Set([phoneHash(phone)]), "2026-12-30T00:00:00.000Z");
    expect(row).toMatchObject({ nodes: ["elpais:acsa"], status: "linked", business: { main: { phone: null } } });
    expect(rest).toEqual([]);
    expect(placesByNode([row!])).toEqual(new Map([["elpais:acsa", row!.business!.main.placeId]]));
  });

  it("does not replace the last answers when Google was down or the matches fell", () => {
    const rows = (linked: number, none = 0) => [...Array(linked).fill("linked"), ...Array(none).fill("none")].map(status => ({ status }) as StoredBusiness);
    expect(businessRefusal(100, rows(50, 20), rows(50))).toBeNull();
    expect(businessRefusal(100, rows(50, 10), [])).toMatch(/60 of 100/);
    expect(businessRefusal(100, rows(20, 80), rows(50))).toMatch(/20 agencies linked against 50/);
  });

  it("reads the details of a place", () => {
    expect(placeOf({
      place_id: "x", name: "Acsa", address_components: [{ types: ["administrative_area_level_1"], long_name: "Departamento de Montevideo" }, { types: ["country"], short_name: "UY" }],
      geometry: { location: { lat: -34.9, lng: -56.1 } }, rating: 4.1, user_ratings_total: 893, opening_hours: { weekday_text: ["lunes: 9:00–18:00"] },
    })).toMatchObject({ placeId: "x", country: "UY", department: "Montevideo", rating: 4.1, reviews: 893, hours: ["lunes: 9:00–18:00"], point: { lat: -34.9, lng: -56.1 }, phone: null });
  });
});
