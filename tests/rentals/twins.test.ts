import { encode } from "jpeg-js";
import { describe, expect, it } from "vitest";
import { photoPrint, smallPhotoUrl } from "../../classes/rentals/twinPhotos";
import { twinAdvertFromOffer } from "../../classes/rentals/twinStore";
import { photoQueue, twinCandidates, twinGroups, twinPhotos, twinProvable, twinSharedBuildings, twinUnitConflict, twinVerdict, twinWitnesses, type TwinAdvert } from "../../classes/rentals/twins";

// Huellas bien separadas entre sí: 16 hex con ~32 bits, distintas en decenas de bits.
const print = (n: number): string => {
  let x = (n * 2654435761 + 97) >>> 0;
  let out = "";
  while (out.length < 16) { x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0; out += x.toString(16).padStart(8, "0"); }
  return out.slice(0, 16);
};
const flip = (value: string, bits: number): string => (BigInt(`0x${value}`) ^ ((1n << BigInt(bits)) - 1n)).toString(16).padStart(16, "0");

const prints = new Map<string, string>();
/** La galería `from..to` de una vivienda, subida de nuevo por el aviso `id`: otra URL, misma foto. */
const gallery = (id: string, from: number, to: number, noise = 0): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const url = `https://fotos.example/${id}/${from + i}.jpg`;
    prints.set(url, flip(print(from + i), noise));
    return url;
  });

const advert = (id: string, over: Partial<TwinAdvert> = {}): TwinAdvert => ({
  id, key: `fila-${id}`, source: "infocasas", title: "Alquiler casa ph 2 dormitorios + altillo - Punta Carretas", address: "Patria e Ibiray", description: "",
  seller: "Albor Propiedades", department: "Montevideo", neighborhood: "Punta Carretas", propertyType: "casa", bedrooms: 2, bathrooms: 1, area: 73, price: 45500, currency: "UYU",
  latitude: null, longitude: null, firstSeen: "2026-11-21", lastSeen: "2026-12-30", images: [], ...over,
});
const judge = (a: TwinAdvert, b: TwinAdvert, others: TwinAdvert[] = []) => twinVerdict(a, b, twinPhotos([a, b, ...others], prints), twinSharedBuildings([a, b, ...others]));
const groupsOf = (adverts: TwinAdvert[]): string[][] => {
  const photos = twinPhotos(adverts, prints);
  const shared = twinSharedBuildings(adverts);
  const edges = twinCandidates(adverts).map(([a, b]) => ({ a: a.id, b: b.id, verdict: twinVerdict(a, b, photos, shared) }));
  return twinGroups(new Map(adverts.map(a => [a.id, a])), edges).map(group => group.ids);
};

// El caso que abrió el tema (2026-12-30): seis avisos de la misma casa.
const punta = advert("ic-1478", { description: "Referencia Interna : Tera-1478", latitude: -34.9168126, longitude: -56.1649096, images: gallery("a", 1, 21) });
const rodo = advert("ic-1515", { title: "Alquiler casa Ph 2 dormitorios + Altillo - Parque Rodo - Punta Carretas", neighborhood: "Parque Rodó", description: "Referencia Interna : Tera-1515", latitude: -34.915758, longitude: -56.159236, images: gallery("b", 1, 21).reverse() });
const ml = (id: string, over: Partial<TwinAdvert>) => advert(id, { source: "mercadolibre", seller: "Mercado Libre", ...over });
const mlPunta = ml("ml-6240", { title: "Alquiler Casa Ph 2 Dormitorios + Altillo - Punta Carretas", firstSeen: "2026-12-22", images: gallery("c", 1, 1, 2) });
const mlRodo = ml("ml-3438", { title: rodo.title, neighborhood: "Parque Rodó", firstSeen: "2026-12-22", images: gallery("d", 21, 21) });
const mlPuntaViejo = ml("ml-5687", { title: mlPunta.title, firstSeen: "2026-12-17", lastSeen: "2026-12-22", images: gallery("e", 1, 1) });
const mlRodoViejo = ml("ml-1498", { title: rodo.title, neighborhood: "Parque Rodó", firstSeen: "2026-12-18", lastSeen: "2026-12-22", images: gallery("f", 21, 21) });
const six = [punta, rodo, mlPunta, mlRodo, mlPuntaViejo, mlRodoViejo];

