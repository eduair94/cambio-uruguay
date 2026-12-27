// Los rubros del directorio de negocios. Sumar uno es una entrada acá y otra en
// app/utils/negociosRubros.ts (la paridad la vigila app/tests/unit/negociosRubrosParity.test.ts).
//
// `type` es el tipo de Google; `keyword`, para los rubros que Google no tiene. `reject` saca lo que Google
// archiva mal; `accept`, cuando está, es lo que el NOMBRE tiene que decir (los rubros por palabra traen
// de todo). Los dos se prueban sobre el nombre en minúsculas y sin tildes.
//
// `services`: lista cerrada de lo que se puede filtrar. `name` lo reconoce en el nombre del negocio; en el
// sitio web lo busca Claude con `label` y el código exige la cita (reading.ts), que tiene que tener `proof`.
export interface RubroService {
  key: string;
  label: string;
  name: RegExp | null;
  /** Lo que la cita tiene que nombrar para valer (sin tildes, en minúsculas). */
  proof: RegExp;
  /** Precio posible en pesos: afuera es un error de lectura. null: no se publican precios de esto. */
  band: readonly [number, number] | null;
}
export interface Rubro {
  key: string;
  type: string | null;
  keyword: string | null;
  accept: RegExp | null;
  reject: RegExp | null;
  services: readonly RubroService[];
}

const service = (key: string, label: string, proof: RegExp, band: RubroService["band"] = null, name: RegExp | null = proof): RubroService => ({ key, label, name, proof, band });

