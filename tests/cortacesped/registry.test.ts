import { describe, expect, it } from "vitest";
import { matchesCategory, specsFor, variantFor } from "../../classes/equipar/classify";
import { CORTACESPED_BY_KEY, CORTACESPED_CATEGORIES, CORTACESPED_STORE_KEYS } from "../../classes/cortacesped/registry";
import { UY_INTERIOR_ANCHORS } from "../../classes/facebook/anchors";
import { fbSearchesFor } from "../../classes/retail/sources/facebook";
import { retailStores } from "../../classes/retail/stores";

// Every title below is a real one, from MercadoLibre, Sodimac and the garden stores in the first two
// dry-runs of sync_cortacesped.ts (4/12/2026). The registry claims a listing in matching order, the
// way the shared harvester does: the first spec whose `accept` says yes.
const specs = specsFor(CORTACESPED_CATEGORIES);
const claim = (title: string): string | null => specs.find((spec) => spec.accept(title, ""))?.key ?? null;
const fromCategory = (key: string, title: string): boolean => {
  const spec = specs.find((candidate) => candidate.key === key)!;
  return Boolean(spec.acceptFromCategory?.(title, {}));
};

describe("cortacésped registry: which machine a title is", () => {
  it.each([
    ["Tractor Cortacesped Equus Motor Loncin 61cm De Corte", "tractor-cortacesped"],
    ["Tractor Cortacesped 24'' 6hp Equus", "tractor-cortacesped"],
    ["Mini Tractor Cortador De Césped A Nafta 8 Hp , 24  I Park", "tractor-cortacesped"],
    ["Tractor 18 hp T18/100", "tractor-cortacesped"],
    ["Tractor Corta Cesped Andando Impecable A Toda Prueba", "tractor-cortacesped"],
    ["Robot Cortacésped Inalámbrico Freelexo 500 Einhell", "robot-cortacesped"],
    ["Robot Cortacesped Husqvarna Automower Am105 Plaza Verdi", "robot-cortacesped"],
    ["Máquina Corta Césped Robot Sileno Gardena 500", "robot-cortacesped"],
    ["Cortadora De Pasto Inteligente Robot Tlm904 | Smarden", "robot-cortacesped"],
    ["Cortadora De Césped Eléctrica Stark Pro Gs350e, Acero.", "cortadora-cesped"],
    ["Cortacesped Stihl Rm253.3 T Autopropulsada Recolector Dimm", "cortadora-cesped"],
    ["Corta Cesped Husqvarna Lc 151", "cortadora-cesped"],
    ["Maquina De Cortar Pasto Manual Antigua", "cortadora-cesped"],
    ["Cortacésped Manual 30cm Podadora Corta Pasto Amarillo/negro", "cortadora-cesped"],
  ])("%s → %s", (title, key) => {
    expect(claim(title)).toBe(key);
  });

  // Parts sellers put the machine first and the part after it; these were most of the "used" rows
  // of the first dry-run and pulled the used median of a petrol mower down to US$ 35.
  it.each([
    "Junta Tapa Cilindro Tractor Cortacesped B&s 17.5 19hp",
    "Buje De Rueda Poulan/murray Tractor De Jardin",
    "Llaves De Encendido Tractor Corta Cesped",
    "Tractor Corta Césped Diafragma Bomba De Nafta Motor Bys",
    "Tractor Corta Césped Polea Torreta",
    "Tractor Corta Cesped Bieleta De Motor Briggs",
    "Válvula Vacio De Nafta Tractor Corta Cesped",
    "Corta Cesped Honda Tapón De Combustible",
    "Corta Césped Husqvarna Lc151bobina De Encendido",
    "Corta Césped Honda Gcv 160 Carburador Origuinal",
    "Corta Cesped Bauker Canasto 45l",
    "Tractor De Cortar Césped Correa Murray 42' Modelo Viejo",
    "Raptor Sd Zero Turn Lawn Mower Deck Belt For 60  Deck O...",
    "Tractor Corta Césped Mtd Sistema De Variaciones",
    "Bolante De Tractor Corta Pasto Briggs Stratton",
    "Ywtesch 8 Pack Lineas Reemplazo Cortacésped Ego 15 Pulgadas",
    "Bolsa recolectora para cortadora de césped",
    "Cuchilla 20 pulgadas para cortacesped",
  ])("a part is no machine: %s", (title) => {
    expect(claim(title)).toBeNull();
  });

  it.each([
    "Tractor Desarmable Con Herramientas 18x11cm",
    "Tractor En Caja 22 X 13 Cm",
    "Burbujero De Empuje, Máquina De Burbujas Estilo Cortacésped",
    "Tractor a pedal infantil John Deere",
    "Bordeadora eléctrica 2 en 1 cortadora de césped",
    "Desmalezadora a nafta 52cc",
    "Cortadora de cerámica 60 cm",
    "Césped artificial 20 mm por metro",
  ])("not a lawn mower: %s", (title) => {
    expect(claim(title)).toBeNull();
  });

  it("a push mower filed in ML's tractor category is not a tractor", () => {
    expect(fromCategory("tractor-cortacesped", "Cortacesped Laser Greenworks 24v 22 Pulgadas Sin Cable")).toBe(false);
    expect(fromCategory("tractor-cortacesped", "Husqvarna TS 142 18 hp 42 pulgadas")).toBe(true);
    expect(claim("Cortacesped Laser Greenworks 24v 22 Pulgadas Sin Cable")).toBe("cortadora-cesped");
  });

  it("the store description never vetoes a machine: the vetoes read the title only", () => {
    const cortadora = CORTACESPED_BY_KEY.get("cortadora-cesped")!;
    expect(
      matchesCategory(cortadora, "Cortadora de césped a nafta 46 cm", "Service oficial y repuestos garantizados. Filtro de aire lavable.")
    ).toBe(true);
  });

  // Marketplace files a card under the search that found it, so each spec must refuse the others'
  // machines on its own: "cortacésped" is in every rider title.
  it("each kind refuses the other kinds' titles, whatever search found them", () => {
    const accepts = (key: string, title: string) => specs.find((spec) => spec.key === key)!.accept(title, "");
    expect(accepts("cortadora-cesped", "Tractor Cortacésped")).toBe(false);
    expect(accepts("cortadora-cesped", "Robot cortacésped Worx Landroid")).toBe(false);
    expect(accepts("tractor-cortacesped", "Robot cortacésped tipo tractor")).toBe(false);
    expect(accepts("cortadora-cesped", "Corta césped a nafta 4.5 hp")).toBe(true);
  });
});

