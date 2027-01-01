import { describe, expect, it } from "vitest";
import type { AppUyInput } from "../../classes/apps-uy/types";
import { validateAppUy } from "../../classes/apps-uy/validate";

function valid(): AppUyInput {
  return {
    slug: "firmauy",
    status: "published",
    name: "FirmaUY",
    url: "https://pypi.org/project/firmauy/",
    urlLabel: "Ficha en PyPI",
    platforms: ["biblioteca"],
    category: "codigo-abierto",
    summary:
      "Firma y verifica documentos PDF, XML y cualquier archivo con la cédula uruguaya desde la terminal o desde Python.",
    tagline: "para firmar con la cédula desde la terminal",
    howItWorks: [
      { title: "Instalala", text: "Se instala desde PyPI con pip." },
      { title: "Conectá el lector", text: "Usa el lector de la cédula por PKCS#11." },
      { title: "Firmá", text: "Firma el archivo desde la terminal y deja la firma al lado." },
    ],
    features: ["Firma PDF, XML y cualquier archivo.", "Verifica la cadena localmente.", "Servidor MCP de sólo lectura."],
    audience: "Para quien firma documentos con la cédula y prefiere la terminal.",
    price: "Código abierto, con licencia Apache 2.0.",
    priceKind: "codigo-abierto",
    uruguayBy: "para-uruguay",
    origin:
      "Su ficha en PyPI explica cómo firmar con la cédula de Uruguay, pero no dice quién la hace; su autor aceptó sumarla cuando le escribimos.",
    faq: [],
    sources: [{ label: "Ficha en PyPI", url: "https://pypi.org/project/firmauy/", readAt: "2026-12-01" }],
    verifiedAt: "2026-12-01",
  };
}

const errs = (patch: Partial<AppUyInput>): string[] => validateAppUy({ ...valid(), ...patch });