export const RUBROS: readonly Rubro[] = [
  {
    key: "dentistas",
    type: "dentist",
    keyword: null,
    accept: null,
    // «Clínica Odontología Cavalleri - Dental, Health & Beauty» es un consultorio; «Beauty Point» no.
    reject: /^(?!.*(?:odonto|dentist|clinica dental|consultorio)).*\b(?:beauty|peluqueria|unas|spa|laboratorio dental|deposito dental|insumos)\b|\b(?:veterinari\w*|facultad)\b/,
    services: [
      service("consulta", "Consulta", /consulta|valoracion|diagnostico|evaluacion/, [0, 6_000], null),
      service("urgencias", "Urgencias", /urgenc|emergenc|guardia/, [200, 9_000]),
      service("limpieza", "Limpieza", /limpieza|profilaxis|detartraje|sarro|higiene/, [400, 9_000]),
      service("arreglo", "Arreglo de caries", /caries|resina|restauraci|obturaci|empaste/, [400, 15_000], null),
      service("extraccion", "Extracción", /extracci|exodoncia/, [200, 20_000]),
      service("muela-de-juicio", "Muela de juicio", /juicio|tercer(?:os)? molar|cordal/, [1_000, 45_000], /juicio/),
      service("conducto", "Tratamiento de conducto", /conducto|endodon/, [1_000, 40_000]),
      service("corona", "Corona", /corona/, [4_000, 70_000], null),
      service("implante", "Implantes", /implant/, [10_000, 150_000]),
      service("brackets", "Brackets y ortodoncia", /bracket|ortodon/, [1_000, 90_000]),
      service("alineadores", "Alineadores invisibles", /alineador|invisalign|ortodoncia invisible/, [15_000, 250_000]),
      service("blanqueamiento", "Blanqueamiento", /blanque/, [1_000, 40_000]),
      service("carillas", "Carillas", /carilla/, [2_000, 60_000]),
      service("protesis", "Prótesis", /protesis|dentadura|parcial(?:es)? acrilic/, [2_000, 120_000]),
      service("ninos", "Odontopediatría", /odontopediatr|ninos|infantil|pediatr/, [500, 12_000]),
      service("placa", "Placa para bruxismo", /bruxismo|placa/, [1_500, 25_000], /bruxismo/),
      service("panoramica", "Radiografía panorámica", /panoramic|ortopantomo/, [300, 6_000], null),
      service("plan", "Plan o cuota mensual", /plan|mensual|afiliad|socio|cuota/, [150, 8_000], null),
    ],
  },
  {
    key: "ferreterias",
    type: "hardware_store",
    keyword: null,
    accept: null,
    reject: /\b(veterinari\w*|supermercado|farmacia|restaurante|panaderia)\b/,
    services: [
      service("llaves", "Copia de llaves", /llave|cerraj/, null, /llaves|cerraj/),
      service("pintureria", "Pinturería", /pintur/),
      service("sanitaria", "Sanitaria", /sanitari|griferia|canos/, null, /sanitari/),
      service("electricidad", "Electricidad", /electri/),
      service("barraca", "Materiales de construcción", /barraca|materiales|construcci|portland|cemento/, null, /barraca|materiales|construcci/),
      service("herramientas", "Alquiler de herramientas", /alquiler de (?:herramienta|maquina)/),
      service("envio", "Envío a domicilio", /envio|delivery|domicilio/, null, null),
      service("compra-online", "Compra por la web", /carrito|compra online|tienda online|comprar online/, null, null),
    ],
  },
  {
    key: "farmacias",
    type: "pharmacy",
    keyword: null,
    accept: null,
    reject: /\b(veterinari\w*|cannabis|supermercado)\b/,
    services: [
      service("envio", "Envío a domicilio", /envio|delivery|domicilio/, null, null),
      service("compra-online", "Compra por la web", /carrito|compra online|tienda online|comprar online/, null, null),
      service("homeopatia", "Homeopatía", /homeopat/),
      service("formulas", "Fórmulas magistrales", /formulas? magistral|preparados? magistral|recetas? magistral/),
      service("perfumeria", "Perfumería", /perfumeria/),
      service("inyectables", "Inyectables", /inyectable|inyeccion/, null, null),
      service("presion", "Toma de presión", /presion arterial|toma de presion/, null, null),
    ],
  },
  {
    key: "veterinarias",
    type: "veterinary_care",
    keyword: null,
    accept: null,
    reject: /\b(facultad|agro ?insumos|colegio)\b/,
    services: [
      service("urgencias", "Urgencias", /urgenc|emergenc|\b24 ?h/),
      service("domicilio", "Consulta a domicilio", /domicilio/),
      service("consulta", "Consulta", /consulta/, [300, 6_000], null),
      service("castracion", "Castración", /castraci|esterilizaci/, [800, 20_000], null),
      service("vacunas", "Vacunas", /vacuna/, [300, 5_000], null),
      service("cirugia", "Cirugía", /cirug|quirurg/, null, null),
      service("internacion", "Internación", /internaci/, null, null),
      service("peluqueria", "Peluquería y baño", /peluqueria|grooming|bano/, [300, 6_000], /peluqueria|grooming/),
      service("imagenes", "Ecografía o rayos X", /ecograf|radiograf|rayos/, [500, 10_000], null),
      service("exoticos", "Animales exóticos", /exotic|conejo|aves|reptil/, null, /exotic/),
    ],
  },
  {
    key: "gomerias",
    type: null,
    keyword: "gomería",
    accept: /gomeri|neumatic|cubierta|llanta|tire|goma|alineaci/,
    reject: /\b(goma eva|estacion de servicio|burlete)\b/,
    services: [
      service("24-horas", "Atiende las 24 horas", /\b24 ?(?:h\w*|7)\b/),
      service("movil", "Gomería móvil", /movil|domicilio|auxilio/),
      service("alineacion", "Alineación y balanceo", /alineaci|balance/, [300, 8_000]),
      service("neumaticos", "Venta de neumáticos", /neumatic|cubierta/),
      service("motos", "Motos", /\bmotos?\b/),
      service("camiones", "Camiones", /camion/),
      service("mecanica", "Mecánica ligera", /mecanic|frenos|tren delantero|aceite/, null, /mecanic|frenos/),
    ],
  },
  {
    key: "cerrajerias",
    type: "locksmith",
    keyword: null,
    accept: null,
    reject: /\b(veterinari\w*|farmacia)\b/,
    services: [
      service("24-horas", "Atiende las 24 horas", /\b24 ?(?:h\w*|7)\b/),
      service("domicilio", "Va a domicilio", /domicilio|urgenc|movil/),
      service("autos", "Llaves y aperturas de autos", /\bautos?\b|automot|vehicul|\bcar\b/),
      service("copias", "Copia de llaves", /copia|duplicado/),
      service("cajas-fuertes", "Cajas fuertes", /caja|cofre/, null, /cajas? fuerte|cofre/),
      service("cerraduras", "Cerraduras de seguridad", /cerradura/),
    ],
  },
  {
    key: "opticas",
    type: null,
    keyword: "óptica",
    accept: /optic|lente|vision|oftalm/,
    reject: /\b(fibra|laboratorio|fotograf\w*|centro medico)\b/,
    services: [
      service("contacto", "Lentes de contacto", /lentes? de contacto|contactolog/),
      service("receta", "Lentes con receta", /receta|graduad|multifocal|bifocal/, null, null),
      service("sol", "Lentes de sol", /lentes? de sol|anteojos? de sol/, null, null),
      service("examen", "Examen de la vista", /examen|consulta oftalm|refraccion|control visual/, null, null),
      service("compra-online", "Compra por la web", /carrito|compra online|tienda online|comprar online/, null, null),
      service("convenios", "Convenios", /convenio|mutualista|bps|fonasa/, null, null),
    ],
  },
  {
    key: "gimnasios",
    type: "gym",
    keyword: null,
    accept: null,
    reject: /\b(plaza de deportes|liceo|escuela|estadio|saludable al aire|estacion saludable)\b/,
    services: [
      service("cuota", "Cuota mensual", /mensual|cuota|pase|plan|mes/, [500, 9_000], null),
      service("musculacion", "Musculación", /musculaci|pesas|fitness/),
      service("crossfit", "CrossFit y funcional", /cross ?fit|funcional|box/),
      service("pilates", "Pilates", /pilates/),
      service("yoga", "Yoga", /yoga/),
      service("piscina", "Piscina", /piscina|natacion|aqua/),
      service("artes-marciales", "Artes marciales y boxeo", /boxeo|kick|karate|judo|jiu|muay|taekwondo|artes marciales|mma/),
      service("spinning", "Spinning", /spinning|ciclismo indoor/),
    ],
  },
];

export const rubroOf = (key: string): Rubro | null => RUBROS.find(rubro => rubro.key === key) ?? null;