describe("la casa de Patria e Ibiray", () => {
  it("junta los seis avisos aunque cambien barrio, referencia interna y pin", () => {
    expect(groupsOf(six)).toEqual([six.map(a => a.id).sort()]);
  });
  it("dice por qué: galería entre los de InfoCasas, portada y título con Mercado Libre", () => {
    expect(judge(punta, rodo)).toMatchObject({ level: "same", reason: "galería", matched: 21, share: 1 });
    expect(judge(punta, mlPunta)).toMatchObject({ level: "same", reason: "portada y título en otro portal" });
    expect(judge(mlPunta, mlPuntaViejo)).toMatchObject({ level: "same", reason: "republicado" });
  });
});

// Mercado Libre muestra cinco fotos en la ficha y la lista entera aparte: por semanas conviven avisos
// con la portada, con cinco y con todas.
describe("la misma casa con galerías de distinto largo", () => {
  const mlWith = (id: string, from: number, to: number) => ml(id, { title: mlPunta.title, images: gallery(id, from, to) });
  it.each([[5, 1], [21, 5], [5, 5], [21, 21]])("dos avisos de Mercado Libre con %i y %i fotos no separan a los de InfoCasas", (one, other) => {
    const adverts = [punta, rodo, mlWith(`x${one}-${other}`, 1, one), mlWith(`y${one}-${other}`, 1, other)];
    expect(groupsOf(adverts)).toEqual([adverts.map(a => a.id).sort()]);
  });
  it("dos galerías cortas que muestran otra cosa siguen separadas: el aviso largo puede mezclar dos casas", () => {
    expect(groupsOf([punta, mlWith("z1", 1, 5), mlWith("z2", 10, 14)])).toEqual([]);
    expect(groupsOf([punta, mlWith("z3", 1, 5), mlWith("z4", 3, 7)])).toEqual([]);
  });
});

