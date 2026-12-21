// Qué pieza es un aviso de repuesto, leído de su título: «PUERTA DELANTERA IZQUIERDA», «Faro Niebla
// X50 Izquierdo», «Modulo Abs Peugeot 307». La taxonomía salió de títulos reales de las cuatro fuentes
// (21/12/2026) y es la que filtra /repuestos-de-autos-uruguay.
//
// Precisión sobre recall. En estos títulos la pieza va primero y el resto dice a qué pertenece
// («CERRADURA PUERTA DELANTERA»), así que gana la que aparece ANTES y, a igual lugar, la más larga
// («motor limpia» sobre «motor»). Lo que sólo sostiene, tapa o adorna otra pieza (soporte, moldura,
// espuma) no es esa pieza: queda sin `piece`, en el sistema de lo que nombra.
import { fold } from "../autos/normalize";

export type PartSystem =
  | "carroceria" | "iluminacion" | "vidrios" | "motor" | "transmision" | "suspension"
  | "frenos" | "electricidad" | "climatizacion" | "interior" | "ruedas" | "otros";
export type PartSide = "izquierdo" | "derecho";
export type PartPosition = "delantero" | "trasero";

export interface PartClass {
  piece: string | null;
  system: PartSystem;
  side: PartSide | null;
  position: PartPosition | null;
}

export const PART_SYSTEMS: ReadonlyArray<{ slug: PartSystem; label: string }> = [
  { slug: "carroceria", label: "Carrocería" },
  { slug: "iluminacion", label: "Faros y luces" },
  { slug: "vidrios", label: "Vidrios y espejos" },
  { slug: "motor", label: "Motor y escape" },
  { slug: "transmision", label: "Caja y embrague" },
  { slug: "suspension", label: "Suspensión y dirección" },
  { slug: "frenos", label: "Frenos" },
  { slug: "electricidad", label: "Electricidad y electrónica" },
  { slug: "climatizacion", label: "Refrigeración y aire" },
  { slug: "interior", label: "Interior y seguridad" },
  { slug: "ruedas", label: "Llantas y ruedas" },
  { slug: "otros", label: "Otros" },
];

export interface PartPiece {
  slug: string;
  label: string;
  system: PartSystem;
}

interface PieceRule extends PartPiece {
  /** Sobre el título sin tildes y en minúsculas; siempre a palabra entera. */
  match: string;
}

