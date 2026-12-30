import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import { isBbvaListingUrl, parseBbvaListing } from "../../classes/kingui/official/bbva";
import { isClubElPaisListingUrl, parseClubElPaisListing } from "../../classes/kingui/official/clubelpais";
import { collectOfficialEvidence, officialUrls, pointOfMapsUrl, type OfficialCache } from "../../classes/kingui/official/collect";
import { departmentList, departmentOfPlace, insideDepartment } from "../../classes/kingui/official/departments";
import { isSantanderListingUrl, parseSantanderListing } from "../../classes/kingui/official/santander";
import { scotiabankListingKey, scotiabankListings } from "../../classes/kingui/official/scotiabank";
import { officialListing, type OfficialListing, type OfficialSite } from "../../classes/kingui/official/types";
import {
  addressMatches,
  applyOfficialVerification,
  geocodeKey,
  judgeIssuer,
  judgeSite,
  placesToGeocode,
  type OfficialEvidence,
} from "../../classes/kingui/official/verify";
import type { ScotiabankRecord } from "../../classes/bankbenefits/scotiabank";
import type { KinguiBrand, KinguiOffer, KinguiPoint } from "../../classes/kingui/types";

const fixture = (name: string) => readFileSync(resolve(__dirname, "fixtures", name), "utf8");

const ALMA_URL = "https://www.clubelpais.com.uy/comercio/alma-boutique/";
const almaHtml = fixture("clubelpais-alma-boutique.html");
const BEEF_URL = "https://www.bbva.com.uy/personas/productos/tarjetas/descuentos/gastronomia/beef-house.html";
const SANTANDER_URL = "https://www.santander.com.uy/beneficios/top-ten";

function point(address: string | null, latitude: number, longitude: number): KinguiPoint {
  return { address, latitude, longitude, rating: null, reviewCount: null, mapsUrl: null, hours: null };
}

function offer(bankId: string, termsUrl: string | null): KinguiOffer {
  return {
    bankId,
    sourceBank: bankId,
    percentage: 20,
    extra: null,
    cardLabel: "",
    text: "20%",
    termsUrl,
    endsAt: null,
    conditions: [],
  };
}

function brand(name: string, points: KinguiPoint[], offers: KinguiOffer[], bankosBrandId: string | null = null): KinguiBrand {
  return {
    id: `kingui-${name}`,
    name,
    category: "Moda y accesorios",
    subcategory: null,
    logoUrl: null,
    rating: null,
    reviewCount: null,
    priceLevel: null,
    address: null,
    location: null,
    points,
    mapsUrl: null,
    googleMapsUrl: null,
    website: null,
    instagram: null,
    locationCount: null,
    needsReview: false,
    firstSeenAt: null,
    offers,
    sources: ["native"],
    bankosBrandId,
  };
}

const site = (text: string, over: Partial<OfficialSite> = {}): OfficialSite => ({
  text,
  department: null,
  point: null,
  mapsLink: null,
  phone: null,
  ...over,
});

const listing = (bankId: string, url: string, sites: OfficialSite[], over: Partial<OfficialListing> = {}): OfficialListing => ({
  ...officialListing({ bankId, url, sites, chainWide: false, phone: null }),
  ...over,
});

// Los dos locales que Tengui publicaba para «Alma Boutique» el 21/12/2026: el bueno (Punta Carretas
// Shopping, José Ellauri 350) y un homónimo de Santa Rosa que Google le encontró al buscar el nombre.
const almaShopping = point(
  "José Ellauri 350, Solano García Esq, 11300 Montevideo, Departamento de Montevideo",
  -34.9239773,
  -56.1587194,
);
const almaSantaRosa = point("GX27+R6R, 91400 Santa Rosa, Departamento de Canelones", -34.4978965, -56.0369753);

const noBankos = { locations: {} };
const evidenceOf = (entries: Array<[string, OfficialListing | null]>, extra: Partial<OfficialEvidence> = {}): OfficialEvidence => ({
  listings: new Map(entries),
  geocodes: new Map(),
  ...extra,
});