describe("lo que no se une", () => {
  const brusco = (unit: string, over: Partial<TwinAdvert> = {}) => advert(`brusco-${unit}`, {
    title: `Alquiler Apartamento 1 Dormitorio en Centro - Brusco Torre A ${unit}, a estrenar`, address: "", seller: "Arquibrokers", neighborhood: "Centro",
    propertyType: "apartamento", bedrooms: 1, area: 55, price: 1017, currency: "USD", images: gallery(`u${unit}`, 100, 111), ...over,
  });
  it("dos unidades nombradas distinto, aunque compartan TODA la galería", () => {
    const [a, b] = [brusco("Apto 1202", { title: "Brusco apto 1202" }), brusco("Apto 1203", { title: "Brusco apto 1203" })];
    expect(twinUnitConflict(a, b)).toBe(true);
    expect(judge(a, b).level).toBe("different");
    expect(twinCandidates([a, b])).toHaveLength(0);
  });
  it("el mismo edificio en dos pisos escrito 'Torre A 1202' y 'Torre A 1203'", () => {
    expect(judge(brusco("1202"), brusco("1203")).level).toBe("different");
  });
  it("dos puertas exactas distintas; una altura redonda no separa, ni el precio o los m² del título", () => {
    expect(twinUnitConflict(advert("d1", { address: "Ellauri 1084" }), advert("d2", { address: "Ellauri 1092" }))).toBe(true);
    expect(twinUnitConflict(advert("d3", { address: "Cooper 2200" }), advert("d4", { address: "Cooper 2233" }))).toBe(false);
    expect(twinUnitConflict(advert("d5", { title: "Casa 120 m2 en Pocitos $ 45.500" }), advert("d6", { title: "Casa 118 m2 en Pocitos 45500" }))).toBe(false);
  });
  it("una foto vista en dos unidades distintas deja de probar en los avisos que no nombran unidad", () => {
    const a = brusco("x", { id: "sin-1", title: "Apartamento en Brusco", source: "infocasas" });
    const b = brusco("y", { id: "sin-2", title: "Apartamento en Brusco", source: "elpais" });
    expect(judge(a, b).level).toBe("same");
    expect(judge(a, b, [brusco("Apto 1", { title: "Brusco apto 501" }), brusco("Apto 2", { title: "Brusco apto 502" })]).level).toBe("possible");
  });
  it("otro precio, dormitorios, baños, superficie o moneda", () => {
    for (const over of [{ price: 45000 }, { bedrooms: 3 }, { bathrooms: 2 }, { area: 80 }, { currency: "USD" }]) expect(judge(punta, { ...rodo, ...over }).level).toBe("different");
  });
  it("poca galería en común", () => {
    const other = advert("otra", { source: "elpais", images: [...gallery("g", 1, 6), ...gallery("g", 30, 39)] });
    expect(judge(punta, other)).toMatchObject({ level: "possible", matched: 6 });
  });
  it("el mismo anunciante en el mismo portal pide más fotos que dos portales", () => {
    const a = advert("p1", { images: gallery("p1", 40, 45) });
    expect(judge(a, advert("p2", { images: gallery("p2", 40, 45) })).level).toBe("possible");
    expect(judge(a, advert("p3", { source: "elpais", images: gallery("p3", 40, 45) })).level).toBe("same");
  });
  it("un aviso que dice ofrecer varias unidades", () => {
    expect(judge(punta, { ...rodo, id: "varias", description: "Hay varias unidades disponibles", images: gallery("v", 1, 21) }).level).toBe("possible");
  });
  it("la portada sola con un título que lleva cualquiera", () => {
    const title = "Alquiler apartamento 2 dormitorios Punta Carretas";
    expect(judge({ ...punta, title }, { ...mlPunta, id: "ml-generico", title }).level).toBe("possible");
  });
  it("la portada sola cuando el título nombra una torre: puede ser otra unidad", () => {
    const title = "Alquiler Departamento Playa Brava Forest Tower 1";
    const old = ml("t-1", { title, firstSeen: "2026-11-26", lastSeen: "2026-12-24", images: gallery("t1", 1, 1) });
    const back = ml("t-2", { title, firstSeen: "2026-12-29", images: gallery("t2", 1, 1) });
    expect(judge(old, back).level).toBe("possible");
    expect(judge(advert("t-3", { title, images: gallery("t3", 1, 12) }), back).level).toBe("possible");
  });
  it("una foto lisa no prueba nada, y una que falta deja el par en espera", () => {
    prints.set("https://fotos.example/lisa1.jpg", "0000000000000000");
    prints.set("https://fotos.example/lisa2.jpg", "0000000000000000");
    expect(judge(advert("l1", { images: ["https://fotos.example/lisa1.jpg"] }), advert("l2", { firstSeen: "2026-12-30", images: ["https://fotos.example/lisa2.jpg"] })).level).toBe("different");
    expect(judge(punta, ml("falta", { images: ["https://fotos.example/no-bajada.jpg"] })).level).toBe("pending");
  });
  it("un aviso puente no junta dos que se contradicen, y no se sabe de cuál es: queda solo", () => {
    const [a, b, c] = [advert("A", { title: "Casa apto 1", images: ["https://x.example/a.jpg"] }), advert("B", { title: "Casa", images: ["https://x.example/b.jpg"] }), advert("C", { title: "Casa apto 2", images: ["https://x.example/c.jpg"] })];
    const same = { level: "same" as const, reason: "galería", matched: 9, share: 1 };
    const groups = twinGroups(new Map([a, b, c].map(x => [x.id, x])), [{ a: "A", b: "B", verdict: same }, { a: "B", b: "C", verdict: same }]);
    expect(groups).toEqual([]);
  });
  it("una cadena de portadas tampoco junta los dos extremos", () => {
    const photos = (n: number) => Array.from({ length: n }, (_, i) => `https://x.example/${n}-${i}.jpg`);
    const chain = [advert("A", { images: photos(9) }), advert("b", { images: photos(1) }), advert("c", { images: photos(1) }), advert("D", { images: photos(8) })];
    const verdict = { level: "same" as const, reason: "republicado", matched: 1, share: 1 };
    const edges = [["A", "b"], ["b", "c"], ["c", "D"]].map(([a, b]) => ({ a: a!, b: b!, verdict }));
    for (const { ids } of twinGroups(new Map(chain.map(x => [x.id, x])), edges)) expect(ids.includes("A") && ids.includes("D")).toBe(false);
  });
});

