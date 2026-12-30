// Los rubros del directorio de negocios. Sumar uno es una entrada acá y otra en
// app/utils/negociosRubros.ts (la paridad la vigila app/tests/unit/negociosRubrosParity.test.ts).
//
// `searches`: lo que se le pregunta a Google. Va por palabra y no por tipo: a la mayoría de los negocios Google no
// les puso el tipo (medido el 27/12/2026: «dentista» trae todos los `dentist` y entre 1,9 y 2,7 veces más; «ferretería»
// y «gimnasio», hasta 3 y 4). Una palabra trae también vecinos de otra cosa, así que entra el que tiene el `type` del
// rubro o lo dice en el NOMBRE (`accept`), y nunca el que dice `reject`. Los dos se prueban en minúsculas y sin tildes.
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
export interface RubroSearch {
  keyword?: string;
  type?: string;
}
export interface Rubro {
  key: string;
  searches: readonly RubroSearch[];
  type: string | null;
  /** Con uno de estos tipos de Google es otro rubro, diga lo que diga el nombre. */
  notTypes?: readonly string[];
  accept: RegExp;
  reject: RegExp | null;
  services: readonly RubroService[];
}

/** Lo que un nombre dice cuando la palabra del rubro es un apellido o un adorno: «Iglesia Visión de Futuro», «Bar Las Llaves». */
export const OTHER_TRADE =
  /\b(?:iglesia|ministerio|inmobiliaria|propiedades|abogad[oa]s?|escribania|hotel|hostel|bar|restaurante?|parrillada|pizzeria|cafeteria|lava|lavadero|lavanderia)\b/;

const service = (key: string, label: string, proof: RegExp, band: RubroService["band"] = null, name: RegExp | null = proof): RubroService => ({ key, label, name, proof, band });