describe("la ficha oficial de Club El País", () => {
  it("lee la dirección concreta, su departamento y el teléfono", () => {
    expect(parseClubElPaisListing(almaHtml, ALMA_URL)).toMatchObject({
      bankId: "clubelpais",
      url: ALMA_URL,
      places: ["Punta Carretas Shopping Nivel II, Montevideo"],
      sites: [{ text: "Punta Carretas Shopping Nivel II, Montevideo", department: "Montevideo", point: null }],
      departments: [],
      chainWide: false,
      phone: "2711 7029",
    });
  });

  it("«Ver Sucursales» es toda la cadena, no una dirección", () => {
    const html =
      '<span class="lugar-comercio text-sm"><a href="https://acher.com.uy/tiendas" title="Locales">Ver Sucursales</a></span>';
    expect(parseClubElPaisListing(html, "https://www.clubelpais.com.uy/comercio/acher/")).toMatchObject({
      places: [],
      chainWide: true,
      phone: null,
    });
  });

  it("una página sin el bloque de dirección no confirma ni descarta nada", () => {
    expect(parseClubElPaisListing("<html><body>Inicio</body></html>", ALMA_URL)).toBeNull();
  });

  it("sólo reconoce fichas de comercio de clubelpais.com.uy", () => {
    expect(isClubElPaisListingUrl(ALMA_URL)).toBe(true);
    expect(isClubElPaisListingUrl("https://www.clubelpais.com.uy/vestimenta/")).toBe(false);
    expect(isClubElPaisListingUrl("http://www.clubelpais.com.uy/comercio/alma-boutique/")).toBe(false);
    expect(isClubElPaisListingUrl("https://clubelpais.com.uy.evil.com/comercio/x/")).toBe(false);
  });
});

describe("la ficha oficial de BBVA", () => {
  it("lee cada local con su departamento y su enlace de Maps («Local en Canelones:»)", () => {
    const parsed = parseBbvaListing(fixture("bbva-beef-house.html"), BEEF_URL)!;
    expect(parsed.chainWide).toBe(false);
    expect(parsed.sites).toEqual([
      expect.objectContaining({
        text: "Chucarro 1210, Pocitos, Montevideo",
        department: "Montevideo",
        mapsLink: "https://goo.gl/maps/eGE5XQUCkxHy37js6",
      }),
      expect.objectContaining({
        department: "Canelones",
        mapsLink: "https://goo.gl/maps/EbLGaQ1pkcTdTo5Q7",
      }),
    ]);
    expect(parsed.sites[1]!.text).toContain("Lagomar");
  });

  it("encabezados que son sólo el departamento («Montevideo:», «Canelones:»)", () => {
    const parsed = parseBbvaListing(fixture("bbva-glassy-waves.html"), BEEF_URL)!;
    expect(parsed.sites.map((s) => s.department)).toEqual(["Montevideo", "Montevideo", "Canelones", "Maldonado", "Maldonado"]);
    // El enlace roto en el href se recupera de la etiqueta accesible.
    expect(parsed.sites[2]!.mapsLink).toBe("https://maps.app.goo.gl/MbzZzo5BSPcGyKyNA");
  });

  it("«Local:» con la dirección en el párrafo de abajo", () => {
    const parsed = parseBbvaListing(fixture("bbva-amici.html"), BEEF_URL)!;
    expect(parsed.sites).toHaveLength(1);
    expect(parsed.sites[0]!.text).toContain("El madroño local 3");
    expect(parsed.sites[0]!.mapsLink).toBe("https://maps.app.goo.gl/wfM9ChwPTPXoMR4G6");
  });

  it("«Consulta las sucursales adheridas» es toda la cadena", () => {
    expect(parseBbvaListing(fixture("bbva-bocatti.html"), BEEF_URL)).toMatchObject({ chainWide: true, sites: [] });
  });

  it("el teléfono al final del renglón no queda en la dirección", () => {
    const html =
      '<div class="promodetail__text"><p><b>Local:</b></p><ul><li>Fondar 541 - Teléfono: 4364 8338</li></ul></div>';
    expect(parseBbvaListing(html, BEEF_URL)!.sites).toMatchObject([
      { text: "Fondar 541", phone: "4364 8338" },
    ]);
  });

  it("sólo reconoce fichas de descuento de bbva.com.uy, nunca las `.content.html` que robots.txt cierra", () => {
    expect(isBbvaListingUrl(BEEF_URL)).toBe(true);
    expect(isBbvaListingUrl(BEEF_URL.replace(".html", ".content.html"))).toBe(false);
    expect(isBbvaListingUrl("https://www.bbva.com.uy/personas/inicio.html")).toBe(false);
    expect(isBbvaListingUrl("https://bbva.com.uy.evil.com/personas/productos/tarjetas/descuentos/a/b.html")).toBe(false);
  });
});