// Los casos que encontró la revisión del 2026-12-31: dos viviendas distintas que la primera versión unía.
describe("uniones falsas que ya pasaron", () => {
  const flat = (id: string, over: Partial<TwinAdvert> = {}) => advert(id, { title: "Alquiler apartamento 1 dormitorio Nostrum Malvin", propertyType: "apartamento", bedrooms: 1, area: 45, address: "Nostrum Malvin", ...over });

  it("la portada de dos avisos no junta dos casas con galerías distintas", () => {
    const title = "Alquiler casa Lagomar con jardín";
    const ic = advert("br-ic", { title, address: "Lagomar", images: gallery("br1", 200, 211) });
    const ep = advert("br-ep", { title, address: "Lagomar", source: "elpais", images: [...gallery("br2", 200, 200), ...gallery("br2", 220, 230)] });
    const cover = ml("br-ml", { title, address: "Lagomar", images: gallery("br3", 200, 200) });
    expect(judge(ic, cover).level).toBe("same");
    expect(judge(ep, cover).level).toBe("same");
    expect(groupsOf([ic, ep, cover])).toEqual([]);
  });
  it("la unidad siguiente de un edificio, publicada con la misma portada cuando se alquiló la anterior", () => {
    const before = flat("n1", { source: "mercadolibre", firstSeen: "2026-11-01", lastSeen: "2026-12-10", images: gallery("n1", 240, 240) });
    const after = flat("n2", { source: "mercadolibre", firstSeen: "2026-12-12", images: gallery("n2", 240, 240) });
    expect(judge(before, after).level).toBe("possible");
  });
  it("lo mismo con la galería entera: la misma inmobiliaria en el mismo portal, sin número de unidad", () => {
    const before = flat("m1", { firstSeen: "2026-11-01", lastSeen: "2026-12-10", images: gallery("m1", 250, 261) });
    const after = flat("m2", { firstSeen: "2026-12-12", images: gallery("m2", 250, 261) });
    expect(judge(before, after)).toMatchObject({ level: "possible", reason: "mismo anunciante, sin número de unidad" });
    const unit = { title: "Nostrum Malvin apto 302" };
    expect(judge({ ...before, ...unit }, { ...after, ...unit }).level).toBe("same");
  });
  it("unidades distintas en la misma puerta, con cualquier rótulo", () => {
    const pairs = [["18 de Julio 1234/501", "18 de Julio 1234/502"], ["Ellauri 1084 ap 302", "Ellauri 1084 ap 303"], ["Brusco depto 12", "Brusco depto 14"], ["Brusco dpto. 7", "Brusco dpto. 8"]];
    for (const [a, b] of pairs) expect([a, twinUnitConflict(flat("t1", { title: a }), flat("t2", { title: b }))]).toEqual([a, true]);
    expect(twinUnitConflict(flat("t3", { title: "Departamento 1 dormitorio Malvin" }), flat("t4", { title: "Departamento 2 ambientes Malvin" }))).toBe(false);
    expect(twinUnitConflict(flat("t5", { title: "Apartamento Ellauri 1084" }), flat("t6", { title: "Ellauri 1084 apto 302" }))).toBe(false);
  });
  it("el edificio que publica otras unidades se reconoce antes de bajar sus fotos", () => {
    const place = { address: "Rivera 3051" };
    const a = flat("e1", { ...place, images: gallery("e1", 270, 281) });
    const b = flat("e2", { ...place, source: "elpais", images: gallery("e2", 270, 281) });
    expect(judge(a, b).level).toBe("same");
    const missing = ["https://fotos.example/sin-bajar.jpg"];
    for (const other of [flat("e3", { ...place, bedrooms: 2, images: missing }), flat("e4", { ...place, price: 47000, images: missing })])
      expect(judge(a, b, [other])).toMatchObject({ level: "possible", reason: "el edificio publica otras unidades" });
  });
  it("viviendas que sólo se distinguen por un número suelto", () => {
    const titles = [["Lagomar Los Pinos casa 3", "Lagomar Los Pinos casa 4"], ["Prado PH 1", "Prado PH 2"], ["Forest Tower 1", "Forest Tower 2"], ["Local 4 en galería", "Local 5 en galería"], ["Ellauri 1084/12", "Ellauri 1084/14"]];
    for (const [a, b] of titles) expect([a, twinUnitConflict(advert("s1", { title: a }), advert("s2", { title: b }))]).toEqual([a, true]);
    const doors = [["Ellauri 1084/12", "Ellauri 1084/14"], ["Av Brasil 2567/300", "Av Brasil 2567/301"]];
    for (const [a, b] of doors) expect([a, twinUnitConflict(advert("s3", { address: a }), advert("s4", { address: b }))]).toEqual([a, true]);
    // Cantidades, medidas, precio y la fecha de una calle no son números de la vivienda.
    expect(twinUnitConflict(advert("s5", { title: "Casa 2 dormitorios, 1 baño, 73 m2, 2 autos a 3 cuadras" }), advert("s6", { title: "Casa 2 dorm 1 garaje $ 45.500 a 5 minutos" }))).toBe(false);
    expect(twinUnitConflict(advert("s7", { address: "18 de Julio y Yaro" }), advert("s8", { address: "Yaro 1032" }))).toBe(false);
  });
  it("la unidad escrita justo antes de una cantidad", () => {
    const titles = [["Brusco 1202, 1 dormitorio", "Brusco 1203, 1 dormitorio"], ["Apto 501 - 1 dorm", "Apto 502 - 1 dorm"], ["Casa 3 - 2 dormitorios", "Casa 4 - 2 dormitorios"], ["Casa 3 a 2 cuadras del mar", "Casa 4 a 2 cuadras del mar"], ["Brusco 1202 a 3 minutos", "Brusco 1203 a 3 minutos"]];
    for (const [a, b] of titles) expect([a, twinUnitConflict(flat("q1", { title: a }), flat("q2", { title: b }))]).toEqual([a, true]);
    // Sólo en la descripción, donde el número suelto no se lee.
    expect(twinUnitConflict(flat("q3", { description: "Apto 501 1 dormitorio" }), flat("q4", { description: "Apto 502 1 dormitorio" }))).toBe(true);
    expect(twinUnitConflict(flat("q5", { title: "Apartamento 2 o 3 dormitorios Malvin" }), flat("q6", { title: "Apartamento 1 a 2 dormitorios Malvin" }))).toBe(false);
  });
  it("'apto 2/3 dormitorios' no nombra la unidad 2", () => {
    const title = "Nostrum apto 2/3 dormitorios";
    expect(judge(flat("k1", { title, images: gallery("k1", 340, 351) }), flat("k2", { title, images: gallery("k2", 340, 351) })).level).toBe("possible");
  });
  it("'2 cuartos' no es la unidad 2: no levanta ningún veto", () => {
    const title = "Apartamento 2 cuartos Nostrum";
    const before = flat("c1", { title, images: gallery("c1", 300, 311) });
    const after = flat("c2", { title, images: gallery("c2", 300, 311) });
    expect(judge(before, after)).toMatchObject({ level: "possible", reason: "mismo anunciante, sin número de unidad" });
  });
  it("la misma puerta escrita con y sin la unidad es el mismo edificio", () => {
    const a = flat("w1", { address: "Rivera 3051", images: gallery("w1", 320, 331) });
    const b = flat("w2", { address: "Av. Rivera 3051", source: "elpais", images: gallery("w2", 320, 331) });
    const units = ["501", "502"].map(unit => flat(`w-${unit}`, { address: `Rivera 3051 apto ${unit}` }));
    expect(judge(a, b).level).toBe("same");
    expect(judge(a, b, units)).toMatchObject({ level: "possible", reason: "el edificio publica otras unidades" });
  });
  it("la unidad siguiente en otro portal, cuando la anterior ya no estaba", () => {
    const before = flat("x1", { lastSeen: "2026-12-10", images: gallery("x1", 340, 351) });
    expect(judge(before, flat("x2", { source: "elpais", firstSeen: "2026-12-12", images: gallery("x2", 340, 351) }))).toMatchObject({ level: "possible", reason: "nunca se publicaron a la vez" });
  });
  it("republicado con una foto vale para una portada, no para una galería que coincide en una", () => {
    const old = advert("y1", { lastSeen: "2026-12-10", images: gallery("y1", 360, 371) });
    const back = advert("y2", { firstSeen: "2026-12-12", images: [...gallery("y2", 360, 360), ...gallery("y2", 380, 390)] });
    expect(judge(old, back).level).toBe("possible");
  });
  it("pide las fotos de los avisos que pueden desmentir un par probado", () => {
    const a = flat("z1", { address: "", images: gallery("z1", 400, 411) });
    const b = flat("z2", { address: "", source: "elpais", images: gallery("z2", 400, 411) });
    const units = ["501", "502"].map(unit => flat(`z-${unit}`, { address: "", title: `Nostrum Malvin apto ${unit}`, images: gallery(`z-${unit}`, 400, 411) }));
    const stranger = flat("z-otro", { address: "", title: "Apartamento Las Acacias 12", images: gallery("z9", 1, 3) });
    expect(judge(a, b).level).toBe("same");
    expect(twinWitnesses([[a, b]], [a, b, ...units, stranger]).map(x => x.id).sort()).toEqual(units.map(x => x.id).sort());
    expect(judge(a, b, units).level).toBe("possible");
  });
  it("una galería ilegible no pasa por portada, ni prueba con lo poco que se leyó", () => {
    const broken = Array.from({ length: 14 }, (_, i) => `https://fotos.example/rota/${i}.jpg`);
    for (const url of broken) prints.set(url, "");
    expect(judge(punta, { ...mlPunta, id: "ml-rota", images: [...mlPunta.images, ...broken] }).level).toBe("possible");
  });
  it("una foto en decenas de avisos es un logo", () => {
    const crowd = Array.from({ length: 30 }, (_, i) => advert(`logo-${i}`, { address: "", images: gallery(`logo-${i}`, 290, 290) }));
    expect(twinPhotos(crowd, prints).get("logo-0")).toMatchObject({ own: [] });
  });
});