const RULES: readonly PieceRule[] = [
  // Carrocería
  { slug: "paragolpes", label: "Paragolpes", system: "carroceria", match: "paragolpes?|parachoques?" },
  { slug: "guardabarros", label: "Guardabarros", system: "carroceria", match: "guardabarros?|guarda barros?" },
  { slug: "capot", label: "Capot", system: "carroceria", match: "capot|capo" },
  { slug: "puerta", label: "Puerta", system: "carroceria", match: "puertas?" },
  { slug: "porton", label: "Portón o tapa de baúl", system: "carroceria", match: "porton|tapa (?:de )?(?:baul|valija|trasera)|tapa (?:del )?baul" },
  { slug: "parrilla-frontal", label: "Parrilla o careta", system: "carroceria", match: "careta|parrilla frontal|parrilla|grilla" },
  { slug: "frente-porta-radiador", label: "Frente o panel frontal", system: "carroceria", match: "panel (?:frontal|porta ?radiador)|frente (?:completo|interior)|portaradiador" },
  { slug: "techo", label: "Techo", system: "carroceria", match: "techo(?: solar)?" },
  { slug: "lateral", label: "Lateral o zócalo", system: "carroceria", match: "lateral|zocalo" },
  { slug: "manija", label: "Manija", system: "carroceria", match: "manijas?|manilla" },
  { slug: "cerradura", label: "Cerradura", system: "carroceria", match: "cerraduras?|cierre (?:de )?(?:puerta|capot|porton|baul)" },
  { slug: "bisagra", label: "Bisagra", system: "carroceria", match: "bisagras?" },
  { slug: "rejilla-torpedo", label: "Rejilla de torpedo", system: "carroceria", match: "rejilla (?:de )?torpedo|torpedo" },

  // Faros y luces
  { slug: "faro-antiniebla", label: "Faro antiniebla", system: "iluminacion", match: "far(?:o|ol)e?s? (?:de |anti ?)?(?:niebla|camineros?)|(?:faro |farol )?antinieblas?" },
  { slug: "farol-trasero", label: "Farol trasero", system: "iluminacion", match: "far(?:o|ol)e?s? tras(?:ero)?s?|faro stop|stop trasero|calavera" },
  { slug: "faro-delantero", label: "Faro delantero u óptica", system: "iluminacion", match: "far(?:o|ol)e?s? delant(?:ero)?s?|semi ?opticas?|opticas?|faro principal" },
  { slug: "senalero", label: "Señalero", system: "iluminacion", match: "senaler[oa]s?|guinada" },
  { slug: "tercera-luz", label: "Tercera luz de freno", system: "iluminacion", match: "(?:tercera|3ra|tercer) (?:luz|stop)|faro freno" },
  { slug: "faro", label: "Faro (sin especificar)", system: "iluminacion", match: "far(?:o|ol)(?:es|s)?" },

  // Vidrios y espejos
  { slug: "espejo", label: "Espejo", system: "vidrios", match: "espejos?|retrovisor(?:es)?" },
  { slug: "levantavidrios", label: "Levantavidrios", system: "vidrios", match: "alza ?(?:cristal|vidrio)(?:es|s)?|levanta ?(?:cristal|vidrio)(?:es|s)?|maquina (?:de )?(?:alza|levanta) ?(?:cristal|vidrio)(?:es|s)?|elevalunas" },
  { slug: "parabrisas", label: "Parabrisas", system: "vidrios", match: "parabrisas?" },
  { slug: "vidrio", label: "Vidrio o luneta", system: "vidrios", match: "vidrios?|cristal(?:es)?|luneta|ventilete" },

  // Motor
  { slug: "motor-completo", label: "Motor completo o block", system: "motor", match: "motor (?:completo|parcial|semi ?completo|nafta|diesel|usado|entero)|block|bloque (?:de )?motor|semi ?motor" },
  { slug: "tapa-cilindros", label: "Tapa de cilindros", system: "motor", match: "tapa (?:de )?cilindros?|culata" },
  { slug: "turbo", label: "Turbo", system: "motor", match: "turbo ?compresor|turbina|turbo" },
  { slug: "inyector", label: "Inyector", system: "motor", match: "inyector(?:es)?|porta ?inyector|rampa (?:de )?inyec\\w*" },
  { slug: "bomba-inyectora", label: "Bomba inyectora", system: "motor", match: "bomba (?:de )?inyec\\w*" },
  { slug: "bomba-combustible", label: "Bomba de combustible", system: "motor", match: "bomba (?:de )?(?:combustible|nafta|gasoil|gas oil)" },
  { slug: "bomba-aceite", label: "Bomba de aceite", system: "motor", match: "bomba (?:de )?aceite" },
  { slug: "carter", label: "Cárter", system: "motor", match: "carter" },
  { slug: "ciguenal", label: "Cigüeñal", system: "motor", match: "cigue[nñ]al" },
  { slug: "arbol-levas", label: "Árbol de levas", system: "motor", match: "arbol (?:de )?levas" },
  { slug: "multiple", label: "Múltiple", system: "motor", match: "multiple(?: (?:de )?(?:admision|escape))?" },
  { slug: "distribucion", label: "Distribución", system: "motor", match: "(?:kit |correa |cadena )(?:de )?distribucion|distribucion" },
  { slug: "tensor", label: "Tensor o correa", system: "motor", match: "tensor(?: correa)?|correa" },
  { slug: "carburador", label: "Carburador", system: "motor", match: "carburador" },
  { slug: "cuerpo-mariposa", label: "Cuerpo de mariposa", system: "motor", match: "cuerpo (?:de )?(?:mariposa|aceleracion)|caja mariposa" },
  { slug: "escape", label: "Escape o catalizador", system: "motor", match: "cano (?:de )?escape|escape|silenciador|cataliza\\w*" },
  { slug: "volante-motor", label: "Volante de motor", system: "motor", match: "volante (?:de )?motor|volante bimasa" },
  { slug: "caudalimetro", label: "Caudalímetro", system: "motor", match: "caudalimetro|sensor maf|debimetro" },
  { slug: "intercooler", label: "Intercooler", system: "motor", match: "inter ?cooler" },
  { slug: "tanque", label: "Tanque de combustible", system: "motor", match: "tanque(?: (?:de )?(?:combustible|nafta))?" },

  // Caja y embrague
  { slug: "caja-de-cambios", label: "Caja de cambios", system: "transmision", match: "caja (?:de )?(?:cambios?|velocidad(?:es)?|automatica|manual)" },
  { slug: "embrague", label: "Embrague", system: "transmision", match: "(?:kit |disco |plato |placa |prensa |bombin |bomba )?(?:de )?embrague" },
  { slug: "palier", label: "Diferencial o transferencia", system: "transmision", match: "diferencial|transferencia|cardan" },
  { slug: "semieje", label: "Semieje u homocinética", system: "transmision", match: "semi ?ejes?|homocinetic[ao]s?|palier" },
  { slug: "palanca-cambios", label: "Palanca de cambios", system: "transmision", match: "palanca (?:de )?cambios?|selectora" },

  // Suspensión y dirección
  { slug: "amortiguador", label: "Amortiguador", system: "suspension", match: "amortiguador(?:es)?" },
  { slug: "espiral", label: "Espiral o elástico", system: "suspension", match: "espiral(?:es)?|elasticos?" },
  { slug: "parrilla-suspension", label: "Parrilla de suspensión", system: "suspension", match: "parrilla (?:de )?suspension|bandeja(?: (?:de )?suspension)?|brazo (?:de )?suspension" },
  { slug: "cremallera", label: "Cremallera de dirección", system: "suspension", match: "cremallera|caja (?:de )?direccion" },
  { slug: "bomba-direccion", label: "Bomba de dirección", system: "suspension", match: "bomba (?:de )?(?:direccion|hidraulica)" },
  { slug: "columna-direccion", label: "Columna de dirección", system: "suspension", match: "columna (?:de )?direccion" },
  { slug: "puente", label: "Puente o eje", system: "suspension", match: "puente(?: (?:delantero|trasero))?|eje (?:delantero|trasero)|cuna (?:de )?motor" },
  { slug: "punta-de-eje", label: "Punta de eje, maza o araña", system: "suspension", match: "puntas? (?:de )?eje|maza|mangueta|arana|portamaza" },
  { slug: "extremo", label: "Rótula o extremo", system: "suspension", match: "rotulas?|extremos?(?: (?:de )?direccion)?|bieletas?|precap" },
  { slug: "barra-estabilizadora", label: "Barra estabilizadora", system: "suspension", match: "barra estabilizadora|estabilizadora" },

  // Frenos
  { slug: "modulo-abs", label: "Módulo ABS", system: "frenos", match: "(?:modulo|centralita|bomba|unidad|sensor)?(?: de)? ?abs" },
  { slug: "disco-de-freno", label: "Disco de freno", system: "frenos", match: "discos? (?:de )?frenos?" },
  { slug: "pastillas", label: "Pastillas o cintas de freno", system: "frenos", match: "pastillas?(?: (?:de )?frenos?)?|cintas? (?:de )?frenos?|zapatas?" },
  { slug: "caliper", label: "Cáliper o mordaza", system: "frenos", match: "calipers?|mordazas?|pinza (?:de )?freno" },
  { slug: "servofreno", label: "Servofreno", system: "frenos", match: "servo ?freno|servo" },
  { slug: "bomba-freno", label: "Bomba de freno", system: "frenos", match: "bomba (?:de )?freno|cilindro (?:de )?(?:freno|rueda)" },
  { slug: "tambor", label: "Tambor de freno", system: "frenos", match: "tambor(?: (?:de )?freno)?|campana (?:de )?freno" },

  // Electricidad
  { slug: "alternador", label: "Alternador", system: "electricidad", match: "alternador" },
  { slug: "motor-de-arranque", label: "Motor de arranque", system: "electricidad", match: "burro (?:de )?arranque|motor (?:de )?arranque|arranque" },
  { slug: "computadora", label: "Computadora o módulo de motor", system: "electricidad", match: "centralita(?: (?:de )?motor(?: uce)?)?|computadora|ecu|uce|modulo (?:uch|bsi|bsm|motor|inyeccion|electronico|confort)|bsi" },
  { slug: "caja-fusibles", label: "Caja de fusibles", system: "electricidad", match: "caja (?:de )?(?:reles?|fusibles?|fusilera)(?: ?/ ?fusibles?)?|fusilera" },
  { slug: "motor-limpiaparabrisas", label: "Motor o mecanismo limpiaparabrisas", system: "electricidad", match: "(?:motor|maquina|mecanismo|varillaje) (?:de )?limpia ?(?:parabrisas?|luneta|delantero|trasero)?" },
  { slug: "bobina", label: "Bobina de encendido", system: "electricidad", match: "bobina(?:s)?(?: (?:de )?encendido)?" },
  { slug: "llave-de-luces", label: "Llave de luces o comando", system: "electricidad", match: "llave (?:de )?(?:luces|limpia\\w*|multifuncion)|tecla|comando(?:s)?|mando" },
  { slug: "sensor", label: "Sensor", system: "electricidad", match: "sensor(?:es)?|sonda lambda|radar" },
  { slug: "instalacion", label: "Instalación eléctrica", system: "electricidad", match: "instalacion(?: electrica)?|ramal|cableado" },
  { slug: "escobilla", label: "Escobilla limpiaparabrisas", system: "electricidad", match: "escobillas?" },
  { slug: "bocina", label: "Bocina", system: "electricidad", match: "bocinas?" },
  { slug: "bateria", label: "Batería", system: "electricidad", match: "bateria" },

  // Refrigeración y aire
  { slug: "radiador-calefaccion", label: "Radiador de calefacción", system: "climatizacion", match: "radiador (?:de )?calefac\\w*|calefactor|calefaccion" },
  { slug: "condensador", label: "Condensador de aire", system: "climatizacion", match: "condensador|radiador (?:de )?aire acondicionado" },
  { slug: "radiador", label: "Radiador", system: "climatizacion", match: "radiador(?:es)?" },
  { slug: "electroventilador", label: "Electroventilador", system: "climatizacion", match: "electro ?ventilador(?:es)?|viscoso|paleta electroventilador|ventilador" },
  { slug: "compresor-aire", label: "Compresor de aire acondicionado", system: "climatizacion", match: "compresor(?: (?:de )?(?:aire|a/?c)(?: acondicionado)?)?" },
  { slug: "evaporador", label: "Evaporador", system: "climatizacion", match: "evaporador(?:es)?" },
  { slug: "forzador", label: "Forzador de calefacción", system: "climatizacion", match: "forzador|motor (?:de )?calefac\\w*|resistencia (?:de )?calefac\\w*" },
  { slug: "bomba-de-agua", label: "Bomba de agua", system: "climatizacion", match: "bomba (?:de )?agua" },
  { slug: "deposito-agua", label: "Depósito de agua", system: "climatizacion", match: "(?:deposito|tacho|vaso|bidon) (?:de |aux\\w* )?(?:agua|expansion|recuperador|radiador)|deposito auxiliar" },
  { slug: "termostato", label: "Termostato", system: "climatizacion", match: "termostato|porta ?termostato" },

  // Interior y seguridad
  { slug: "tablero-completo", label: "Tablero completo", system: "interior", match: "tablero puerta a puerta|torpedo completo|plancha (?:de )?(?:abordo|tablero)" },
  { slug: "tablero-instrumentos", label: "Tablero de instrumentos", system: "interior", match: "tablero (?:de )?instrumentos|cuadro (?:de )?instrumentos|velocimetro|tablero" },
  { slug: "airbag", label: "Airbag", system: "interior", match: "air ?bags?" },
  { slug: "cinturon", label: "Cinturón de seguridad", system: "interior", match: "cinturon(?:es)?(?: \\w+)?|pretensor" },
  { slug: "asiento", label: "Asiento", system: "interior", match: "asientos?|butacas?" },
  { slug: "tapizado", label: "Tapizado", system: "interior", match: "tapizados?|paneles? (?:de )?puerta" },
  { slug: "volante", label: "Volante", system: "interior", match: "volante(?: (?:de )?direccion)?" },
  { slug: "parasol", label: "Parasol", system: "interior", match: "parasol(?:es)?" },
  { slug: "guantera", label: "Guantera", system: "interior", match: "guantera" },
  { slug: "consola", label: "Consola", system: "interior", match: "consola" },
  { slug: "radio", label: "Radio o pantalla", system: "interior", match: "radio|estereo|pantalla|autorradio" },
  { slug: "pedalera", label: "Pedal o pedalera", system: "interior", match: "pedalera|pedal(?:es)?" },

  // Ruedas
  { slug: "llantas", label: "Llantas", system: "ruedas", match: "(?:juego (?:de )?)?llantas?" },
  { slug: "cubierta", label: "Cubiertas", system: "ruedas", match: "cubiertas?|neumaticos?" },
  { slug: "taza", label: "Tazas de rueda", system: "ruedas", match: "tazas?(?: (?:de )?rueda)?" },
];