describe("la ficha oficial de Santander", () => {
  it("lee cada local con el punto exacto que publica", () => {
    const parsed = parseSantanderListing(fixture("santander-top-ten.html"), SANTANDER_URL)!;
    expect(parsed.sites).toEqual([
      expect.objectContaining({ text: "Scosería 2612", point: { lat: -34.91535, lng: -56.1559214 } }),
      expect.objectContaining({ text: "Sarandí 275", point: { lat: -34.90882, lng: -56.2093561 } }),
    ]);
  });

  it("una página que no es una ficha de beneficio no dice nada", () => {
    expect(parseSantanderListing("<html><body>Error</body></html>", SANTANDER_URL)).toBeNull();
    expect(isSantanderListingUrl(SANTANDER_URL)).toBe(true);
    expect(isSantanderListingUrl("https://www.santander.com.uy/personas")).toBe(false);
  });
});

describe("Scotiabank: departamentos por beneficio", () => {
  const record = (titulo: string, departamento: string, hasta = "2027-03-01"): ScotiabankRecord => ({
    titulo,
    desde: "2026-12-01",
    hasta,
    dias: "",
    departamento,
    localidad: "",
    legal: "",
  });

  it("junta los departamentos de los beneficios vigentes con el mismo nombre", () => {
    const listings = scotiabankListings(
      [record("Moby Dick", "maldonado"), record("Moby Dick", "rocha"), record("Moby Dick", "montevideo", "2026-01-01")],
      "2026-12-21",
    );
    expect(listings.get(scotiabankListingKey("MOBY DICK"))).toMatchObject({
      bankId: "scotiabank",
      departments: ["Maldonado", "Rocha"],
      chainWide: false,
    });
  });

  it("uno nacional o con un lugar que no se reconoce no restringe nada", () => {
    const listings = scotiabankListings([record("Baby City", "maldonado"), record("Baby City", "todo el país")], "2026-12-21");
    expect(listings.get(scotiabankListingKey("Baby City"))!.chainWide).toBe(true);
  });

  it("los nombres de departamento se leen enteros, también los compuestos", () => {
    expect(departmentList("Treinta y Tres, Rocha")).toEqual(["Treinta y Tres", "Rocha"]);
    expect(departmentList("maldonado / rocha")).toEqual(["Maldonado", "Rocha"]);
    expect(departmentList("maldonado, la luna")).toBeNull();
    expect(departmentOfPlace("Ruta 10, Punta Ballena")).toBe("Maldonado");
  });
});

