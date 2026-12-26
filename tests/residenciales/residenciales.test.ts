import { describe, expect, it, vi } from "vitest";
import { lookUpBarrios } from "../../classes/residenciales/barrio";
import { buildEntries, keepIds, listsAreThin } from "../../classes/residenciales/build";
import { mergeLists } from "../../classes/residenciales/merge";
import { licensedRows, type PdfCell } from "../../classes/residenciales/pdf";
import { editionMonth, licensedPdfs, midesRows, openDataRows, type OfficialLists } from "../../classes/residenciales/sources";
import { addressKey, phonesOf, placeOf, tidyAddress, tidyName } from "../../classes/residenciales/text";
import type { ListedHome, ResidencialEntry } from "../../classes/residenciales/types";

/** Las filas son de las listas publicadas el 26/12/2026. */
const home = (name: string, address: string | null, over: Partial<ListedHome> = {}): ListedHome => ({
  name, address, department: "Montevideo", locality: "Montevideo", phones: [], places: null, year: null, ...over,
});
const lists = (over: { now?: ListedHome[]; before?: ListedHome[]; social?: ListedHome[]; registry?: ListedHome[] }): OfficialLists => ({
  licensed: [{ month: "2026-06", homes: over.now ?? [] }, { month: "2024-07", homes: over.before ?? [] }],
  licensedUrl: "https://www.gub.uy/x.pdf", social: over.social ?? [], socialDate: "2026-01-12", registry: over.registry ?? [],
});
const merged = (over: Parameters<typeof lists>[0]) => mergeLists(lists(over));

describe("una casa en varias listas es una ficha", () => {
  it("la une aunque cada lista escriba distinto el nombre y la calle", () => {
    const found = merged({
      now: [home("Valle Vilcabamba Residencias", "Almirante Harwood 6214 -6212", { phones: ["26002063"], places: 16 })],
      before: [home("Valle Vilcabamba", "Almirante Harwood 6214", { places: 16 })],
      social: [home("Vilcabamba Harwood", "Av. Almirante Harwood 6214")],
      registry: [home("Residencial Vilcabamba Harwood", "Harwood 6214", { year: 2020 })],
    });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      name: "Valle Vilcabamba Residencias", licensed: true, lastLicensed: null, socialCertificate: true, registeredIn: 2020, places: 16,
    });
  });

  it("dos casas del mismo dueño, con el mismo nombre, son dos", () => {
    const found = merged({
      now: [
        home("Valle Vilcabamba Residencias", "Almirante Harwood 6214 -6212", { phones: ["095066822"] }),
        home("Valle Vilcabamba", "Alejandro Fleming 1741", { phones: ["095066822"] }),
      ],
      social: [home("Palas Atenea (Pocitos)", "Bv. España 2488")],
      registry: [home("Palas Atenea", "Blvr. España 2488", { year: 2017 }), home("Palas Atenea Prado", "Carlos Vaz Ferreira 3665", { year: 2024 })],
    });
    expect(found.map(entry => entry.address)).toEqual([
      "Almirante Harwood 6214 -6212", "Alejandro Fleming 1741", "Bv. España 2488", "Carlos Vaz Ferreira 3665",
    ]);
  });

  it("«Bilbao N° 15» y «Bilbao 1570» son la misma por el nombre entero", () => {
    const salto = { department: "Salto", locality: "Salto" };
    expect(merged({ now: [home("Residencial Talabi", "Bilbao N° 15", salto)], social: [home("Talabi", "Bilbao 1570/1572", salto)] })).toHaveLength(1);
  });

  it("el certificado renovado no abre otra ficha y queda el año más nuevo", () => {
    const [only, ...rest] = merged({
      registry: [home("Palas Atenea", "Vaz Ferreira 3665 BIS", { year: 2018 }), home("Palas Atenea Prado", "Carlos Vaz Ferreira 3665", { year: 2024 })],
    });
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ name: "Palas Atenea Prado", registeredIn: 2024 });
  });
});