export const PART_PIECES: readonly PartPiece[] = RULES.map(({ slug, label, system }) => ({ slug, label, system }));

/**
 * Lo que acompaña a una pieza sin serlo. Si es lo primero que nombra el título, el aviso no es la pieza
 * que viene después: vale sólo su sistema.
 */
const ACCESSORY = /(?<![a-z0-9])(?:soportes?|molduras?|espumas?|refuerzos?|guias?|base|tapa(?! (?:de(?:l)? )?(?:baul|valija|trasera|cilindros?))|tapon|tapas|burletes?|juntas?|reten(?:es)?|porta(?: ?\w+)?|mangueras?|canos?|cables?|bujes?|tornillos?|tuercas?|clips?|ganchos?|protector(?:es)?|cubre\w*|marco|deflector(?:es)?|aro|limitador|platina|polea|brazo limpia\w*|repuestos?|kit|leva|pipa|regulador|motor regula\w*|interruptor(?:es)?|esparragos?|engranajes?|ductos?|caballete|resistencia(?! (?:de )?calefac)|cinta(?! (?:de )?freno)|logo|insignia|emblema|baguetas?|spoiler|aleron|lampara|juego de (?:molduras|juntas))(?![a-z0-9])/;

const compiled = RULES.map(rule => ({ rule, pattern: new RegExp(`(?<![a-z0-9])(?:${rule.match})(?![a-z0-9])`) }));