describe("validateAppUy", () => {
  it("una ficha completa y honesta no tiene errores", () => {
    expect(validateAppUy(valid())).toEqual([]);
  });

  it("slug en kebab-case", () => {
    expect(errs({ slug: "Firma_UY" }).join()).toMatch(/slug/);
  });

  it("sólo el GitHub de organizaciones permitidas", () => {
    expect(errs({ url: "https://github.com/alguien/firmauy" }).join()).toMatch(/github/i);
    expect(errs({ url: "https://github.com/python-social-auth/social-core" })).toEqual([]);
  });

  it("sin parámetros de seguimiento ni http plano", () => {
    expect(errs({ url: "https://pypi.org/project/firmauy/?utm_source=x" }).join()).toMatch(/seguimiento/);
    expect(errs({ url: "http://pypi.org/project/firmauy/" }).join()).toMatch(/https/);
  });

  it("ningún usuario de Reddit en ningún texto", () => {
    expect(errs({ audience: "Lo compartió u/pepe en el hilo." }).join()).toMatch(/reddit/i);
  });

  it("el escalón para-uruguay dice que no dice quién la hace y por dónde llegó", () => {
    expect(
      errs({ origin: "Su ficha en PyPI explica cómo firmar con la cédula de Uruguay." }).join(),
    ).toMatch(/origin/);
  });

  it("nombra la comunidad uruguaya donde se presentó, y sólo una uruguaya", () => {
    const hilo = (sub: string) =>
      errs({ uruguayBy: "hilo", origin: `Su web no dice de dónde es; quien lo hizo lo compartió en ${sub}.` });
    expect(hilo("r/uruguay")).toEqual([]);
    expect(hilo("r/CharruaDevs")).toEqual([]);
    expect(hilo("r/startupsUruguay")).toEqual([]);
    expect(hilo("r/argentina").join()).toMatch(/origin/);
    expect(hilo("r/uruguayos_falso").join()).toMatch(/origin/);
    expect(
      errs({ origin: "Su web usa palabras de Uruguay, pero no dice quién la hace; llegó por un hilo de r/uruguay." }),
    ).toEqual([]);
  });

  it("para-uruguay con una marca declarada no afirma que no dice quién", () => {
    const origin = "Su web prepara el teórico de Uruguay y dice que la hizo ELEM; llegó por un hilo de r/uruguay.";
    expect(errs({ slug: "tulicencia", publisher: "ELEM, según su web", origin })).toEqual([]);
    expect(errs({ origin }).join()).toMatch(/origin/);
  });

  it("domicilio-en-uruguay admite la portada («Su web»)", () => {
    expect(
      errs({
        uruguayBy: "domicilio-en-uruguay",
        origin: "Su web la presenta como una comunidad de código abierto sin fines de lucro con base en Uruguay.",
      }),
    ).toEqual([]);
  });

  it("el origen no lleva números (ni direcciones ni teléfonos)", () => {
    expect(
      errs({
        uruguayBy: "domicilio-en-uruguay",
        origin: "Sus términos dan un domicilio en Uruguay, calle 18 de Julio 1234.",
      }).join(),
    ).toMatch(/origin/);
  });

  it("precio y tipo de precio van juntos", () => {
    expect(errs({ priceKind: null }).join()).toMatch(/price/);
    expect(errs({ price: undefined }).join()).toMatch(/price/);
    expect(errs({ price: undefined, priceKind: null })).toEqual([]);
  });

  it("de 3 a 6 pasos", () => {
    expect(errs({ howItWorks: valid().howItWorks.slice(0, 2) }).join()).toMatch(/howItWorks/);
  });

  it("publisher sólo de la lista blanca, nunca una persona", () => {
    expect(errs({ publisher: "Juan Pérez" }).join()).toMatch(/publisher/);
  });

  it("al menos una fuente fechada", () => {
    expect(errs({ sources: [] }).join()).toMatch(/sources/);
    expect(errs({ sources: [{ label: "x", url: "https://pypi.org/", readAt: "ayer" }] }).join()).toMatch(/sources/);
  });

  it("una ficha de tienda trae su plataforma, y al revés", () => {
    expect(errs({ android: { id: "com.ejemplo.app" } }).join()).toMatch(/android/);
    expect(errs({ platforms: ["biblioteca", "ios"] }).join()).toMatch(/ios/);
  });

  it("resumen de 40 a 260 caracteres y con punto final", () => {
    expect(errs({ summary: "Corto." }).join()).toMatch(/summary/);
    expect(errs({ summary: valid().summary.slice(0, -1) }).join()).toMatch(/summary/);
  });

  it("se puede abrir: web propia o ficha de tienda", () => {
    expect(errs({ url: undefined, urlLabel: undefined }).join()).toMatch(/url/);
  });

  it("todo juego lleva género, y sólo un juego", () => {
    expect(errs({ category: "juegos" }).join()).toMatch(/genre/);
    expect(errs({ genre: "rol" }).join()).toMatch(/genre/);
    expect(errs({ category: "juegos", genre: "rol" })).toEqual([]);
  });

  it("Steam pide un id numérico y una plataforma de computadora, y alcanza para abrir la ficha", () => {
    const game = { category: "juegos", genre: "rol", url: undefined, urlLabel: undefined, steam: { id: "246420" } } as const;
    expect(errs({ ...game, platforms: ["windows"] })).toEqual([]);
    expect(errs({ ...game, platforms: ["web"] }).join()).toMatch(/steam/);
    expect(errs({ ...game, platforms: ["windows"], steam: { id: "kingdom-rush" } }).join()).toMatch(/steam/);
  });

  it("el escalón de la cámara nombra a CAVI y la lleva entre las fuentes", () => {
    const origin = "Su estudio figura en el directorio de CAVI, la cámara uruguaya de videojuegos.";
    const cavi = { label: "Directorio de CAVI", url: "https://cavi.uy/", readAt: "2026-12-23" };
    expect(errs({ uruguayBy: "camara-uruguaya", origin, sources: [cavi] })).toEqual([]);
    expect(errs({ uruguayBy: "camara-uruguaya", origin }).join()).toMatch(/CAVI/);
    expect(errs({ uruguayBy: "camara-uruguaya", origin: "Es un estudio de Montevideo.", sources: [cavi] }).join()).toMatch(/CAVI/);
  });
});
