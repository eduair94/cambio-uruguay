import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import {
  isClubElPaisListingUrl,
  parseClubElPaisListing,
} from "../../classes/kingui/official/clubelpais";
import { collectOfficialEvidence, officialUrls } from "../../classes/kingui/official/collect";
import {
  addressMatches,
  applyOfficialVerification,
  geocodeKey,
  judgePoint,
  placesToGeocode,
  type OfficialEvidence,
} from "../../classes/kingui/official/verify";
import type { KinguiBrand, KinguiOffer, KinguiPoint } from "../../classes/kingui/types";

const ALMA_URL = "https://www.clubelpais.com.uy/comercio/alma-boutique/";
const almaHtml = readFileSync(resolve(__dirname, "fixtures/clubelpais-alma-boutique.html"), "utf8");

function point(address: string, latitude: number, longitude: number): KinguiPoint {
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

// Los dos locales que Tengui publicaba para «Alma Boutique» el 21/12/2026: el bueno (Punta Carretas
// Shopping, José Ellauri 350) y un homónimo de Santa Rosa que Google le encontró al buscar el nombre.
const almaShopping = point(
  "José Ellauri 350, Solano García Esq, 11300 Montevideo, Departamento de Montevideo",
  -34.9239773,
  -56.1587194,
);
const almaSantaRosa = point("GX27+R6R, 91400 Santa Rosa, Departamento de Canelones", -34.4978965, -56.0369753);

const noBankos = { locations: {} };

describe("la ficha oficial de Club El País", () => {
  it("lee la dirección concreta y el teléfono", () => {
    expect(parseClubElPaisListing(almaHtml, ALMA_URL)).toEqual({
      bankId: "clubelpais",
      url: ALMA_URL,
      places: ["Punta Carretas Shopping Nivel II, Montevideo"],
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

describe("contrastar un local con la dirección oficial", () => {
  it("una dirección coincide por puerta y calle, aunque se escriba distinto", () => {
    expect(addressMatches("Pesaro 2917 Esq. Madreselva", "Pésaro 2917, Madreselva Esquina, 12000 Montevideo")).toBe(true);
    expect(addressMatches("Benito Blanco 705", "Juan Benito Blanco 705, 11300 Montevideo")).toBe(true);
    // Una esquina sin número: dos calles en común.
    expect(addressMatches("Av. Viña del Mar y Valparaíso", "Valparaiso Viña del Mar y, 20100 Punta del Este")).toBe(true);
    // Misma calle, otra puerta: otro local.
    expect(addressMatches("Solano García 2454", "Solano García 2403, 11300 Montevideo")).toBe(false);
    // El código postal no es una puerta.
    expect(addressMatches("Juan Carlos Gómez 1386", "Arenal Grande 2123, 11800 Montevideo")).toBe(false);
  });

  it("el shopping que nombra la ficha confirma al local que cae adentro y descarta al de otro departamento", () => {
    const places = ["Punta Carretas Shopping Nivel II, Montevideo"];
    expect(judgePoint(almaShopping, places, new Map()).kind).toBe("match");
    const far = judgePoint(almaSantaRosa, places, new Map());
    expect(far.kind).toBe("elsewhere");
    expect(far.why).toContain("49 km");
  });

  it("sin forma de ubicar la dirección oficial, el local se queda", () => {
    const verdict = judgePoint(point("Gabriel Pereira 3200, Departamento de Montevideo", -34.905, -56.145), ["Cnel. Mora y 21 de setiembre"], new Map());
    expect(verdict.kind).toBe("unknown");
  });

  it("una calle que se llama como un departamento no es un departamento", () => {
    // «Florida 1460» es una dirección de Montevideo: no puede descartar un local montevideano.
    const verdict = judgePoint(point("Florida 1460, 11100 Montevideo, Departamento de Montevideo", -34.904, -56.193), ["Florida 1400"], new Map());
    expect(verdict.kind).not.toBe("elsewhere");
  });

  it("con la dirección oficial geocodificada, decide por distancia", () => {
    const place = "Juan Carlos Gómez 1386";
    const geocodes = new Map([[geocodeKey(place, "Montevideo"), { lat: -34.9067, lng: -56.2045 }]]);
    const near = point("Juan Carlos Gómez 1390, 11000 Montevideo, Departamento de Montevideo", -34.9069, -56.2043);
    const avItalia = point("Av. Italia 4273, 11400 Montevideo, Departamento de Montevideo", -34.8885, -56.1194);
    expect(judgePoint(near, [place], geocodes).kind).toBe("match");
    expect(judgePoint(avItalia, [place], geocodes).kind).toBe("elsewhere");
  });
});

describe("applyOfficialVerification", () => {
  const evidence = (): OfficialEvidence => ({
    listings: new Map([[ALMA_URL, parseClubElPaisListing(almaHtml, ALMA_URL)]]),
    geocodes: new Map(),
  });

  it("saca del mapa el homónimo de Santa Rosa y deja el local del shopping (el caso del 21/12/2026)", () => {
    const alma = brand("Alma Boutique", [almaSantaRosa, almaShopping], [offer("elpais", ALMA_URL)], "almaboutique");
    const { brands, stats } = applyOfficialVerification([alma], noBankos, evidence());
    expect(brands[0]!.points).toEqual([almaShopping]);
    expect(brands[0]!.droppedPoints).toHaveLength(1);
    expect(brands[0]!.droppedPoints![0]).toMatchObject({ address: almaSantaRosa.address });
    expect(brands[0]!.officialListings).toHaveLength(1);
    expect(stats).toMatchObject({ listingsRead: 1, brandsChecked: 1, pointsMatched: 1, pointsDropped: 1 });
    // No muta la entrada.
    expect(alma.points).toHaveLength(2);
  });

  it("no descarta si la marca tiene otro emisor: el local puede ser real para ése", () => {
    const alma = brand(
      "Alma Boutique",
      [almaSantaRosa, almaShopping],
      [offer("elpais", ALMA_URL), offer("santander", "https://www.santander.com.uy/beneficios/alma")],
    );
    const { brands, stats } = applyOfficialVerification([alma], noBankos, evidence());
    expect(brands[0]!.points).toHaveLength(2);
    expect(stats.wouldDropShared).toBe(1);
    expect(stats.sharedSamples[0]).toContain("Santa Rosa");
  });

  it("un local que Bankos también tiene (≤ 300 m) se queda aunque la ficha no lo nombre", () => {
    const alma = brand("Alma Boutique", [almaSantaRosa], [offer("elpais", ALMA_URL)], "almaboutique");
    const bankos = {
      brandLocations: { almaboutique: ["almaboutique-002"] },
      locations: { "almaboutique-002": { location: { coordinates: [-56.0371, -34.498] as [number, number] } } },
    };
    const { brands } = applyOfficialVerification([alma], bankos, evidence());
    expect(brands[0]!.points).toEqual([almaSantaRosa]);
  });

  it("una ficha que no se pudo leer, o que vale en toda la cadena, no saca ningún local", () => {
    const alma = brand("Alma Boutique", [almaSantaRosa, almaShopping], [offer("elpais", ALMA_URL)]);
    const unread = applyOfficialVerification([alma], noBankos, { listings: new Map([[ALMA_URL, null]]), geocodes: new Map() });
    expect(unread.brands[0]!.points).toHaveLength(2);
    expect(unread.stats.listingsUnreadable).toBe(1);

    const chain = applyOfficialVerification([alma], noBankos, {
      listings: new Map([[ALMA_URL, { bankId: "clubelpais", url: ALMA_URL, places: [], chainWide: true, phone: null }]]),
      geocodes: new Map(),
    });
    expect(chain.brands[0]!.points).toHaveLength(2);
    expect(chain.brands[0]!.officialListings![0]!.chainWide).toBe(true);
  });
});

describe("la evidencia que junta el job", () => {
  it("pide cada ficha de Club El País una vez y geocodifica sólo lo que la dirección escrita no resuelve", async () => {
    const garnieUrl = "https://www.clubelpais.com.uy/comercio/garnie/";
    const garnie = brand(
      "Garnié",
      [
        point("Juan Carlos Gómez 1386, 11000 Montevideo, Departamento de Montevideo", -34.9067, -56.2045),
        point("Arenal Grande 2123, 11800 Montevideo, Departamento de Montevideo", -34.8885, -56.1795),
      ],
      [offer("elpais", garnieUrl), offer("elpais", garnieUrl)],
    );
    const alma = brand("Alma Boutique", [almaSantaRosa, almaShopping], [offer("elpais", ALMA_URL)]);
    const other = brand("Otro", [almaShopping], [offer("santander", "https://www.santander.com.uy/beneficios/otro")]);
    expect(officialUrls([garnie, alma, other])).toEqual([garnieUrl, ALMA_URL]);

    const asked: string[] = [];
    const geocoded: string[] = [];
    const evidence = await collectOfficialEvidence([garnie, alma, other], {
      pauseMs: 0,
      fetchHtml: async (url) => {
        asked.push(url);
        return url === ALMA_URL
          ? almaHtml
          : '<span class="lugar-comercio">Juan Carlos Gómez 1386</span><span class="telefono-comercio">2915 0000</span>';
      },
      geocode: async (query) => {
        geocoded.push(query);
        return null;
      },
    });
    expect(asked).toEqual([garnieUrl, ALMA_URL]);
    // Garnié: el local de Arenal Grande no coincide por escrito → se geocodifica su dirección oficial.
    // Alma: el shopping es un lugar conocido → no se geocodifica.
    expect(geocoded).toEqual(["Juan Carlos Gómez 1386, Montevideo, Uruguay"]);
    expect(placesToGeocode([garnie, alma], evidence)).toHaveLength(1);
  });
});