describe("contrastar un local con lo que publica el emisor", () => {
  it("una dirección coincide por puerta y calle, aunque se escriba distinto", () => {
    expect(addressMatches("Pesaro 2917 Esq. Madreselva", "Pésaro 2917, Madreselva Esquina, 12000 Montevideo")).toBe(true);
    expect(addressMatches("Benito Blanco 705", "Juan Benito Blanco 705, 11300 Montevideo")).toBe(true);
    expect(addressMatches("Av. Viña del Mar y Valparaíso", "Valparaiso Viña del Mar y, 20100 Punta del Este")).toBe(true);
    expect(addressMatches("Solano García 2454", "Solano García 2403, 11300 Montevideo")).toBe(false);
    expect(addressMatches("Juan Carlos Gómez 1386", "Arenal Grande 2123, 11800 Montevideo")).toBe(false);
    // La misma dirección escrita igual, aunque no tenga puerta (Burger Time, Santander, 21/12/2026).
    const giannattasio = "Av. Giannattasio, 15000 Ciudad de la Costa, Departamento de Canelones";
    expect(addressMatches(giannattasio, giannattasio)).toBe(true);
    expect(addressMatches("Av. Italia", "Av. Italia")).toBe(false);
  });

  it("el shopping que nombra la ficha confirma al local que cae adentro y descarta al de otro departamento", () => {
    const shopping = site("Punta Carretas Shopping Nivel II, Montevideo", { department: "Montevideo" });
    const spot = (p: KinguiPoint) => ({ lat: p.latitude, lng: p.longitude, address: p.address });
    expect(judgeSite(shopping, spot(almaShopping), evidenceOf([])).kind).toBe("match");
    const far = judgeSite(shopping, spot(almaSantaRosa), evidenceOf([]));
    expect(far.kind).toBe("elsewhere");
    expect(far.why).toContain("49 km");
  });

  it("el punto del emisor decide: cerca confirma, lejos descarta, en el medio no dice nada", () => {
    const pinned = site("Scosería 2612", { point: { lat: -34.91535, lng: -56.1559214 } });
    expect(judgeSite(pinned, { lat: -34.9155, lng: -56.156, address: null }, evidenceOf([])).kind).toBe("match");
    expect(judgeSite(pinned, { lat: -34.905, lng: -56.2, address: null }, evidenceOf([])).kind).toBe("elsewhere");
    expect(judgeSite(pinned, { lat: -34.923, lng: -56.157, address: null }, evidenceOf([])).kind).toBe("unknown");
  });

  it("un enlace de Maps del emisor confirma solo, pero contradice sólo si su dirección escrita lo corrobora", () => {
    const linked = site("Chucarro 1210, Pocitos, Montevideo", { department: "Montevideo", mapsLink: "https://goo.gl/maps/x" });
    const links = new Map([["https://goo.gl/maps/x", { lat: -34.9117, lng: -56.1497 }]]);
    // Carrasco: a 8 km, dentro de Montevideo (el departamento no decide).
    const carrasco = { lat: -34.885, lng: -56.06, address: null };
    // Confirma sin más: el local está donde apunta el enlace.
    expect(judgeSite(linked, { lat: -34.9118, lng: -56.1498, address: null }, evidenceOf([], { links })).kind).toBe("match");
    // Lejos y sin geocodificar la dirección: el enlace solo no prueba nada.
    expect(judgeSite(linked, carrasco, evidenceOf([], { links })).kind).toBe("unknown");
    // La dirección geocodificada cae donde el enlace: ahora sí lo pone en otro lado.
    const geocodes = new Map([[geocodeKey(linked.text, "Montevideo"), { lat: -34.912, lng: -56.15 }]]);
    expect(judgeSite(linked, carrasco, evidenceOf([], { links, geocodes })).kind).toBe("elsewhere");
  });

  it("un enlace que contradice su propia dirección no saca al local que la dirección confirma (Dollar, 21/12/2026)", () => {
    // BBVA escribe «Gorlero 993» (Punta del Este) y enlaza el aeropuerto, a 18 km.
    const gorlero = site("Gorlero 993", { department: "Maldonado", mapsLink: "https://goo.gl/maps/dollar" });
    const links = new Map([["https://goo.gl/maps/dollar", { lat: -34.860903, lng: -55.098182 }]]);
    const geocodes = new Map([[geocodeKey("Gorlero 993", "Maldonado"), { lat: -34.9594, lng: -54.9406 }]]);
    const bankosGorlero = { lat: -34.95909, lng: -54.94033, address: null };
    expect(judgeSite(gorlero, bankosGorlero, evidenceOf([], { links, geocodes })).kind).toBe("match");
  });

  it("sin forma de ubicar la dirección oficial, el local se queda", () => {
    const verdict = judgeSite(site("Cnel. Mora y 21 de setiembre"), { lat: -34.905, lng: -56.145, address: "Gabriel Pereira 3200, Departamento de Montevideo" }, evidenceOf([]));
    expect(verdict.kind).toBe("unknown");
  });

  it("una calle que se llama como un departamento no es un departamento", () => {
    const verdict = judgeSite(site("Florida 1400"), { lat: -34.904, lng: -56.193, address: "Florida 1460, 11100 Montevideo, Departamento de Montevideo" }, evidenceOf([]));
    expect(verdict.kind).not.toBe("elsewhere");
  });

  it("con la dirección oficial geocodificada, decide por distancia", () => {
    const place = "Juan Carlos Gómez 1386";
    const evidence = evidenceOf([], { geocodes: new Map([[geocodeKey(place, "Montevideo"), { lat: -34.9067, lng: -56.2045 }]]) });
    const near = { lat: -34.9069, lng: -56.2043, address: "Juan Carlos Gómez 1390, 11000 Montevideo, Departamento de Montevideo" };
    const avItalia = { lat: -34.8885, lng: -56.1194, address: "Av. Italia 4273, 11400 Montevideo, Departamento de Montevideo" };
    expect(judgeSite(site(place), near, evidence).kind).toBe("match");
    expect(judgeSite(site(place), avItalia, evidence).kind).toBe("elsewhere");
  });

  it("un emisor que sólo nombra departamentos descarta lo de afuera y no confirma lo de adentro", () => {
    const scotia = [listing("scotiabank", "https://x", [], { departments: ["Maldonado", "Rocha"] })];
    expect(judgeIssuer(scotia, { lat: -34.91, lng: -56.16, address: null }, evidenceOf([])).kind).toBe("elsewhere");
    expect(judgeIssuer(scotia, { lat: -34.96, lng: -54.95, address: null }, evidenceOf([])).kind).toBe("unknown");
    // Las cajas son generosas en los bordes: Las Piedras cae dentro de la de Montevideo.
    expect(insideDepartment(-34.73, -56.22, "Montevideo")).toBe(true);
  });
});

