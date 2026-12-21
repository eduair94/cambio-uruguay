import { describe, expect, it } from "vitest";
import { parseKinguiCatalog } from "../../classes/kingui/parse";

const nativeBrand = {
  id: "acesur",
  nombre: "Acesur",
  descripcion: "Tienda de repuestos para automóviles",
  web: "https://www.acesur.com.uy",
  instagram: "acesur.uy",
  rubro: "Auto y transporte",
  subrubro: "Repuestos y servicios",
  subrubros: ["Repuestos y servicios"],
  tipo: null,
  logo: "logos/acesur.jpg",
  marca: null,
  precio: 2,
  rango: null,
  sucursales: [
    {
      lat: -34.9001913,
      lng: -56.1892986,
      rating: 4.7,
      opiniones: 10,
      direccion: "Galicia 1268, Montevideo",
      maps: "https://maps.google.com/?cid=1234567890",
      horario: "Lun a Vie 9 a 18",
    },
    {
      lat: -34.8903101,
      lng: -56.1823075,
      rating: null,
      opiniones: null,
      direccion: "Emilia Pardo Bazán 2270",
      // Los períodos de Google Places, como los publica la fuente (0 = domingo).
      horario: [
        [1, 540, 1, 1080],
        [2, 540, 2, 1080],
        [3, 540, 3, 1080],
        [4, 540, 4, 1080],
        [5, 540, 5, 1080],
      ],
      maps: "https://maps.example/no-es-google",
    },
  ],
  ofertas: [
    {
      id: "bbva:acesur1",
      banco: "bbva",
      pct: 10,
      etiqueta: null,
      dias: ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      hasta: "2027-02-28",
      desde: "2026-10-23",
      titular: "10% Off con Tarjetas BBVA",
      link: "https://bbva.com.uy/acesur1.html",
      sucursal: "Montevideo",
      condiciones: ["Solo en el local"],
      niveles: [{ productos: ["bbva-mc-platinum"], pct: 10 }],
      historia: [{ fecha: "2026-11-01", pct: 15 }],
    },
  ],
};

function input() {
  return {
    native: {
      version: 1,
      generado: "2026-12-18",
      productos: [
        {
          id: "bbva-mc-platinum",
          banco: "bbva",
          nombre: "Mastercard Platinum",
          red: "mastercard",
          nivel: "platinum",
          tipo: "credito",
        },
      ],
      comercios: [nativeBrand],
      extranjeras: [
        {
          id: "santander-regional-visa",
          banco: "santander",
          nombre: "Visa crédito",
          tipo: "credito",
          paises: ["AR"],
        },
      ],
      terminados: [
        { comercio: "Adoquín", banco: "scotia", pct: 25, fecha: "2026-12-18" },
      ],
    },
    compact: { ids: [], c: [] },
    workerHtml: "",
    bases: {},
  };
}

describe("native Kingui catalog", () => {
  it("preserves products, all branches and complete offer conditions and history", () => {
    const catalog = parseKinguiCatalog(input());
    expect(catalog.generatedAt).toBe("2026-12-18");
    expect(catalog.products[0]).toMatchObject({
      id: "bbva-mc-platinum",
      bankId: "bbva",
      level: "platinum",
      kind: "credito",
    });
    expect(catalog.foreignProducts).toHaveLength(1);
    expect(catalog.endedOffers).toHaveLength(1);

    const brand = catalog.brands[0];
    expect(brand).toMatchObject({
      nativeId: "acesur",
      description: "Tienda de repuestos para automóviles",
      website: "https://www.acesur.com.uy",
      instagram: "acesur.uy",
      rating: 4.7,
      reviewCount: 10,
      priceLevel: 2,
      firstSeenAt: "2026-10-23",
    });
    expect(brand?.points).toHaveLength(2);
    expect(brand?.points[0]).toMatchObject({
      rating: 4.7,
      reviewCount: 10,
      hours: "Lun a Vie 9 a 18",
      mapsUrl: "https://maps.google.com/?cid=1234567890",
    });
    // El horario en períodos ya no se pierde, y un enlace que no es de Google no se publica.
    expect(brand?.points[1]).toMatchObject({
      hours: "Lun a Vie 09:00 a 18:00 · Sáb a Dom Cerrado",
      mapsUrl: null,
    });
    expect(brand?.location?.coordinates).toEqual([-56.1892986, -34.9001913]);
    expect(brand?.offers[0]).toMatchObject({
      sourceId: "bbva:acesur1",
      bankId: "bbva",
      percentage: 10,
      days: ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      startsAt: "2026-10-23",
      branchScope: "Montevideo",
      endsAt: "2027-02-28",
      termsUrl: "https://bbva.com.uy/acesur1.html",
      conditions: ["Solo en el local"],
      levels: [{ products: ["bbva-mc-platinum"], pct: 10 }],
      history: [{ fecha: "2026-11-01", pct: 15 }],
    });
  });

  it("adds the compact card tier to the matching native offer instead of duplicating it", () => {
    const value = input();
    value.compact = {
      ids: ["bbva"],
      c: [["Acesur", "Auto", null, [[0, 10, "club"]], null, null]],
    } as any;
    const catalog = parseKinguiCatalog(value);
    expect(catalog.brands[0]?.offers).toHaveLength(1);
    expect(catalog.brands[0]?.offers[0]).toMatchObject({
      sourceId: "bbva:acesur1",
      cardLabel: "club",
      percentage: 10,
    });
  });

  it("combines chain records without losing branches, same-percentage offer IDs or raw payloads", () => {
    const value = input();
    const duplicate = JSON.parse(JSON.stringify(nativeBrand));
    duplicate.id = "acesur itau";
    duplicate.sucursales = [
      { lat: -34.85, lng: -56.2, direccion: "Otra sucursal" },
    ];
    duplicate.ofertas[0].id = "bbva:acesur2";
    value.native.comercios.push(duplicate);
    const catalog = parseKinguiCatalog(value);
    expect(catalog.brands).toHaveLength(1);
    expect(catalog.brands[0]?.points).toHaveLength(3);
    expect(
      catalog.brands[0]?.offers.map((offer) => offer.sourceId).sort(),
    ).toEqual(["bbva:acesur1", "bbva:acesur2"]);
    expect(catalog.brands[0]?.raw).toEqual([nativeBrand, duplicate]);
  });
});
