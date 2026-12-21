// El diccionario de autos sale de lo que se vende HOY, y un repuesto se busca justamente para autos que
// ya casi no se venden: Xantia, Mondeo, Lanos, Renault 19, Lifan 520. Estos modelos salieron de leer
// Autopartes Gil, Grupo Aler y Diego Radiadores el 21/12/2026. Sólo se agrega el que el diccionario no
// tiene; el enlace a los autos en venta aparece únicamente si hay alguno.
import type { CarDictionary, CarDictionaryBrand, CarDictionaryModel } from "../autos/catalog/dictionary";
import { slugify, wordText } from "../autos/normalize";

const PARTS_ONLY_MODELS: Readonly<Record<string, readonly string[]>> = {
  Audi: ["80", "90", "100", "A3", "A4", "A6"],
  BAIC: ["EC3", "EU5", "EX3", "X25", "X35", "X55", "BJ40", "D20"],
  BMW: ["Serie 3", "Serie 5", "Serie 7"],
  Chevrolet: ["Monza", "Kadett", "Vectra", "Astra", "Meriva", "Zafira", "Corsa", "S10", "Blazer", "Tigra", "Rekord"],
  Chrysler: ["Neon", "Voyager", "PT Cruiser"],
  "Citroën": ["AX", "BX", "C2", "C5", "C8", "CX", "GS", "Evasion", "Jumper", "Jumpy", "Saxo", "Visa", "Xantia", "XM", "Xsara", "Xsara Picasso", "ZX"],
  Daewoo: ["Aranos", "Cielo", "Damas", "Espero", "Lacetti", "Lanos", "Leganza", "Matiz", "Nubira", "Racer", "Tacuma", "Tico"],
  Effa: ["Ideal", "Jinbei", "Landscape"],
  FAW: ["Brio", "CA1040", "N5", "V2", "V5"],
  Fiat: ["Bravo", "Brava", "Cinquecento", "Croma", "Doblo", "Ducato", "Duna", "Marea", "Multipla", "Punto", "Regata", "Scudo", "Stilo", "Tempra", "Tipo", "Ulysse", "128", "147", "500"],
  Ford: ["Escort", "Fiesta", "Galaxy", "Mondeo", "Orion", "Sierra", "Transit", "Courier", "Versailles"],
  Foton: ["View", "Aumark", "Tunland"],
  Hafei: ["Lobo", "Luzun", "Minyi", "Ruiyi", "Rush", "Zhongyi"],
  Honda: ["Accord", "Civic", "Concerto", "CR-V", "Prelude"],
  Hyundai: ["Accent", "Atos", "Coupe", "Elantra", "Excel", "Galloper", "Getz", "H1", "H100", "Lantra", "Matrix", "Pony", "Scoupe", "Sonata", "Trajet"],
  Kia: ["Besta", "Bongo", "Carens", "Carnival", "Clarus", "Pride", "Sephia", "Shuma"],
  Lancia: ["Dedra", "Delta", "Thema"],
  Lifan: ["320", "330", "520", "530", "620", "720", "820", "Foison", "X50", "X60", "X70", "X7"],
  Mazda: ["121", "323", "626", "BT-50", "Demio"],
  "Mercedes-Benz": ["Clase A", "Clase B", "Clase C", "Clase E", "Clase M", "Clase S", "Sprinter", "Vaneo", "Vito", "MB 100"],
  Mitsubishi: ["Carisma", "Colt", "Galant", "L200", "L300", "Lancer", "Montero", "Space Star", "Space Wagon"],
  Nissan: ["Almera", "Micra", "Primera", "Serena", "Sunny", "Terrano", "Vanette"],
  Opel: ["Agila", "Ascona", "Astra", "Calibra", "Combo", "Corsa", "Frontera", "Kadett", "Meriva", "Omega", "Rekord", "Senator", "Tigra", "Vectra", "Zafira"],
  Peugeot: ["104", "106", "205", "206", "305", "306", "307", "309", "405", "406", "407", "504", "505", "605", "607", "806", "807", "Boxer", "Expert", "Partner"],
  Renault: ["4", "5", "6", "9", "11", "12", "18", "19", "21", "25", "Clio", "Espace", "Express", "Kangoo", "Laguna", "Master", "Megane", "Modus", "Safrane", "Scenic", "Super 5", "Trafic", "Twingo", "Vel Satis"],
  Rover: ["25", "45", "75", "200", "400", "600", "Serie 200", "Serie 400", "Serie 600", "Serie 25", "Serie 45"],
  SEAT: ["Alhambra", "Altea", "Arosa", "Cordoba", "Ibiza", "Inca", "Leon", "Malaga", "Marbella", "Toledo"],
  Suzuki: ["Baleno", "Forsa", "Maruti", "Samurai", "Sidekick", "Vitara"],
  Toyota: ["Carina", "Corona", "Starlet", "Tercel"],
  Volkswagen: ["Bora", "Caddy", "Golf", "Jetta", "Passat", "Pointer", "Polo", "Quantum", "Santana", "Sharan", "Transporter", "Vento"],
  Volvo: ["Serie 440", "Serie 460", "440", "460", "850", "S40", "S60", "S80", "V40", "V70"],
};