describe("applyOfficialVerification: la página del emisor es la última palabra", () => {
  const almaListing = () => parseClubElPaisListing(almaHtml, ALMA_URL);

  it("saca del mapa el homónimo de Santa Rosa y deja el local del shopping (el caso del 21/12/2026)", () => {
    const alma = brand("Alma Boutique", [almaSantaRosa, almaShopping], [offer("elpais", ALMA_URL)], "almaboutique");
    const { brands, stats } = applyOfficialVerification([alma], noBankos, evidenceOf([[ALMA_URL, almaListing()]]));
    expect(brands[0]!.points).toEqual([almaShopping]);
    expect(brands[0]!.droppedPoints![0]).toMatchObject({ address: almaSantaRosa.address });
    expect(brands[0]!.officialListings).toHaveLength(1);
    expect(brands[0]!.officialExclusions).toBeUndefined();
    expect(stats).toMatchObject({ brandsChecked: 1, pointsMatched: 1, pointsDropped: 1 });
    expect(alma.points).toHaveLength(2);
  });

  it("con otro emisor que no se pudo contrastar, el local queda, pero sin el beneficio del que lo contradice", () => {
    const alma = brand(
      "Alma Boutique",
      [almaSantaRosa, almaShopping],
      [offer("elpais", ALMA_URL), offer("itau", "https://www.itau.com.uy/x")],
    );
    const { brands, stats } = applyOfficialVerification([alma], noBankos, evidenceOf([[ALMA_URL, almaListing()]]));
    expect(brands[0]!.points).toHaveLength(2);
    expect(brands[0]!.officialExclusions).toEqual([{ bankId: "clubelpais", points: [[almaSantaRosa.longitude, almaSantaRosa.latitude]] }]);
    expect(stats.pointsScoped).toBe(1);
  });

  it("que Bankos también tenga el local no lo salva: el emisor lo contradice", () => {
    const alma = brand("Alma Boutique", [almaSantaRosa], [offer("elpais", ALMA_URL)], "almaboutique");
    const bankos = {
      brandLocations: { almaboutique: ["almaboutique-002"] },
      locations: { "almaboutique-002": { location: { coordinates: [-56.0371, -34.498] as [number, number] } } },
      bankBrands: { clubelpais: { almaboutique: {} } },
    };
    const { brands, stats } = applyOfficialVerification([alma], bankos, evidenceOf([[ALMA_URL, almaListing()]]));
    expect(brands[0]!.points).toEqual([]);
    expect(brands[0]!.officialExclusions).toEqual([{ bankId: "clubelpais", points: [[-56.0371, -34.498]] }]);
    expect(stats.bankosHidden).toBe(1);
  });

  it("un local de Bankos que un emisor contradice y otro de Bankos descuenta: sólo pierde ese emisor", () => {
    const moby = brand("Moby Dick", [], [offer("scotia", null)], "mobydick");
    const bankos = {
      brandLocations: { mobydick: ["moby-mvd", "moby-pde"] },
      locations: {
        "moby-mvd": { location: { coordinates: [-56.16, -34.91] as [number, number] } },
        "moby-pde": { location: { coordinates: [-54.95, -34.96] as [number, number] } },
      },
      bankBrands: { oca: { mobydick: {} }, scotiabank: { mobydick: {} } },
    };
    const scotia = listing("scotiabank", "https://www.scotiabank.com.uy/beneficios", [], { departments: ["Maldonado"] });
    const { brands, stats } = applyOfficialVerification([moby], bankos, evidenceOf([[scotiabankListingKey("Moby Dick"), scotia]]));
    expect(brands[0]!.officialExclusions).toEqual([{ bankId: "scotiabank", points: [[-56.16, -34.91]] }]);
    expect(stats.bankosHidden).toBe(0);
    expect(stats.pointsScoped).toBe(1);
  });

  it("un local que publica el emisor con su punto y nadie tiene se agrega; el que ya está no se duplica", () => {
    const topTen = brand("Top Ten", [point("Scosería 2612, 11300 Montevideo", -34.9154, -56.156)], [offer("santander", SANTANDER_URL)]);
    const parsed = parseSantanderListing(fixture("santander-top-ten.html"), SANTANDER_URL);
    const { brands, stats } = applyOfficialVerification([topTen], noBankos, evidenceOf([[SANTANDER_URL, parsed]]));
    expect(brands[0]!.points).toHaveLength(2);
    expect(brands[0]!.points[1]).toMatchObject({
      address: "Sarandí 275",
      latitude: -34.90882,
      longitude: -56.2093561,
      official: { bankId: "santander", url: SANTANDER_URL },
    });
    expect(stats.sitesAdded).toBe(1);
  });

  it("un enlace de Maps que su dirección no corrobora no agrega ningún local", () => {
    const dollarUrl = "https://www.bbva.com.uy/personas/productos/tarjetas/descuentos/autos/dollar-car-rental.html";
    const dollar = brand("Dollar Car Rental", [point("Durazno 1390, 11200 Montevideo", -34.91028, -56.18522)], [offer("bbva", dollarUrl)]);
    const gorlero = site("Gorlero 993", { department: "Maldonado", mapsLink: "https://goo.gl/maps/dollar" });
    const links = new Map([["https://goo.gl/maps/dollar", { lat: -34.860903, lng: -55.098182 }]]);
    const listings: Array<[string, OfficialListing]> = [[dollarUrl, listing("bbva", dollarUrl, [site("Durazno 1390", { department: "Montevideo" }), gorlero])]];
    const uncorroborated = applyOfficialVerification([dollar], noBankos, evidenceOf(listings, { links }));
    expect(uncorroborated.stats.sitesAdded).toBe(0);
    const geocodes = new Map([[geocodeKey("Gorlero 993", "Maldonado"), { lat: -34.861, lng: -55.098 }]]);
    const corroborated = applyOfficialVerification([dollar], noBankos, evidenceOf(listings, { links, geocodes }));
    expect(corroborated.stats.sitesAdded).toBe(1);
    // Y para corroborarlo se pide la geocodificación de esa dirección.
    expect(placesToGeocode([dollar], { listings: new Map(listings), links })).toContainEqual({ place: "Gorlero 993", department: "Maldonado" });
  });

  it("una ficha que no se pudo leer, o que vale en toda la cadena, no cambia nada", () => {
    const alma = brand("Alma Boutique", [almaSantaRosa, almaShopping], [offer("elpais", ALMA_URL)]);
    const unread = applyOfficialVerification([alma], noBankos, evidenceOf([[ALMA_URL, null]]));
    expect(unread.brands[0]!.points).toHaveLength(2);
    expect(unread.stats.listingsUnreadable).toBe(1);

    const chain = applyOfficialVerification(
      [alma],
      noBankos,
      evidenceOf([[ALMA_URL, listing("clubelpais", ALMA_URL, [], { chainWide: true })]]),
    );
    expect(chain.brands[0]!.points).toHaveLength(2);
    expect(chain.brands[0]!.officialExclusions).toBeUndefined();
  });
});