const LEFT = /(?<![a-z0-9])(?:izq(?:uierd[oa]s?)?|lh|conductor)(?![a-z0-9])/;
const RIGHT = /(?<![a-z0-9])(?:der(?:ech[oa]s?)?|rh|acompanante)(?![a-z0-9])/;
const FRONT = /(?<![a-z0-9])(?:del(?:ant(?:er[oa]s?)?|t)|del\.)(?![a-z0-9])/;
const REAR = /(?<![a-z0-9])(?:tras(?:er[oa]s?)?|tra\.)(?![a-z0-9])/;

/** `hint`: el sistema según el rubro de la propia tienda, para los títulos que la taxonomía no reconoce. */
export function classifyPart(title: string, hint: PartSystem | null = null): PartClass {
  const text = fold(title).replace(/\s+/g, " ").trim();
  let best: { rule: PieceRule; index: number; length: number } | null = null;
  for (const { rule, pattern } of compiled) {
    const match = pattern.exec(text);
    if (!match) continue;
    const length = match[0].trim().length;
    const index = match.index + (match[0].length - match[0].trimStart().length);
    if (!best || index < best.index || (index === best.index && length > best.length)) best = { rule, index, length };
  }
  const accessory = ACCESSORY.exec(text);
  const isAccessory = accessory !== null && (!best || accessory.index < best.index);
  const left = LEFT.test(text);
  const right = RIGHT.test(text);
  const front = FRONT.test(text);
  const rear = REAR.test(text);
  let system: PartSystem = best?.rule.system ?? hint ?? "otros";
  // «SOPORTE MOTOR»: «motor» a secas no es una pieza (sería un motor completo), pero sí dice el sistema.
  if (!best && !hint && /(?<![a-z0-9])motor(?![a-z0-9])/.test(text)) system = "motor";
  return {
    piece: best && !isAccessory ? best.rule.slug : null,
    system,
    side: left === right ? null : left ? "izquierdo" : "derecho",
    position: front === rear ? null : front ? "delantero" : "trasero",
  };
}