describe("dos casas distintas no quedan en una ficha", () => {
  const costa = { department: "Canelones", locality: "Ciudad de la Costa" };
  it("un nombre parecido en otra calle del mismo pueblo", () => {
    const found = merged({
      now: [home("El Naranjo", "Emilio de Franco M9 S21", { ...costa, phones: ["26950000"] })],
      social: [home("La Casa Naranja", "Marisol 1030 Esq Gestido", { ...costa, phones: ["097381595"] })],
    });
    expect(found.map(entry => [entry.name, entry.phones, entry.socialCertificate])).toEqual([
      ["El Naranjo", ["26950000"], false], ["La Casa Naranja", ["097381595"], true],
    ]);
  });

  it("el mismo teléfono en dos puertas de la misma avenida", () => {
    const phones = ["099175033"];
    expect(merged({ now: [home("Antares", "Bv. Artigas 1308", { phones })], social: [home("Los Pinos", "Bvar Artigas 3999", { phones })] })).toHaveLength(2);
  });

  it("dos de una cadena, ni en la misma avenida ni en la misma cuadra", () => {
    const pair = (a: string, b: string, first: string, second: string) => merged({ now: [home(a, first)], social: [home(b, second)] });
    expect(pair("Amanda I", "Amanda II", "Millán 2500", "Millán 4100")).toHaveLength(2);
    expect(pair("Las Gardenias 1", "Las Gardenias 2", "Millán 2500", "Millán 2508")).toHaveLength(2);
    expect(pair("El Naranjo", "La Casa Naranja", "Av. Italia 2500", "Av. Italia 6700")).toHaveLength(2);
  });

  it("con una puerta que no se contradice, el teléfono sí confirma", () => {
    const sanJose = { department: "San José", locality: "San José de Mayo", phones: ["43422730"] };
    expect(merged({
      now: [home("Hogar de Ancianos", "Ruta 3 km 90 y continuación 18 de Julio", sanJose)],
      social: [home("Hogar de Ancianos de San José", "Ruta 3 – Gral. Artigas Km 91,500", sanJose)],
    })).toHaveLength(1);
  });
});

describe("decir que uno ya no está entre los habilitados", () => {
  const status = (over: Parameters<typeof lists>[0]) => buildEntries(lists(over), []).map(entry => [entry.name, entry.status, entry.lastLicensed]);

  it("sólo si nada de la lista vigente se le parece", () => {
    const gone = home("Residencial Los Aromos", "Copacabana 6815");
    expect(status({ now: [home("Residencial Talabi", "Bilbao 1570")], before: [gone] })).toEqual([
      ["Residencial Talabi", "habilitado", null], ["Residencial Los Aromos", "estuvo-habilitado", "2024-07"],
    ]);
    // El mismo nombre en otra calle: pudo mudarse, así que no se afirma nada.
    // Tampoco por el registro, que lo mostraría como si nunca hubiera pasado de la primera etapa.
    const moved = home("Residencial Valle Vilcabamba", "Copacabana 6815");
    expect(status({ now: [home("Valle Vilcabamba", "Alejandro Fleming 1741")], before: [moved], registry: [{ ...moved, year: 2018 }] }))
      .toEqual([["Valle Vilcabamba", "habilitado", null]]);
  });

  it("una fila del registro a nombre de quien hizo el trámite no publica a la persona", () => {
    const registry = [home("Iris Ejemplo", "Calle Uno 100"), home("Sin nombre", "Calle Dos 200"), home("Hogar Iris", "Calle Tres 300"), home("Jorge Ejemplo (Los Pinos)", "Calle Cuatro 400")];
    expect(status({ registry }).map(([name]) => name).sort()).toEqual(["Hogar Iris", "Los Pinos", "Residencial sin nombre comercial", "Residencial sin nombre comercial"]);
  });

  it("en una puerta con otro nombre queda el de la lista más nueva", () => {
    expect(status({ now: [home("Residencial Nuevo Sol", "Copacabana 6815")], registry: [home("Los Aromos", "Copacabana 6815", { year: 2018 })] }))
      .toEqual([["Residencial Nuevo Sol", "habilitado", null]]);
  });
});