describe("la evidencia que junta el job", () => {
  it("lee cada página una vez por emisor, Scotiabank una sola vez, y respeta robots.txt", async () => {
    const garnieUrl = "https://www.clubelpais.com.uy/comercio/garnie/";
    const garnie = brand(
      "Garnié",
      [
        point("Juan Carlos Gómez 1386, 11000 Montevideo, Departamento de Montevideo", -34.9067, -56.2045),
        point("Arenal Grande 2123, 11800 Montevideo, Departamento de Montevideo", -34.8885, -56.1795),
      ],
      [offer("elpais", garnieUrl), offer("elpais", garnieUrl), offer("bbva", BEEF_URL)],
    );
    const moby = brand("Moby Dick", [point(null, -34.91, -56.16)], [offer("scotia", null)]);
    const other = brand("Otro", [almaShopping], [offer("itau", "https://www.itau.com.uy/beneficios/otro")]);
    const urls = officialUrls([garnie, moby, other]);
    expect([...urls].map(([reader, list]) => [reader.bankId, list])).toEqual([
      ["clubelpais", [garnieUrl]],
      ["bbva", [BEEF_URL]],
    ]);

    const asked: string[] = [];
    const geocoded: string[] = [];
    let scotiaCalls = 0;
    const { evidence, report, cache } = await collectOfficialEvidence([garnie, moby, other], {
      pauseMs: 0,
      fetchRobots: async (origin) => (origin.includes("bbva") ? "User-agent: *\nDisallow: /personas/" : ""),
      fetchHtml: async (url, headers) => {
        asked.push(url);
        expect(headers["User-Agent"]).toBeTruthy();
        return '<span class="lugar-comercio">Juan Carlos Gómez 1386</span><span class="telefono-comercio">2915 0000</span>';
      },
      fetchScotiabank: async () => {
        scotiaCalls++;
        return [{ titulo: "Moby Dick", desde: "", hasta: "2099-01-01", dias: "", departamento: "maldonado", localidad: "", legal: "" }];
      },
      geocode: async (query) => {
        geocoded.push(query);
        return null;
      },
      now: new Date("2026-12-21T12:00:00Z"),
    });
    expect(asked).toEqual([garnieUrl]);
    expect(report.pages.bbva).toMatchObject({ requested: 1, read: 0, blocked: "robots.txt no lo permite" });
    expect(scotiaCalls).toBe(1);
    expect(evidence.listings.get(scotiabankListingKey("Moby Dick"))).toMatchObject({ departments: ["Maldonado"] });
    // Garnié: el local de Arenal Grande no coincide por escrito → se geocodifica la dirección oficial.
    expect(geocoded).toEqual(["Juan Carlos Gómez 1386, Montevideo, Uruguay"]);
    expect(placesToGeocode([garnie], evidence)).toHaveLength(1);
    expect(Object.keys(cache.geocodes)).toHaveLength(1);
  });

  it("un enlace o una geocodificación guardados y frescos no se vuelven a pedir", async () => {
    const beef = brand("Beef House", [point("Chucarro 1210, Montevideo", -34.9117, -56.1497)], [offer("bbva", BEEF_URL)]);
    const resolved: string[] = [];
    const now = new Date("2026-12-21T12:00:00Z");
    const { evidence, report } = await collectOfficialEvidence([beef], {
      pauseMs: 0,
      fetchRobots: async () => "",
      fetchHtml: async () => fixture("bbva-beef-house.html"),
      resolveLink: async (url) => {
        resolved.push(url);
        return { lat: -34.75, lng: -55.99 };
      },
      geocode: async () => null,
      cache: { links: { "https://goo.gl/maps/eGE5XQUCkxHy37js6": { p: [-34.9117, -56.1497], at: "2026-12-01T00:00:00Z" } } },
      now,
    });
    expect(resolved).toEqual(["https://goo.gl/maps/EbLGaQ1pkcTdTo5Q7"]);
    expect(report.links).toMatchObject({ cached: 1, resolved: 1 });
    expect(evidence.links!.get("https://goo.gl/maps/eGE5XQUCkxHy37js6")).toEqual({ lat: -34.9117, lng: -56.1497 });
  });

  it("con Google caído no anota «no se encontró»: la dirección se vuelve a pedir en la corrida que viene", async () => {
    const garnie = brand(
      "Garnié",
      [point("Arenal Grande 2123, 11800 Montevideo, Departamento de Montevideo", -34.8885, -56.1795)],
      [offer("elpais", "https://www.clubelpais.com.uy/comercio/garnie/")],
    );
    const collect = async (geocode: () => Promise<unknown>, cache?: OfficialCache) =>
      collectOfficialEvidence([garnie], {
        cache,
        pauseMs: 0,
        fetchRobots: async () => "",
        fetchHtml: async () => '<span class="lugar-comercio">Juan Carlos Gómez 1386</span><span class="telefono-comercio">2915 0000</span>',
        geocode,
        now: new Date("2026-12-21T12:00:00Z"),
      });
    const known = await collect(async () => null);
    expect(known.report.geocodes.asked).toBeGreaterThan(0);
    expect(Object.keys(known.cache.geocodes)).toHaveLength(known.report.geocodes.asked);
    const down = await collect(async () => {
      throw new Error("geocoder: HTTP 503");
    });
    expect(down.report.geocodes.asked).toBeGreaterThan(0);
    expect(down.cache.geocodes).toEqual({});
    // Un punto vencido sigue sirviendo hasta que Google conteste.
    const [key] = Object.keys(known.cache.geocodes);
    const old = { p: [-34.9067, -56.2045] as [number, number], at: "2026-06-01T00:00:00Z" };
    const kept = await collect(async () => {
      throw new Error("geocoder: HTTP 503");
    }, { links: {}, geocodes: { [key!]: old } });
    expect(kept.cache.geocodes).toEqual({ [key!]: old });
    expect(kept.evidence.geocodes!.get(key!)).toEqual({ lat: -34.9067, lng: -56.2045 });
  });

  it("un enlace de Maps que no contestó tampoco se anota como perdido", async () => {
    const beef = brand("Beef House", [point("Chucarro 1210, Montevideo", -34.9117, -56.1497)], [offer("bbva", BEEF_URL)]);
    const collect = (resolveLink: () => Promise<null>) =>
      collectOfficialEvidence([beef], {
        pauseMs: 0,
        fetchRobots: async () => "",
        fetchHtml: async () => fixture("bbva-beef-house.html"),
        resolveLink,
        geocode: async () => null,
        now: new Date("2026-12-21T12:00:00Z"),
      });
    expect(Object.keys((await collect(async () => null)).cache.links)).toHaveLength(2);
    const down = await collect(async () => {
      throw new Error("timeout");
    });
    expect(down.cache.links).toEqual({});
    expect(down.report.links.failed).toBe(2);
  });

  it("el punto de un enlace largo de Maps sale del lugar, no del encuadre", () => {
    expect(
      pointOfMapsUrl("https://www.google.com/maps/place/X/@-34.90,-56.10,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d-34.9117!4d-56.1497"),
    ).toEqual({ lat: -34.9117, lng: -56.1497 });
    expect(pointOfMapsUrl("https://www.google.com/maps/@40.4,-3.7,15z")).toBeNull();
  });
});