describe("fotos", () => {
  it("pide la versión chica que sirve cada portal", () => {
    expect(smallPhotoUrl("https://cdn2.infocasas.com.uy/repo/img/6b00_infocdn__1.jpg")).toBe("https://cdn2.infocasas.com.uy/repo/img/th.outside360x240.6b00_infocdn__1.jpg");
    // `cdn1` contesta 403 a la versión chica de casi todas.
    expect(smallPhotoUrl("https://cdn1.infocasas.com.uy/repo/img/398_26039_41.jpg")).toBe("https://cdn2.infocasas.com.uy/repo/img/th.outside360x240.398_26039_41.jpg");
    expect(smallPhotoUrl("https://http2.mlstatic.com/D_NQ_NP_2X_830542-MLU119252233558_112026-C.webp")).toBe("https://http2.mlstatic.com/D_NQ_NP_830542-MLU119252233558_112026-V.jpg");
    expect(smallPhotoUrl("https://casasweb.com/fotos/3284630.jpg")).toBe("https://casasweb.com/fotos/3284630.jpg");
  });
  it("lee la huella de un JPEG y no de otra cosa", () => {
    const data = Buffer.alloc(120 * 90 * 4, 255);
    for (let i = 0; i < 120 * 90; i++) data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = (i % 120) * 2;
    expect(photoPrint(encode({ data, width: 120, height: 90 }, 80).data)).toMatch(/^[0-9a-f]{16}$/);
    expect(photoPrint(Buffer.from("no es una foto"))).toBeNull();
  });
  it("completa primero los pares a los que les falta menos", () => {
    const seen = "https://fotos.example/a/1.jpg";
    const short = [advert("s1", { images: [seen] }), advert("s2", { images: ["https://x.example/corto.jpg"] })] as const;
    const long = [advert("g1", { images: ["https://x.example/1.jpg", "https://x.example/2.jpg"] }), advert("g2", { images: [seen] })] as const;
    expect(photoQueue([long, short], prints)[0]).toBe("https://x.example/corto.jpg");
    // La que espera reintento no traba la cola: su par queda para otro día.
    expect(photoQueue([long, short], prints, new Set(["https://x.example/corto.jpg"]))).toEqual(["https://x.example/1.jpg", "https://x.example/2.jpg"]);
    // Y la que ya falló va al final, aunque le falte menos.
    expect(photoQueue([long, short], prints, undefined, new Set(["https://x.example/corto.jpg"])).at(-1)).toBe("https://x.example/corto.jpg");
  });
  it("no baja las fotos de un par que ninguna foto puede probar", () => {
    const flat = { propertyType: "apartamento", title: "Apartamento Nostrum Malvin" };
    const none = new Set<string>();
    expect(twinProvable(advert("q1", { ...flat, images: gallery("q1", 1, 12) }), advert("q2", { ...flat, images: gallery("q2", 1, 12) }), none)).toBe(false);
    expect(twinProvable(advert("q3", { ...flat, images: gallery("q3", 1, 12) }), ml("q4", { ...flat, images: gallery("q4", 1, 1) }), none)).toBe(false);
    expect(twinProvable(advert("q5", { ...flat, images: gallery("q5", 1, 12) }), advert("q6", { ...flat, source: "elpais", images: gallery("q6", 1, 12) }), none)).toBe(true);
    expect(twinProvable(punta, mlPunta, none)).toBe(true);
  });
  it("no usa la dirección ni el punto que el anunciante ocultó", () => {
    const offer = { listingId: "infocasas:1", source: "infocasas", title: "Casa", price: 1, currency: "UYU", image: "https://a.example/1.jpg", firstSeen: "2026-12-01", lastSeen: "2026-12-30",
      identity: { version: 1, addressHidden: true, address: "Secreta 1", latitude: -34.9, longitude: -56.1, propertyType: "casa", bedrooms: 1, bathrooms: 1, area: 40, department: "Montevideo", neighborhood: "Centro", street: "", streetNumber: "" } };
    expect(twinAdvertFromOffer("k", offer as any)).toMatchObject({ address: "", latitude: null, longitude: null });
  });
});