describe("el lugar, la puerta y los teléfonos", () => {
  it("una ruta y una fecha no son números de puerta", () => {
    expect([...addressKey("18 de Julio 1234").numbers]).toEqual(["1234"]);
    expect([...addressKey("Ruta 3 Km 173.500").numbers]).toEqual(["km173"]);
    expect([...addressKey("Ruta 5 km 37000").numbers]).toEqual(["km37"]);
  });

  it("«Montevideo» en una fila de otro departamento no es una localidad", () => {
    expect(placeOf("Montevideo", "Maldonado")).toEqual({ locality: null, area: null });
    expect(placeOf("Solymar", "Canelones")).toEqual({ locality: "Ciudad de la Costa", area: "Solymar" });
  });

  it.each([
    ["RESIDENCIAL LA CASONA DE LOS ABUELOS II", "Residencial La Casona de los Abuelos II"],
    ["Residencial SEÑORAS y SEÑORES", "Residencial Señoras y Señores"],
    ["Hogar De Ancianos Del Prado", "Hogar de Ancianos del Prado"],
    ["Residencial MGACOSTA SRL", "Residencial Mgacosta SRL"],
    ["Juan XXIII", "Juan XXIII"],
    ["Hogar ASSE Treinta y Tres", "Hogar ASSE Treinta y Tres"],
  ])("%s se lee «%s»", (raw, name) => expect(tidyName(raw)).toBe(name));

  it("la dirección en mayúsculas también, y la que está bien no cambia", () => {
    expect(tidyAddress("AV.AGRACIADA 3705")).toBe("Av.Agraciada 3705");
    expect(tidyAddress("RODO S/N")).toBe("Rodo S/N");
    expect(tidyAddress("Calle La Paz 12")).toBe("Calle La Paz 12");
  });

  it("de la celda del teléfono sólo salen números", () => {
    expect(phonesOf("2600 2063 / 95066822 (esposa Marina) int. 12")).toEqual(["26002063", "095066822"]);
    expect(phonesOf("s/d")).toEqual([]);
  });
});

describe("los lectores", () => {
  it("encuentra las ediciones de habilitados y ninguna otra", () => {
    expect(editionMonth("Residenciales habilitados a setiembre de 2026")).toBe("2026-09");
    const html = `<a href="/a.pdf">Establecimientos habilitados a enero 2026</a><a href="/b.pdf" aria-label="Establecimientos habilitados a junio 2026">PDF</a>
      <a href="/c.pdf">Certificados de registro junio 2026</a>`;
    expect(licensedPdfs(html)).toEqual([
      { month: "2026-06", url: "https://www.gub.uy/b.pdf" }, { month: "2026-01", url: "https://www.gub.uy/a.pdf" },
    ]);
  });

  it("arma cada fila del PDF por la columna y el renglón del departamento", () => {
    const cell = (text: string, x: number, y: number): PdfCell => ({ text, x, y, width: 40 });
    const head = [cell("Departamento", 0, 0), cell("Nombre", 100, 0), cell("Dirección", 200, 0), cell("Teléfono", 300, 0), cell("Plazas", 400, 0)];
    const rows = [
      cell("Salto", 0, 20), cell("Residencial", 100, 18), cell("Talabi", 100, 22), cell("Bilbao 1570", 200, 20), cell("47377247", 300, 20), cell("18", 400, 20),
      cell("Montevideo", 0, 40), cell("Valle Vilcabamba", 100, 40), cell("Alejandro Fleming 1741", 200, 40), cell("20", 400, 40),
    ];
    expect(licensedRows([[...head, ...rows]])).toMatchObject([
      { name: "Residencial Talabi", department: "Salto", address: "Bilbao 1570", phones: ["47377247"], places: 18 },
      { name: "Valle Vilcabamba", department: "Montevideo", address: "Alejandro Fleming 1741", phones: [], places: 20 },
    ]);
    // Sin la columna del departamento la edición no se puede leer, y se dice.
    expect(licensedRows([[...head.slice(1), ...rows]])).toBeNull();
    // Un departamento que no se reconoce pegaría su fila a la vecina.
    expect(licensedRows([[...head, ...rows, cell("Sato", 0, 60), cell("Otro", 100, 60)]])).toBeNull();
  });

  it("lee la tabla del MIDES y la planilla de datos abiertos", () => {
    const row = `<table><tbody><tr><td data-title="Nombre">Talabi</td><td data-title="Localidad">Salto</td><td data-title="Calle">Bilbao</td>
      <td data-title="N° de puerta">1570/1572</td><td data-title="Teléfono">473 77247</td></tr></tbody></table>`;
    expect(midesRows(row, "Salto")).toMatchObject([{ name: "Talabi", locality: "Salto", address: "Bilbao 1570/1572", phones: ["47377247"] }]);
    const csv = "Nombre,Departamento,Localidad,Dirección,Teléfono,Año\nPalas Atenea,Montevideo,,Blvr. España 2488,,2017\n,Montevideo,,x,,2017\n";
    expect(openDataRows(csv)).toMatchObject([{ name: "Palas Atenea", department: "Montevideo", locality: null, address: "Blvr. España 2488", year: 2017 }]);
  });
});