export const RUBROS: readonly Rubro[] = [
  {
    key: "dentistas",
    // «Clínica dental» suma otra quinta parte de los que «dentista» no trae.
    searches: [{ keyword: "dentista" }, { keyword: "clínica dental" }],
    type: "dentist",
    accept: /odont|\bdent(?!ro\b)|dent\b|dental|endodon|periodon|maxilofacial|implantolog|\bbrackets|smile|sonris|sorri|caries|\bbucal|rehabilitacion oral/,
    // «Clínica Odontología Cavalleri - Dental, Health & Beauty» es un consultorio; «Beauty Point» no.
    reject: /^(?!.*(?:odonto|dentist|clinica dental|consultorio)).*\b(?:beauty|peluqueria|unas|spa|laboratorio dental|deposito dental|insumos)\b|\b(?:veterinari\w*|facultad|universidad|asociacion|jardin)\b/,
    services: [
      service("consulta", "Consulta", /\bconsultas?\b|valoracion|diagnostico|evaluacion/, [300, 6_000], null),
      service("urgencias", "Urgencias", /urgenc|emergenc|de guardia/, [200, 9_000]),
      service("limpieza", "Limpieza", /limpieza|profilaxis|detartraje|sarro|higiene/, [400, 9_000]),
      service("arreglo", "Arreglo de caries", /caries|resina|restauraci|obturaci|empaste/, [400, 15_000], null),
      service("extraccion", "Extracción", /(?:extraccion(?:es)?|exodoncias?)\b(?! (?:quirurgicas? )?(?:de (?:la |las |una )?)?(?:muelas? del? juicio|tercer|cordal))/, [200, 20_000]),
      service("muela-de-juicio", "Muela de juicio", /juicio|tercer(?:os)? molar|cordal/, [1_000, 45_000], /juicio/),
      service("conducto", "Tratamiento de conducto", /conducto|endodon/, [1_000, 40_000]),
      service("corona", "Corona", /corona/, [4_000, 70_000], null),
      service("implante", "Implantes", /implant/, [10_000, 150_000]),
      service("brackets", "Brackets y ortodoncia", /bracket|ortodon(?!cia invisible)/, [1_000, 90_000]),
      service("alineadores", "Alineadores invisibles", /alineador|invisalign|ortodoncia invisible/, [15_000, 250_000]),
      service("blanqueamiento", "Blanqueamiento", /blanque/, [1_000, 40_000]),
      service("carillas", "Carillas", /carilla/, [2_000, 60_000]),
      service("protesis", "Prótesis", /protesis|dentadura|parcial(?:es)? acrilic/, [2_000, 120_000]),
      service("ninos", "Odontopediatría", /\bninos\b|infantil|pediatr/, [500, 12_000]),
      service("placa", "Placa para bruxismo", /bruxismo|\bplacas? (?:de |para )?(?:descanso|miorrelajante|oclusal|relajacion|mordida)/, [1_500, 25_000], /bruxismo/),
      service("panoramica", "Radiografía panorámica", /panoramic|ortopantomo/, [300, 6_000], null),
      service("plan", "Plan o cuota mensual", /\bplan(?:es)?\b(?! de (?:tratamiento|pago|trabajo|\d))|\bmensual|\bafiliad|\bsocios?\b|\bcuota (?:mensual|social|habitual)/, [150, 8_000], null),
    ],
  },
  {
    key: "ferreterias",
    searches: [{ keyword: "ferretería" }],
    type: "hardware_store",
    accept: /ferret|\bferre(?![iry]|s\b)|tornill|bulon|herramient|\bbarraca\b(?! de lanas)|sanitaria/,
    reject: /\b(veterinari\w*|supermercado|farmacia|restaurante|panaderia)\b/,
    services: [
      service("llaves", "Copia de llaves", /(?:copias?|duplicados?) de (?:la |las |tu |tus )?llave|llaves en el acto|cerraj/, null, /\bllaves\b|cerraj/),
      service("pintureria", "Pinturería", /pintur/),
      service("sanitaria", "Sanitaria", /sanitari|griferia|\bcanos\b/, null, /sanitari/),
      service("electricidad", "Electricidad", /electricidad|(?:materiales|articulos) electric/, null, /electri/),
      service("barraca", "Materiales de construcción", /barraca|materiales|construcci|portland|cemento/, null, /barraca|materiales|construcci/),
      service("herramientas", "Alquiler de herramientas", /alquiler de (?:herramienta|maquina)/),
      service("envio", "Envío a domicilio", /\benvios?\b|delivery|a domicilio/, null, null),
      service("compra-online", "Compra por la web", /carrito|compra online|tienda online|comprar online/, null, null),
    ],
  },
  {
    key: "farmacias",
    searches: [{ keyword: "farmacia" }],
    type: "pharmacy",
    accept: /farmac|\bbotica\b|\bfarma/,
    reject: /\b(veterinari\w*|cannabis|supermercado)\b/,
    services: [
      service("envio", "Envío a domicilio", /\benvios?\b|delivery|a domicilio/, null, null),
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
    searches: [{ keyword: "veterinaria" }],
    type: "veterinary_care",
    accept: /veterin|\bvet\b|(?:clinica|hospital|urgencias?|emergencias?|centro medico) (?:de )?animal/,
    reject: /\b(facultad|agro ?insumos|colegio)\b/,
    services: [
      service("urgencias", "Urgencias", /urgenc|emergenc|(?<!\b(?:en|de|ruta) )\b24 ?(?:h(?:s|rs|oras?)?\b|[/x]? ?7\b)/),
      service("domicilio", "Consulta a domicilio", /a domicilio/),
      service("consulta", "Consulta", /\bconsultas?\b/, [300, 6_000], null),
      service("castracion", "Castración", /castraci|esterilizaci/, [800, 20_000], null),
      service("vacunas", "Vacunas", /vacuna/, [300, 5_000], null),
      service("cirugia", "Cirugía", /cirug|quirurg/, null, null),
      service("internacion", "Internación", /internaci/, null, null),
      service("peluqueria", "Peluquería y baño", /peluqueria|grooming|\bbanos?\b/, [300, 6_000], /peluqueria|grooming/),
      service("imagenes", "Ecografía o rayos X", /ecograf|radiograf|rayos/, [500, 10_000], null),
      service("exoticos", "Animales exóticos", /exotic|conejo|\baves\b|reptil/, null, /exotic/),
    ],
  },
  {
    key: "gomerias",
    searches: [{ keyword: "gomería" }],
    type: null,
    accept: /\bgomeri|neumatic|\bcubiertas?\b|\bllantas?\b|\btires?\b|\bgomas?\b|\balineaci/,
    reject: /\b(?:goma eva|espuma|estacion de servicio|burletes?|techos?)\b/,
    services: [
      service("24-horas", "Atiende las 24 horas", /(?<!\b(?:en|de|ruta) )\b24 ?(?:h(?:s|rs|oras?)?\b|[/x]? ?7\b)/),
      service("movil", "Gomería móvil", /\bmovil\b|a domicilio|\bauxilio\b/),
      service("alineacion", "Alineación y balanceo", /alineaci|balance/, [300, 8_000]),
      service("neumaticos", "Venta de neumáticos", /neumatic|cubierta/),
      service("motos", "Motos", /\bmotos?\b/),
      service("camiones", "Camiones", /camion/),
      service("mecanica", "Mecánica ligera", /mecanic|frenos|tren delantero|aceite/, null, /mecanic|frenos/),
    ],
  },
  {
    key: "cerrajerias",
    // Son pocas y cada búsqueda trae alguna que la otra no.
    searches: [{ keyword: "cerrajería" }, { type: "locksmith" }],
    type: "locksmith",
    accept: /cerraj|\bllaves\b/,
    reject: /\b(veterinari\w*|farmacia)\b/,
    services: [
      service("24-horas", "Atiende las 24 horas", /(?<!\b(?:en|de|ruta) )\b24 ?(?:h(?:s|rs|oras?)?\b|[/x]? ?7\b)/),
      service("domicilio", "Va a domicilio", /a domicilio|urgenc|\bmovil\b/),
      service("autos", "Llaves y aperturas de autos", /\bautos?\b|automo|vehicul|\bcar\b/),
      service("copias", "Copia de llaves", /copia|duplicado/),
      service("cajas-fuertes", "Cajas fuertes", /cajas? fuerte|cofre/),
      service("cerraduras", "Cerraduras de seguridad", /cerradura/),
    ],
  },
  {
    key: "opticas",
    searches: [{ keyword: "óptica" }],
    type: null,
    accept: /\boptic|\blentes?\b|\bvision\b|oftalm|anteojo/,
    reject: /\bfibra\b|^(?!.*\boptic).*\b(?:laboratorio|fotograf\w*|centro medico|televis\w*|tv)\b/,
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
    searches: [{ keyword: "gimnasio" }],
    type: "gym",
    accept: /gimnasi|\bgim|gym\b|\bgym|fitness|\bfit\b|cross ?(?:fit|box|training)|funcional|pilates|\byoga\b|\bbox(?:eo|ing)?\b|musculacion|entrenamiento|\btraining\b/,
    reject: /\b(plaza de deportes|liceo|escuela|estadio|saludable al aire|estacion saludable)\b/,
    services: [
      service("cuota", "Cuota mensual", /\bmensual|\bcuotas?\b|\bpases?\b|\bplan(?:es)?\b|\bpor mes\b|veces (?:por|a la) semana/, [500, 9_000], null),
      service("musculacion", "Musculación", /musculaci|\bpesas\b/),
      service("crossfit", "CrossFit y funcional", /cross[ -]?fit|funcional/),
      service("pilates", "Pilates", /pilates/),
      service("yoga", "Yoga", /\byoga\b/),
      service("piscina", "Piscina", /piscina|natacion|\baqua/),
      service("artes-marciales", "Artes marciales y boxeo", /\bbox(?:eo|ing)?\b|kick|karate|\bjudo\b|\bjiu\b|\bmuay\b|taekwondo|artes marciales|\bmma\b/),
      service("spinning", "Spinning", /spinning|ciclismo indoor/),
    ],
  },
  {
    key: "peluquerias",
    searches: [{ keyword: "peluquería" }],
    // Google no tiene un tipo para las barberías: les pone éste. La que se llama barbería tiene su rubro.
    type: "hair_care",
    notTypes: ["pet_store", "veterinary_care"],
    accept: /peluquer|\bsalon(?:es)? de belleza\b|estilistas?\b|coiffeur|\bhair\b|\bcabellos?\b|\balisados?\b|\bcolorista/,
    // Las de mascotas, las barberías, las que enseñan y las que venden. «Instituto de Belleza» y «Perfumería y Peluquería» atienden.
    reject:
      /canin|\bcan(?:es)?\b|mascot|\bpets?\b|\bpet ?(?:shop|spa|house|salon|style|care|store)|\bdog(?:s|gy|gies)?\b|veterin|\bvete?\b|groom|\bperr[ou]|\bperritas?\b|felin|cachorr|huellit|\bgat[oa]s?\b|^(?!.*(?:peluquer|unisex)).*\bbarber|^(?!.*(?:belleza|capilar)).*\binstituto\b|^(?!.*peluquer).*\bperfumeria\b|\b(?:escuela|academia|insumos|distribuidora|mayorista|pelucas|suppl(?:y|ies)|mobiliario|productos para)\b/,
    services: [
      service("corte", "Corte", /\bcortes?\b/, [200, 4_000], null),
      service("color", "Color y mechas", /\bcolor(?:acion|imetria|ista)?\b|tintura|\btintes?\b|\bmechas\b|balayage|reflejos/, [500, 18_000], /colorista|colorimetria|balayage/),
      service("alisado", "Alisado", /alisad|keratina|\bbotox capilar/, [800, 20_000]),
      service("peinado", "Peinados y brushing", /peinad|brushing|recogidos?\b/, [300, 9_000], /peinad/),
      service("tratamiento", "Tratamientos capilares", /tratamientos? capilar|nutricion|hidratacion|reparacion capilar/, [300, 9_000], null),
      // Sin tildes «uñas» se escribe como el artículo: en el sitio tiene que decir algo más.
      service("unas", "Uñas", /manicur|pedicur|semipermanente|esmaltad|\bnails?\b|\bunas (?:esculpidas?|acrilicas?|de gel|en gel|gel)\b/, [200, 4_000], /\bunas\b|manicur|pedicur|\bnails?\b/),
      service("depilacion", "Depilación", /depilaci/, [100, 9_000]),
      service("maquillaje", "Maquillaje", /maquilla|make ?up/, [500, 9_000]),
      service("barberia", "Barbería", /barber|\bbarbas?\b/),
      service("ninos", "Niños", /\bninos\b|infantil|\bkids\b/),
      service("domicilio", "Va a domicilio", /a domicilio/),
      service("reserva", "Reserva por la web", /(?:reserv\w*|agend\w*|turnos?|hora) (?:tu (?:hora|turno|lugar|cita) )?(?:online|en linea|por la web|web)\b|agenda online/, null, null),
    ],
  },
  {
    key: "barberias",
    searches: [{ keyword: "barbería" }],
    type: null,
    notTypes: ["pet_store", "veterinary_care"],
    // Barbero, Barberán y Barberá son también apellidos: solos no alcanzan.
    accept: /barber(?:i[ae]s?|ya|s|shops?|king|club|house|studio|men)?\b|\bbarberos\b|\b(?:el|tu|mi|un|the|don) barbero\b/,
    reject:
      /canin|mascot|\bpets?\b|\bpet ?(?:shop|spa|house|salon|style|care|store)|\b(?:escuela|academia|instituto|insumos|distribuidora|mayorista|school|academy|suppl(?:y|ies)|repuestos|automotor\w*|neumaticos?)\b/,
    services: [
      service("corte", "Corte", /\bcortes?\b/, [150, 2_500], null),
      service("barba", "Barba", /\bbarbas?\b/, [100, 2_000], null),
      service("afeitado", "Afeitado a navaja", /afeitad|navaja/, [150, 2_500]),
      service("color", "Color", /\bcolor(?:acion|imetria)?\b|tintura|\btintes?\b|\bmechas\b|platinad/, [300, 9_000], null),
      service("ninos", "Niños", /\bninos\b|infantil|\bkids\b/),
      service("domicilio", "Va a domicilio", /a domicilio/),
      service("reserva", "Reserva por la web", /(?:reserv\w*|agend\w*|turnos?|hora) (?:tu (?:hora|turno|lugar|cita) )?(?:online|en linea|por la web|web)\b|agenda online/, null, null),
    ],
  },
  {
    key: "carnicerias",
    searches: [{ keyword: "carnicería" }],
    type: null,
    // Casi la mitad no se llama carnicería: «Mercado de Carnes Nico», «Abasto Santa Clara», «Good Beef», y Provaca, que es una cadena.
    accept: /carnicer|\bca(?:ri)?niceri|carnes|\bcarne\b|\bcarnic[oa]s?\b|\babasto\b|meat|\bbeef\b|\bprovaca\b/,
    // Sin tildes, «carné de salud» también es carne. Las que cocinan, las que fabrican y las gremiales no venden al mostrador.
    reject:
      /\bcarnes? (?:de (?:salud|conducir|vacunas|asistencia)|salud|basico)\b|^(?!.*carnicer).*(?:burger|hamburgues|smash|\bgrill\b|parrill|steak ?house|restaurant|\bpubs?\b|frigorifico|supermercado|food ?truck|balanzas|maquinari|insumos|curtiembre|vegan|vegetarian)|\b(?:vendedores de carne|instituto nacional|asociacion|veterinari\w*|sin carne)\b/,
    services: [
      service("envio", "Envío a domicilio", /\benvios?\b|delivery|a domicilio/),
      service("compra-online", "Compra por la web", /carrito|compra online|tienda online|comprar online/, null, null),
      service("pollo", "Pollo", /\bpollos?\b|poller|avicol/),
      service("cerdo", "Cerdo", /\bcerdos?\b|porcin|\blechon/),
      service("cordero", "Cordero", /\bcorderos?\b|\bovin[oa]s?\b/),
      service("achuras", "Achuras", /\bachuras?\b|molleja|chinchulin/),
      service("embutidos", "Chorizos y embutidos", /chorizo|embutido|chacinad|morcilla|salchich/),
      service("milanesas", "Milanesas y preparados", /milanesa|hamburguesa|elaborad[oa]s|listos? para (?:cocinar|hornear)/, null, /milanesa|elaborad/),
      service("vacio", "Envasado al vacío", /(?:envasad\w*|cortes?|carnes?) al vacio/),
      service("premium", "Carnes maduradas o de raza", /\bmadurad[oa]s?\b|dry[ -]?aged|\bangus\b|\bhereford\b|\bwagyu\b/),
      service("fiambreria", "Fiambrería y quesos", /fiambre|\bquesos\b/),
      service("almacen", "Almacén o autoservicio", /\balmacen\b(?! de carnes?)|\bprovision(?:es)?\b|auto ?servic|mini ?mercado|mini ?market/),
      service("verduleria", "Frutas y verduras", /verduler|fruter|frutas y verduras/),
      service("parrilla", "Leña y carbón", /\blena\b|\bcarbon\b/, null, null),
    ],
  },
];

export const rubroOf = (key: string): Rubro | null => RUBROS.find(rubro => rubro.key === key) ?? null;
