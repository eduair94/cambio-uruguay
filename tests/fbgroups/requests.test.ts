import { describe, expect, it } from "vitest";
import { requestLink } from "../../classes/fbgroups/links";
import { describeRequest, parseRequest } from "../../classes/fbgroups/requests";

describe("parseRequest: rentals", () => {
  it("reads the measured requests of 2026-12-12", () => {
    expect(parseRequest("Busco alquiler en Montevideo de dos habitaciones o con una habitación y algún espacio donde improvisar otra habitación somos una familia de 4")).toMatchObject({
      vertical: "alquiler", department: "Montevideo", bedrooms: 2,
    });
    expect(parseRequest("Busco alquiler con dos habitaciones por LUC que sea en el cerro, la boyada y alrededores")).toMatchObject({
      vertical: "alquiler", department: "Montevideo", bedrooms: 2,
    });
  });

  it("a short stay is not a rental", () => {
    expect(parseRequest("Busco alojamiento para mañana por la noche, cerca de Antel arena o tres cruces")).toBeNull();
    expect(parseRequest("Busco casa para alquilar por temporada en La Paloma")).toBeNull();
  });

  it("reads barrio, bedrooms, type and a ceiling in pesos", () => {
    const request = parseRequest("Hola! Busco apartamento 2 dormitorios en Pocitos hasta $ 25.000");
    expect(request).toMatchObject({ vertical: "alquiler", department: "Montevideo", neighborhoods: ["Pocitos"], bedrooms: 2, propertyType: "apartamento", maxPrice: 25_000, currency: "UYU" });
    expect(describeRequest(request!)).toBe("apartamentos de 2 dormitorios en Pocitos hasta $ 25.000");
    expect(parseRequest("busco monoambiente en Cordón máximo 18 mil")).toMatchObject({ bedrooms: 0, maxPrice: 18_000, currency: "UYU" });
  });

  it("drops a dollar ceiling: the directory filters rents in pesos", () => {
    expect(parseRequest("Busco apto en Punta Carretas hasta U$S 800")).toMatchObject({ maxPrice: null, currency: null });
  });

  it("a request that names no place is not one a link can answer", () => {
    expect(parseRequest("Busco alquiler de 2 dormitorios, urgente")).toBeNull();
  });

  it("a request that is both or neither is not guessed", () => {
    expect(parseRequest("Busco trabajo de lo que sea")).toBeNull();
    expect(parseRequest("Busco auto o casa en Montevideo")).toBeNull();
  });
});

describe("parseRequest: cars", () => {
  it("reads brand, model, year and a ceiling in dollars", () => {
    const request = parseRequest("Busco Volkswagen Gol del 2015 en adelante, hasta U$S 9.000");
    expect(request).toMatchObject({ vertical: "auto", brand: "Volkswagen", model: "Gol", minYear: 2015, maxPrice: 9_000, currency: "USD" });
    expect(describeRequest(request!)).toBe("Volkswagen Gol desde 2015 hasta US$ 9.000");
  });

  it("knows the models people name without the brand", () => {
    expect(parseRequest("Busco un onix o similar, presupuesto 12 mil dólares")).toMatchObject({ brand: "Chevrolet", model: "Onix", maxPrice: 12_000, currency: "USD" });
  });

  it("a bare car with nothing to filter by is not answered", () => {
    expect(parseRequest("Busco auto")).toBeNull();
    expect(parseRequest("Busco auto barato hasta 8000 dolares")).toMatchObject({ brand: null, maxPrice: 8_000 });
  });

  it("services around cars are not car requests", () => {
    expect(parseRequest("Busco chofer con auto para uber")).toBeNull();
    expect(parseRequest("Busco repuestos de Gol 2010")).toBeNull();
  });
});

describe("requestLink", () => {
  it("uses the rentals page's own parameters, with the barrio by name", () => {
    const link = new URL(requestLink(parseRequest("Busco apartamento 2 dormitorios en Pocitos hasta $ 25.000")!));
    expect(link.origin + link.pathname).toBe("https://cambio-uruguay.com/alquileres-uruguay");
    expect(Object.fromEntries(link.searchParams)).toMatchObject({ department: "Montevideo", neighborhood: "Pocitos", type: "apartamento", bedrooms: "2", priceMax: "25000", utm_source: "facebook" });
  });

  it("several barrios go as one list", () => {
    const link = new URL(requestLink({ vertical: "alquiler", department: "Montevideo", neighborhoods: ["Cerro", "La Teja"], bedrooms: null, maxPrice: null, currency: null, propertyType: null }));
    expect(link.searchParams.get("neighborhoods")).toBe("Cerro,La Teja");
    expect(link.searchParams.has("neighborhood")).toBe(false);
  });

  it("a car model carries its brand, the price is dollars", () => {
    const link = new URL(requestLink(parseRequest("Busco Volkswagen Gol del 2015 en adelante, hasta U$S 9.000")!));
    expect(link.pathname).toBe("/autos-usados-uruguay");
    expect(Object.fromEntries(link.searchParams)).toMatchObject({ brand: "volkswagen", model: "volkswagen-gol", yearMin: "2015", priceMax: "9000" });
  });
});