describe("una lista cortada no pisa lo publicado", () => {
  const many = (count: number, department = "Montevideo") =>
    Array.from({ length: count }, (_, index) => home(`${department} ${index}`, `Calle ${index}`, { department }));
  const full = { now: many(212), before: many(207), social: [...many(255), ...many(24, "Canelones")], registry: many(852) };
  const complete = lists(full);
  const published = {
    editions: { licensed: "2026-06", licensedUrl: "", social: "2026-01-12", registry: "2024-07" },
    entries: [
      ...full.now.map(({ department }) => ({ department, status: "habilitado", socialCertificate: false })),
      ...full.social.map(({ department }) => ({ department, status: "certificado-social", socialCertificate: true })),
    ],
  } as unknown as Parameters<typeof listsAreThin>[1];
  const onlyMontevideo = { social: many(255) };

  it.each([
    ["completa", {}, null],
    ["la vigente perdió un quinto", { now: many(160) }, /trae 160 habilitados/],
    ["la vigente casi vacía", { now: many(30), before: [] }, /trae 30/],
    ["el MIDES perdió casi todo", { social: many(120) }, /MIDES/],
    ["la planilla vino cortada", { registry: many(80) }, /registro/],
  ])("la primera vez: %s", (_, over, reason) => {
    const thin = listsAreThin(lists({ ...full, ...over }), null);
    if (reason) expect(thin).toMatch(reason);
    else expect(thin).toBeNull();
  });

  it("una corrección de dos filas pasa; más que eso en la misma edición es una lectura cortada", () => {
    expect(listsAreThin(complete, published)).toBeNull();
    expect(listsAreThin(lists({ ...full, now: many(210), social: full.social.slice(1) }), published)).toBeNull();
    const shorter = lists({ ...full, now: many(205) });
    expect(listsAreThin(shorter, published)).toMatch(/hay 212 publicados/);
    shorter.licensed[0].month = "2026-12";
    expect(listsAreThin(shorter, published)).toBeNull();
  });

  it("si el MSP deja de enlazar la última edición, la anterior no la reemplaza", () => {
    const older = { ...complete, licensed: [{ month: "2026-01", homes: many(212) }, complete.licensed[1]] };
    expect(listsAreThin(older, published)).toMatch(/enlaza la lista de 2026-01/);
  });

  it("un departamento que el MIDES sirve vacío no borra sus certificados, ni con fecha nueva", () => {
    expect(listsAreThin(lists({ ...full, ...onlyMontevideo }), published)).toMatch(/ningún certificado social en Canelones \(hay 24\)/);
    expect(listsAreThin({ ...lists({ ...full, ...onlyMontevideo }), socialDate: "2026-09-01" }, published)).toMatch(/Canelones/);
  });
});

describe("el barrio de cada dirección", () => {
  const known = [
    { address: "A 1", barrio: "Pocitos", day: "2026-01-05" },
    { address: "B 2", barrio: null, day: "2026-12-01" },
    { address: "C 3", barrio: null, day: "2026-01-05" },
    { address: "Ya no está 4", barrio: "Prado", day: "2026-01-05" },
  ];
  it("pregunta lo nuevo y lo que falló hace más de 90 días, nada más", async () => {
    const asked: string[] = [];
    const { barrios } = await lookUpBarrios(["A 1", "B 2", "C 3", "D 5"], known, "2026-12-26", async address => {
      asked.push(address);
      return "Malvín";
    });
    expect(asked.sort()).toEqual(["C 3", "D 5"]);
    expect(barrios.map(lookup => [lookup.address, lookup.barrio]).sort()).toEqual([["A 1", "Pocitos"], ["B 2", null], ["C 3", "Malvín"], ["D 5", "Malvín"]]);
  });

  it("con el geocodificador caído no anota nada, y la próxima corrida vuelve a preguntar", async () => {
    const addresses = Array.from({ length: 60 }, (_, index) => `Calle ${index}`);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { barrios, answered } = await lookUpBarrios(addresses, [], "2026-12-26", async () => { throw new Error("caído"); });
    expect(barrios).toEqual([]);
    expect(answered).toBe(false);
    vi.restoreAllMocks();
  });
});