describe("cortacésped registry: the band variant is the motor", () => {
  const cortadora = CORTACESPED_BY_KEY.get("cortadora-cesped")!;
  const tractor = CORTACESPED_BY_KEY.get("tractor-cortacesped")!;
  it.each([
    ["Cortadora De Cesped Briggs & Stratton 450 E", "nafta"],
    ["Cortadora Cesped Husqvarna Lc151s 21 Pulgadas Autopropulsada Naranja", "nafta"],
    ["Cortadora Pasto Honda Hrn536vka Autopropulsada Tracción", "nafta"],
    ["Corta Cesped P20s C Bat Y Car Lmli20182 Ingco-smf Color Naranja Claro", "bateria"],
    ["Cortadora de césped autopropulsada a batería 40V", "bateria"],
    ["Cortadora Pasto Eléctrica 1600 W Bauker", "electrica"],
    ["Cortacésped Manual 30cm Podadora Corta Pasto", "manual"],
    ["Cortacesped Hlc140 Husqvarna. Pintureria America", "sin-dato"],
  ])("%s → %s", (title, variant) => {
    expect(variantFor(cortadora, title).key).toBe(variant);
  });

  it("a zero turn is its own band", () => {
    expect(variantFor(tractor, "Husqvarna Z254 zero turn 54 pulgadas").key).toBe("zero-turn");
    expect(variantFor(tractor, "Tractor Cortacesped Equus Motor Loncin 12.5 Hp").key).toBe("tractor");
  });
});

describe("cortacésped stores", () => {
  it("every store key exists, is enabled and is read by a known adapter", () => {
    const stores = retailStores(CORTACESPED_STORE_KEYS);
    expect(stores.map((store) => store.key).sort()).toEqual([...CORTACESPED_STORE_KEYS].sort());
    for (const store of stores) expect(store.enabled).toBe(true);
  });

  // 2026-12-19: the 171 Marketplace adverts published were all from Montevideo and its edge.
  it("reads riders and push mowers from every interior anchor too, robots only from Montevideo", () => {
    const anchorsOf = (key: string) => fbSearchesFor(specs.find((spec) => spec.key === key)!)
      .filter((search) => search.location).map((search) => search.location);
    expect(anchorsOf("tractor-cortacesped")).toEqual([...UY_INTERIOR_ANCHORS]);
    expect(anchorsOf("cortadora-cesped")).toEqual([...UY_INTERIOR_ANCHORS]);
    expect(anchorsOf("robot-cortacesped")).toEqual([]);
  });
});