/** Cómo escriben las fuentes un modelo que su nombre no dice: «Clase A (W168)», «H 1», «L 200». */
const EXTRA_NAMES: Readonly<Record<string, readonly string[]>> = {
  "hyundai-h1": ["h 1"], "hyundai-h100": ["h 100"], "mitsubishi-l200": ["l 200"], "mitsubishi-l300": ["l 300"],
  "mercedes-benz-clase-a": ["classe a", "w168", "w169", "a160", "a 160", "a200", "a 200"], "mercedes-benz-clase-c": ["classe c", "w202", "w203", "w204", "c200", "c 200", "c180", "c 180"],
  "mercedes-benz-clase-e": ["classe e", "w124", "w210", "w211", "w212", "w213", "e200", "e 200"], "mercedes-benz-clase-m": ["ml", "w163", "w164"],
  "bmw-serie-3": ["e30", "e36", "e46", "e90", "f30"], "bmw-serie-5": ["e34", "e39", "e60", "f10"],
  "chevrolet-s10": ["s 10"], "effa-jinbei": ["jimbei"], "faw-ca1040": ["ca 1040"], "mazda-bt-50": ["bt50"],
};

export function withPartsModels(dictionary: CarDictionary): CarDictionary {
  const brands: CarDictionaryBrand[] = [...dictionary.brands];
  // Dos ids de Mercado Libre para el mismo modelo («S10» y «S-10») se anulan entre sí al identificar:
  // para un repuesto vale el que tiene más avisos.
  const compact = (model: CarDictionaryModel) => `${model.brandId}|${model.slug.replace(/-/g, "")}`;
  const byName = new Map<string, CarDictionaryModel>();
  for (const model of [...dictionary.models].sort((a, b) => b.listings - a.listings)) {
    const twin = byName.get(compact(model));
    if (twin) twin.names = [...new Set([...twin.names, ...model.names])];
    else byName.set(compact(model), { ...model, names: [...model.names] });
  }
  const models = [...byName.values()];
  for (const [name, list] of Object.entries(PARTS_ONLY_MODELS)) {
    const slug = slugify(name);
    let brand = brands.find(item => item.slug === slug);
    if (!brand) {
      brand = { brandId: `parts-${slug}`, brand: name, slug, aliases: [wordText(name).trim()] };
      brands.push(brand);
    }
    for (const modelName of list) {
      const modelSlug = slugify(modelName);
      const known = models.find(model => model.brandId === brand!.brandId && model.slug.replace(/-/g, "") === modelSlug.replace(/-/g, ""));
      const extra = EXTRA_NAMES[`${slug}-${modelSlug}`] ?? [];
      if (known) {
        known.names = [...new Set([...known.names, ...extra])];
        continue;
      }
      const spoken = wordText(modelName).trim();
      models.push({
        brandId: brand.brandId, modelId: `parts-${slug}-${modelSlug}`, brand: brand.brand, model: modelName, slug: modelSlug,
        names: [...new Set([spoken, spoken.replace(/ /g, ""), ...extra])], trims: [], listings: 0,
      });
    }
  }
  return { brands, models };
}