describe("una edición nueva escribe distinto a la misma casa", () => {
  const home = (id: string, name: string, address: string, phones: string[] = []): ResidencialEntry => ({
    id, name, address, phones, status: "habilitado", department: "Lavalleja", locality: "Minas", area: null,
    places: null, registeredIn: null, socialCertificate: false, lastLicensed: null,
  });
  const ids = (entries: ResidencialEntry[], before: ResidencialEntry[]) => keepIds(entries, before).map(entry => entry.id);

  it("conserva el identificador, y con él su página", () => {
    expect(ids([home("nuevo", "Residencial Cristal", "Ituzaingó 434")], [home("viejo", "Cristal", "Ituzaingó 436")])).toEqual(["viejo"]);
  });
  it("dos letras distintas en la misma puerta son un error de tipeo; en otra, otra casa", () => {
    expect(ids([home("nuevo", "Residencial Kala", "Rodó 12")], [home("viejo", "Residencial Kalas", "Rodó 12")])).toEqual(["viejo"]);
    expect(ids([home("nuevo", "Residencial Kala", "Rodó 90")], [home("viejo", "Residencial Kalas", "Rodó 12")])).toEqual(["nuevo"]);
  });
  it("en un kilómetro o una manzana dos letras distintas son dos casas", () => {
    for (const place of ["Ruta 8 km 30", "Manzana 12 solar 5"]) {
      expect(ids([home("nuevo", "Residencial Alma", place)], [home("viejo", "Residencial Alba", place)])).toEqual(["nuevo"]);
    }
  });
  it("mientras no se ubique su dirección nueva conserva el barrio que tenía", () => {
    const at = (entry: ResidencialEntry, area: string | null): ResidencialEntry => ({ ...entry, department: "Montevideo", locality: "Montevideo", area });
    const before = at(home("viejo", "Cristal", "Ituzaingó 436"), "Ciudad Vieja");
    expect(keepIds([at(home("nuevo", "Residencial Cristal", "Ituzaingó 434"), null)], [before])).toMatchObject([{ id: "viejo", area: "Ciudad Vieja" }]);
    // «Rio Negro» y «Río Negro» dan el mismo id y son dos direcciones para el geocodificador.
    expect(keepIds([at(home("viejo", "Cristal", "Ituzaingo 436"), null)], [before])[0].area).toBe("Ciudad Vieja");
  });
  it("otra casa no hereda el de una que se fue, ni el de una que sigue", () => {
    expect(ids([home("nuevo", "Los Pinos", "Rodó 12")], [home("viejo", "Cristal", "Ituzaingó 436")])).toEqual(["nuevo"]);
    const stays = home("viejo", "Cristal", "Ituzaingó 436");
    expect(ids([stays, home("nuevo", "Residencial Cristal", "Ituzaingó 434")], [stays])).toEqual(["viejo", "nuevo"]);
  });
  it("si dos podrían ser la misma, ninguna lo hereda", () => {
    const two = [home("x", "Residencial Cristal", "Ituzaingó 434"), home("y", "Cristal Minas", "Ituzaingó 436")];
    expect(ids(two, [home("viejo", "Cristal", "Ituzaingó 436")])).toEqual(["x", "y"]);
  });
});

it("quien pidió la baja sigue afuera aunque la lista nueva lo escriba distinto", () => {
  const now = [home("Residencial Talabi", "Bilbao 1570"), home("Residencial Los Aromos", "Copacabana 6813")];
  const left = [{ id: "otro", name: "Los Aromos", department: now[1].department, locality: now[1].locality, area: null, address: "Copacabana 6815", phones: [] }];
  expect(buildEntries(lists({ now }), []).map(entry => entry.name)).toEqual(["Residencial Los Aromos", "Residencial Talabi"]);
  expect(buildEntries(lists({ now }), [], left).map(entry => entry.name)).toEqual(["Residencial Talabi"]);
  const nameless = [home("Sin nombre", "Copacabana 6813")];
  const [published] = buildEntries(lists({ now: nameless }), []);
  expect(buildEntries(lists({ now: nameless }), [], [{ ...published, address: "Copacabana 1" }])).toEqual([]);
  expect(published.name).toBe("Residencial sin nombre comercial");
  expect(buildEntries(lists({ now: [home("Los Aromos", "Copacabana 6813")] }), [], [published])).toEqual([]);
});
