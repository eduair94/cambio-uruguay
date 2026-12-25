// Qué vende un aviso: una computadora (y de qué tipo), una pieza suelta, varias piezas juntas, o nada
// de este directorio.
//
// El título manda, pero solo no alcanza. Leído el 25/12/2026 sobre el catálogo publicado entero: una de
// cada diez computadoras «de escritorio» de Marketplace era una notebook («Computadora HP», y la
// descripción habla de la batería), «Dell i5 16gb de RAM» salía como una memoria suelta, y un combo de
// teclado y mouse, un champú «all in one» o la reparación de notebooks salían como equipos.
//
// El orden importa y va de lo que descarta a lo que afirma:
//   1. lo que no es una venta de UNA cosa de computación (servicios, compras, lotes, otros rubros);
//   2. el accesorio o la pieza que nombra la máquina a la que va;
//   3. la máquina, por su nombre o por sus partes;
//   4. la pieza suelta y el combo de piezas.
// Lo que queda sin decidir entre notebook y escritorio NO se publica: un tipo adivinado compara el
// aviso con máquinas de otro precio.
import { chipsetOf } from "./chipset";
import { exactCpu, readCpu } from "./cpu";
import { readGpu } from "./gpu";
import type { ComputerKind } from "./types";

export interface KindReading {
  kind: ComputerKind | null;
  reject: string | null;
}

const is = (kind: ComputerKind): KindReading => ({ kind, reject: null });
const no = (reject: string): KindReading => ({ kind: null, reject });
const anyOf = (words: readonly string[]): RegExp => new RegExp(`(?<![a-z0-9])(?:${words.join("|")})(?![a-z0-9])`);

const ML_KIND: Record<string, ComputerKind> = {
  MLU1649: "desktop",
  MLU1652: "notebook",
  MLU407379: "mini-pc",
  MLU443594: "all-in-one",
  MLU1693: "cpu",
  MLU1658: "gpu",
  MLU1694: "ram",
  MLU3582: "ram",
  MLU1672: "storage",
  MLU430802: "storage",
  MLU39130: "storage",
  MLU1692: "motherboard",
  MLU1695: "psu",
};

// ---------------------------------------------------------------------------------------------
// Máquinas

// «notbook», «noteboock», «labtop», «mcbook»: como se escribe en Marketplace.
const NOTEBOOK_WORD = "note?\\s?b[ou]{1,2}c?ks?|la[pb]\\s?-?tops?|laptos|ma?c\\s*book\\w*|mackbook|ultrabook|chromebook|netbooks?";
// Sin «portátil» solo: «PC de torre … por una CONSOLA PORTÁTIL» (Facebook, 23/11/2026).
const PORTABLE = "(?:pc|computadora|computador|compu|ordenador|gamer)\\s+(?:gamer\\s+)?portatil(?:es)?";
/** Líneas y modelos que sólo existen como notebook. Los que también son torre o monitor van acotados. */
const NOTEBOOK_LINES = [
  "note\\s+(?:gamer|hp|lenovo|dell|asus|acer)",
  "mac\\s*air",
  "thinkpad", "ideapad\\w*", "vivobook", "zenbook", "elite\\s?book", "pro\\s?book", "zbook", "omnibook", "galaxy\\s*book", "matebook", "expertbook", "travelmate", "latitude", "vaio",
  "surface\\s*(?:laptop|pro|book)",
  "zephyrus", "rog\\s*(?:strix\\s*(?:g\\s?\\d+|scar)|flow)", "tuf\\s*(?:gaming\\s*)?f[ax]\\d+\\w*", "tuf\\s*(?:gaming\\s*)?(?:dash\\s*)?(?:[fa]\\s?1[4-8]|1[4-7]\\.\\d)", "asus\\s*v1[4-6]",
  "(?<!monitor\\s)acer\\s*nitro(?!\\s*(?:n?50|n60|rx|radeon|arc|monitor|xv|vg|kg))", "nitro\\s*(?:5|v\\d*|an\\d+\\w*)",
  "predator\\s*(?:helios|triton|i[579])", "aspire(?!\\s*(?:tc|xc|x\\d|m\\d|z\\d|c\\d|t\\d))\\s*\\w*", "acer\\s*(?:spin|swift|extensa|1[1457](?!\\s*[\"\\d]))", "swift\\s*[gx135]", "spin\\s*[135]",
  "legion\\s*(?:[579]\\w*|pro|slim|y\\s?\\d+)", "loq", "yoga\\s*(?:slim|\\d+)", "lenovo\\s*(?:[tlxe]\\s?\\d{3}[snp]?|[slv]\\s?1[457]\\d|v1[457]|g[457]\\d{1,2}|b[45]\\d|x1)",
  "katana", "thin\\s*gf\\d*", "gf6\\d", "msi\\s*(?:g[efplsv]\\s?\\d{2}\\w*|bravo|thin|cyborg|pulse|stealth|raider|leopard|vector\\s*1\\d|crosshair|sword|modern\\s*1\\d|prestige\\s*1\\d|creator\\s*1\\d|alpha\\s*1\\d)",
  "omen\\s*(?:by\\s*hp\\s*)?1[567]", "victus(?!\\s*15l)", "(?<![a-z0-9])1[457]\\s*-\\s*[a-z]{2}\\d{3,4}\\w*", "hp\\s*1[1457](?=\\s*(?:-|,|/|a\\d|core|intel|envy|pavilion|[a-z]{2}\\d|$))", "pavilion\\s*(?:x360|1[3-7]|g[4-7]|dv\\d\\w*)", "envy\\s*(?:x360|1[3-7])", "stream\\s*1[14]", "hp\\s*2[45]\\d\\s*g\\d+",
  "alienware\\s*(?:[mx]\\s?1[1-8]|1[3-8]|aurora\\s*1[68])", "dell\\s*g\\s?(?:3|5|7|15|16)", "xps\\s*(?:1[3-7]|9\\d{3})",
  // Las torres Inspiron, Vostro y Precision tienen sus propios números.
  "inspiron\\s*(?:1\\d(?:\\s*[37]\\d{3})?|n\\d{4}|m\\d{4}|5[2-9]\\d{2}|7[2-7]\\d{2}|3(?:4[2-4]|5[0-9]|7[8-9]|1[1-8])\\d)", "vostro\\s*(?:1\\d{3}|33\\d{2}|34[058]\\d|35\\d{2}|5[3-7]\\d{2})", "precision\\s*(?:m\\d{4}|35\\d{2}|5[4-7]\\d0|7[5-7]\\d0)",
  "razer\\s*blade", "fujitsu\\s*(?:lifebook|a\\d{3})", "satellite", "portege", "tecra", "cloudbook",
];
const NOTEBOOK_LINE = anyOf(NOTEBOOK_LINES);
const NOTEBOOK = anyOf([NOTEBOOK_WORD, PORTABLE, "^portatil", ...NOTEBOOK_LINES]);

// «Pioneer DJ XDJ-RX All-in-One», «Philips all in one», «Kit led all in one»: la frase es de muchos rubros.
// Una computadora además nombra su marca, su procesador o su memoria.
const AIO_WORD = /(?<![a-z0-9])(?:all\s*-?\s*in\s*-?\s*one|todo\s*en\s*(?:uno|1)|aio|imac(?=[\d\s,.]|$)|m[89]\d0z)/;
const AIO_OTHER = anyOf(["dj", "pioneer", "denon", "impresora", "multifuncion", "mixer", "controlador\\w*", "parlante", "amplificador", "consola", "philips", "afeitadora", "revlon", "alfaparf", "tratamiento", "blend", "\\d+\\s*ml"]);
/** «AIO de 240 mm»: la refrigeración líquida se llama igual. */
const LIQUID_COOLER = /(?<![a-z0-9])(?:refrigeracion\s*liquida|water\s*-?\s*cool\w*|watercooling|water\s*-?\s*force|coreliquid|liquid\s*cool\w*|kraken|aio\s*(?:de\s*)?(?:argb\s*|rgb\s*|\w+\s+)?(?:120|140|240|280|360|420)|(?:120|140|240|280|360|420)\s*mm|aio\s*(?:evga|nzxt|corsair|thermaltake|deepcool|cooler\s*master|arctic|aorus|msi\s*mag))/;
const COMPUTER_BRAND = anyOf(["hp", "lenovo", "dell", "acer", "asus", "apple", "imac", "mac", "msi", "samsung", "lg", "sony", "vaio", "toshiba", "compaq", "bangho", "exo", "olidata", "positivo", "gateway", "packard\\s*bell", "fujitsu", "ibm", "chuwi", "gigabyte", "huawei", "elitedesk", "pavilion", "inspiron", "thinkcentre", "ideacentre"]);
const isAllInOne = (t: string, d = ""): boolean => {
  if (!AIO_WORD.test(t) || AIO_OTHER.test(t) || LIQUID_COOLER.test(t)) return false;
  // «Kit led all in one»; «HP All in One 21.5 LED i5» es su pantalla.
  if (/\bled\b/.test(t) && !readCpu(t) && (!COMPUTER_BRAND.test(t) || /\b(?:tiras?|kit|lamparas?|focos?|luz|luces)\b/.test(t))) return false;
  const text = `${t} / ${d.slice(0, 200)}`;
  return COMPUTER_BRAND.test(t) || /(?<![a-z0-9])(?:pcs?|computadora|compu|desktop|windows|intel|amd|estudio|oficina)(?![a-z0-9])/.test(text) || /\d\s*(?:gb|tb)\b/.test(text) || !!readCpu(text);
};

const MINI = anyOf([
  "mini\\s*-?\\s*pc", "minipc", "nuc\\d*", "mac\\s*mini", "mac\\s*studio", "micro\\s*pc", "thin\\s*client", "tiny", "raspberry\\s*pi\\s*\\d*", "m\\d{2,3}q",
  "(?:optiplex|prodesk|elitedesk|thinkcentre)[^,/+]{0,25}\\b(?:micro|mff|dm|mini(?!\\s*-?\\s*(?:torre|tower)))",
]);

const DESKTOP_LINE = anyOf(["torres?", "gabinete", "desktop", "optiplex", "thinkcentre", "ideacentre", "elite\\s*desk", "pro\\s*desk", "sobremesa", "servidor", "poweredge", "proliant", "thinkserver", "sff", "de\\s*escritorio"]);
/** Los modelos que sólo existen de escritorio: valen aunque la descripción nombre una notebook. */
const DESKTOP_MODEL = anyOf(["optiplex", "thinkcentre", "ideacentre", "elite\\s*desk", "pro\\s*desk", "poweredge", "proliant", "thinkserver", "lenovo\\s*m[79]\\d{2}[stq]"]);
const DESKTOP = anyOf(["pcs?", "pg\\s*gamer", "computadoras?", "computador", "compu", "ordenador", "equipo", "vostro", "setup", "torres?", "desktop", "workstation", "optiplex", "thinkcentre", "ideacentre", "elitedesk", "prodesk", "sobremesa", "servidor", "poweredge", "proliant", "thinkserver"]);

// ---------------------------------------------------------------------------------------------
// Piezas

// «targeta de pc de video», «placa antigua de video»: el rótulo con algo en el medio.
const CARD_LABEL = "(?:placas?|tar[jg]etas?)\\s*(?:antigua\\s*|vintage\\s*)?(?:de\\s*)?(?:pc\\s*(?:vintage\\s*)?(?:de\\s*)?)?(?:video|graficas?)";
export const GPU_WORD = anyOf([CARD_LABEL, "graficas?(?!\\s*integrad)", "gpu", "aceleradora"]);
const CPU_WORD = anyOf(["procesador(?:es)?", "microprocesador(?:es)?", "micro\\s*procesador"]);
const RAM_WORD = anyOf(["memorias?\\s*rams?", "memorias?", "rams?", "sodimm", "so-dimm", "udimm", "dimm"]);
const STORAGE_WORD = /\b(ssd|nvme|disco\s*(?:duro|solido|rigido|externo|interno)?|hdd|m\.?2)\b/;
const MOBO = "mother\\s*board|mother|motherboards?|motherboad|mobo|placa\\s*madre|tarjeta\\s*madre|placa\\s*base|placa\\s*logica|board";
const MOBO_WORD = anyOf([MOBO]);
const PSU_WORD = /\b(fuente(?:\s*de\s*(?:poder|alimentacion))?|psu)\b/;

const OPENING = "^(?:soy\\s+de?\\s+[a-z ]{3,25}[.,]\\s*)?(?:(?:vendo|se\\s+vende|vendemos|tengo|oferta|liquido|oportunidad|permuto|hermos[ao]|impecable|o)\\s*,?\\s+)*";
const PART_LEAD = new RegExp(
  `${OPENING}(?:\\d+\\s+|una?\\s+|kit\\s+(?:de\\s+)?(?:\\d\\s+)?)?(memorias?|rams?|modulos?|(?:\\d+\\s*gb\\s*(?:de\\s*)?)?(?:ram\\s*)?ddr[2-5]|almacenamiento|discos?|ssd|hdd|nvme|${CARD_LABEL}|graficas?(?!\\s*integrad)|procesador(?:es)?|microprocesador|fuente|mother\\w*|placa\\s*(?:madre|base|logica))(?![a-z0-9])`
);
const MACHINE_LEAD = new RegExp(`${OPENING}(?:una?\\s+|kit\\s+|combo\\s+(?:de\\s+)?)?(?:pc|computadora|computador|compu|torre|equipo|imac|mini\\s*pc|${NOTEBOOK_WORD})(?![a-z0-9])`);
/** «Disco M2 de 256gb es de MacBook», «16 de ram ddr4 Asus Vivobook»: la pieza primero y la máquina a la que va después. */
const PART_FOR_MACHINE = new RegExp(`(?<![a-z0-9])(?:memorias?|rams?|modulos?|ddr[2-5]|discos?|ssd|nvme|mother\\w*|placa\\s*(?:madre|logica|base))(?![a-z0-9])[^,;]{0,45}?(?:\\b(?:de|para|p/)\\s+(?:la\\s+|una?\\s+)?(?:notebooks?|laptops?|macbook|netbook)|\\b(?:asus\\s+)?vivobook)(?![a-z0-9])`);

/** «A-Tech 8GB DDR4 2400 MHz UDIMM»: el formato del módulo, que una máquina no dice. */
const RAM_MODULE = /\bddr[2-5]\b.*\b(?:udimm|sodimm|so-dimm|rdimm|dimm)\b|\bddr[2-5]\b.*\bpara\s+servidor\b/;

/** «… + mother», «… con procesador», «…, 16gb de ram»: la pieza SUMADA a otra, no la que se nombra al pasar. */
const joined = (word: string): RegExp => new RegExp(`(?:[+,/]|\\by\\b|\\bcon\\b|\\bmas\\b|\\be\\b)\\s*(?:(?:un|una|el|la|su)\\s+)?(?:\\d+\\s*(?:x\\s*)?(?:gb\\s*)?(?:de\\s*)?)?(?:modulos?\\s*(?:de\\s*)?)?(?:${word})(?![a-z])`);
const JOINED_CPU = joined("procesador|microprocesador|micro|cpu");
const JOINED_FAMILY = /(?:\+|\by\b|\bcon\b|\bmas\b)\s*(?:un\s+)?(?:intel\s*)?(?:core\s*)?(?:amd\s*)?(?:i[3579]|g\d{4}|ryzen|core\s*2|celeron|pentium|xeon|athlon|phenom|fx|intel\s*\d{4})(?![a-z])/;
const JOINED_MOBO = joined(MOBO);
// «Placa madre … AM4, DDR4»: el tipo de memoria que lleva no es una memoria; «+ DDR4 8 GB» sí.
const JOINED_RAM = new RegExp(`${joined("(?:memorias?\\s*)?rams?|memorias?|mem|ddr[2-5]\\s*(?:de\\s*)?\\d+\\s*(?:gb|g)").source}|(?:[+,/]|\\by\\b|\\bcon\\b)\\s*(?:\\d\\s*x\\s*)?\\d+\\s*(?:gb|g)\\s*(?:de\\s*)?ddr[2-5]`);
const JOINED_STORAGE = joined("ssd|hdd|disco|nvme");
const JOINED_PSU = joined("fuente|psu");
const JOINED_GPU = joined(`${CARD_LABEL}|graficas?(?!\\s*integrad)|gtx|rtx|gpu`);
/** «Motherboard para Ryzen 5 5600», «soporta i7»: el procesador que admite no viene. */
const SUPPORTS = /\b(?:para|soporta\w*|compatible\w*|admite\w*|acepta\w*|hasta|sin)\b[^,+/]{0,30}$/;

const PIECES = ["cpu", "gpu", "ram", "storage", "motherboard", "psu"] as const;

/** ¿El título junta un procesador con una placa madre? */
function cpuWithMobo(t: string): boolean {
  const board = MOBO_WORD.exec(t);
  const chipset = chipsetOf(t);
  if (!board && !chipset) return false;
  if (JOINED_CPU.test(t) || JOINED_FAMILY.test(t) || (JOINED_MOBO.test(t) && (/^cpu\b/.test(t) || readCpu(t)))) return true;
  const cpu = exactCpu(t) ? /(?<![a-z0-9])(?:i[3579]|ryzen|core|celeron|pentium|xeon|athlon|phenom|fx|ultra)(?![a-z])/.exec(t) : null;
  return !!cpu && !SUPPORTS.test(t.slice(0, cpu.index));
}

/** ¿La descripción de un procesador entrega también la placa? «Se retiró de una motherboard rota» no. */
function boardComesToo(d: string): boolean {
  const head = d.slice(0, 120);
  const board = MOBO_WORD.exec(head);
  return !!board && !/\b(?:para|compatible\w*|soporta|prob\w+|sin|socket|retir\w+|sac\w+|saqu\w+|mi|de\s+una|conjunto|otra|cambi\w+|traen?|tien\w+|tenes|necesit\w+|requiere)\b/.test(head.slice(0, board.index)) && !/\bmi\s+(?:mother|placa)/.test(head);
}

/** Piezas distintas que el título ofrece juntas, contando la que lo abre. */
function piecesTogether(t: string, lead: ComputerKind | null): number {
  const found = new Set<ComputerKind>(lead ? [lead] : []);
  if (JOINED_CPU.test(t) || JOINED_FAMILY.test(t)) found.add("cpu");
  if (JOINED_MOBO.test(t)) found.add("motherboard");
  if (JOINED_RAM.test(t)) found.add("ram");
  if (JOINED_STORAGE.test(t)) found.add("storage");
  if (JOINED_PSU.test(t)) found.add("psu");
  if (JOINED_GPU.test(t)) found.add("gpu");
  return found.size;
}

// ---------------------------------------------------------------------------------------------
// Lo que no es de este directorio

/** Nunca una computadora, aunque el título diga «computadora», «pc» o «gráfica». */
const NEVER = anyOf([
  "playmobil", "ciclismo", "ciclo\\s*-?\\s*computadora", "rockbros", "igpsport", "chevrolet", "citroen", "hyundai", "nissan", "renault", "volkswagen", "peugeot", "ecu", "autopartes",
  "equipo\\s*de\\s*(?:musica|sonido|audio)", "parrilla", "churrasquera", "guillotina", "piano", "bicicleta", "lentes", "alarma", "tarjetas?\\s*de\\s*memoria(?!\\s*ram)", "diskettes?",
  "table?ta?s?\\s*(?:grafica|android|digitalizadora|10\\.1|lenovo(?!\\s*yoga(?!\\s*tab)))", "tablet\\s?1\\d(?:\\.\\d)?", "samsung\\s*galaxy(?!\\s*book)", "samsun?m?g\\s*a\\d{2}", "galaxy\\s*s\\d+", "steam\\s*deck", "rog\\s*ally", "bambu\\s*lab",
  "monitor\\s*audio", "servidor\\s*nas", "crystal\\s*uhd", "tablet\\s*pc", "infantil", "didactic[ao]", "de\\s*nin[oa]s?(?:\\s*o\\s*nin[oa])?", "storage\\s*flashsystem", "porta\\s*(?:computadora|notebook|laptop|ipod)", "triplehead\\w*",
]);
/** Lo mismo, salvo que el título abra con la máquina: «PC ideal photoshop», «Notebook … con lector micro SD». */
const NEVER_ALONE = anyOf(["micro\\s*-?\\s*sd", "iphone\\s*\\d+", "celulares", "photoshop", "punto\\s*de\\s*venta"]);
const NOT_COMPUTER = /\b(smart\s*tv|televisor(?:es)?|television|tv|tele|playstation|ps[2-5]|play\s*[2-5]|xbox|nintendo|switch|consolas?|celular(?:es)?|iphone|ipone|ipad|tablet|redmi\s*pad|galaxy\s*tab|impresora|proyector|parlantes?|silla|camara|drone|smartwatch|xiaomi|reloj|router|modem|heladera|lavarropas)\b/;
/** Un trabajo que se ofrece, no una cosa que se vende. «PC para reparación» sí es una cosa. */
const SERVICE = /\b(?:servicio\s*tecnico|servicio\s*de|service\s*(?:solidario|de)|asistencia\s*remota|restablecemos|optimiza\s*(?:tu|mos)|formateo|instalacion\s*de|cambio\s*de\s*(?:hdd|disco|pantalla)|(?:mantenimiento|actualizacion)\s*(?:de|basico|del?)|ventas?\s*y\s*rep?\w*cion(?:es)?|consult[ae][nr]?nos|(?<!para\s)(?<!a\s)(?<!en\s)(?<!o\s)reparacion(?:es)?\b(?!\s*o\s*repuesto)|pc\s*lenta|(?<!\bacepto\s)(?<!\baceptamos\s)(?<!\btomo\s)(?<!\bpor\s)tu\s*(?:pc|compu|notebook|laptop|macbook|mac|computadora)(?:\s*o\s*(?:pc|not\w*|laptop))?\b(?=.{0,20}(?:lenta|rapida|escrib)|\s*(?:o\s*\w+)?$))/;
const BUYS = /^(?:quien\s+(?:tiene|vende)|compro|compramos|busco(?!\s+(?:permutar|vender|cambiar)))\b/;
/** Un accesorio que nombra la computadora a la que va («Cargador Laptop Toshiba»). */
const ACCESSORY =
  "accesorios|alfombra|tv|televisor(?:es)?|racks?|logitech|(?:mini\\s+)?teclados?|mesa|escritorio|mueble|silla|sillon|parlantes?|altavoces|auricular(?:es)?|microfono|impresora|mousepad|caja\\s+de|cargador(?:es)?|transformador|baterias?|pantallas?|display|mouse|carcasa|carcaza|tapa|bisagras?|cooler|enfriador|disipador|ventilador(?:es)?|fans?|cables?|adaptador(?:a|es)?|tarjeta\\s+adaptadora|mini\\s*pci|hub|dock|soporte|bases?|bandeja|funda|mochila|bolso|cartera|maletin|webcam|monitor(?:es)?|joysticks?|volante|simulador|control(?:es)?|mandos?|pad|alfombrilla|kit\\s*de\\s*limpieza|lector|grabadora|lectoras?|articulos";
const ACCESSORY_LEAD = new RegExp(`${OPENING}(?:(?:una?|dos|tres|\\d|divin[ao])\\s+)?(?:${ACCESSORY}|gabinetes?)\\b`);
const ACCESSORY_FOR = /\b(funda|mochila|bolso|maletin|cargador|bateria|pantalla|display|teclado|bisagras?|carcasa|carcaza|soporte|cooler|protector|repuestos?|tapa|bases?)\s+(?:de\s+|para\s+)?(?:notebooks?|laptops?|macbook)\b|\b(?:notebook|laptop)\s+bateria$|\b(?:repuestos?)\s+(?:display|teclado|pantalla)\b|\bcarcaza\s+con\s+teclado\b/;
const DOCK = /\b(?:dock|docking|docking\s*station)\b/;
/** «Combo gamer: teclado + mouse + auriculares»: periféricos, no componentes. */
const PERIPHERAL = "(?:teclados?|mouses?|mause|raton|auricular(?:es)?|audicular(?:es)?|bincha|mouse\\s*pad|mousepad|pad|joystick|webcam|camara|silla|perifericos|logitech|meetion|jedel|xtrike|redragon|corsair\\s*k\\d+)";
const PERIPHERALS = anyOf([PERIPHERAL]);
const BUNDLE = /\b(?:combo|set|kit|pack)\b/;

// «Torre funcionando, 3 notebook y 2 mini PC para repuesto», «Variedad de notebook», «las 4 juntas»:
// muchos equipos por un precio que no es de ninguno.
const COUNT = "(?:[2-9]|dos|tres|cuatro|cinco|seis|siete|ocho|diez|doce|varias|varios)";
const MULTI = new RegExp(
  [
    "\\bdesde\\s*(?:\\$|u\\$?s|usd|\\d|mil\\b)", "\\bmodelos?\\s+disponibles\\b", "\\bvarios\\s+modelos\\b", "\\bstock\\b", "\\bpor\\s+partes\\b", "\\blote\\b", "\\bcompro\\b", "\\bbusco\\b", "\\bvariedad\\b",
    "\\bpor\\s+mayor\\b", "\\boutlet\\b", "\\bofertas\\s+en\\b", "\\blas\\s+\\d\\s+juntas\\b", "\\bseis\\s+por\\b", "\\ben\\s+desuso\\b",
    `\\b${COUNT}\\s+(?:${NOTEBOOK_WORD}|pcs?|computadoras?|torres?|minis?\\s*pcs?)(?![a-z])`,
    "\\b(?:rtx|gtx|rx)\\s*\\d{3,4}\\s*/\\s*\\d{4}\\s*/\\s*\\d{4}\\b",
  ].join("|")
);
/** «Notebooks nuevas, sólo buenas marcas»: el plural de una tienda, sin ningún equipo en particular. */
const PLURAL_LEAD = /^(?:(?:vendo|venta\s+de|oferta|el\s+mejor\s+regalo\s+de\s+navidad)\s+)*(?:notebooks|laptops|computadoras|netbooks)\b/;
/** «Procesadores», «Tarjetas gráficas nuevas»: el plural sin ningún modelo. */
const PLURAL_PIECES = new RegExp(`${OPENING}(?:venta\\s+de\\s+)?(?:\\d+\\s+)?(?:procesadores|graficas|(?:placas|tar[jg]etas)\\s+(?:de\\s+video|graficas))(?![a-z0-9])`);
const TWO_MACHINES = /\b(?:netbook|notebook|laptop|notbook|notboock)\s+y\s+(?:pc|torre|tablet)\b|\b(?:pc|torre|computadora)\b.*(?:\by|,)\s+(?:una?\s+)?(?:notebook|laptop|notbook)\b/;
/** «Son 5 en total», «están las tres por 800 pesos», «depende del stock». */
const MULTI_TEXT = /\bson\s+(?:\d+|dos|tres|cuatro|cinco)\s+en\s+total\b|\bestan\s+las\s+(?:dos|tres|\d)\s+(?:por|a)\b|\bpor\s+ambas\b|\bdepende\w*\s+del\s+stock\b|\bsegun\s+(?:disponibilidad|stock)\b|\bdesde\s+(?:usd|u\$s)|^(?:se\s+)?(?:vendo|venden)\s+(?:dos|tres|cuatro|\d)\s+(?:pcs?|torres?|notebooks?|laptops?|computadoras?)\b/;

// ---------------------------------------------------------------------------------------------
// Permutas

// «Vital 125 … vendo o permuto x PC gamer», «Kayak … o permuto por notebook gamer», «PC gamer permuto
// por laptop»: lo que el vendedor QUIERE recibir no es lo que vende. La frase se saca antes de
// clasificar (24/11/2026: una moto, un kayak y una bicicleta publicados como computadoras, y siete
// PC de escritorio como notebooks). «Permuto PC gamer por PS5» no cambia: ahí la PC es lo ofrecido.
const SWAP_CLAUSE = /\b(?:permut\w*|cambio|canjeo?)\s*(?:x|por)\s+([^,.(|/]*)/g;
/** Lo pedido a cambio ES de computación: toda la frase es lo que se quiere, no lo que se vende. */
const WANTED_COMPUTER = /^(?:una?\s+|algun[ao]?\s+|otr[ao]\s+)?(?:pcs?|computadoras?|compu|notebooks?|laptops?|macbook|torre|equipo|componentes|partes|piezas|placa|tarjeta|grafica|procesador|mother|memoria|ram|monitor)\b/;
/** «Permuto por PS5 y plata NOTEBOOK GAMER RTX 4060»: después de lo pedido vuelve lo que se vende. */
const SOLD_AFTER = /(?<!\b(?:por|x|o|una?|algun[ao]?)\s+)\b(?:pc|computadora|notebook|laptop|macbook|imac|torre)\b/;
/** «Permuto PS5 slim por PC gamer», «Cambio setup gamer por laptop»: lo ofrecido queda, lo pedido se va. */
const OFFERED_FOR = /\b((?:permut\w*|cambio|canjeo?)\s+(?!x\b|por\b)[^,.(|/]{2,45}?)\s+(?:por|x)\s+(?:una?\s+|algun[ao]?\s+)?(?:pcs?|computadora|compu|notebook|laptop|macbook|torre)\b(?:\s+gamer)?/g;
export const withoutWanted = (text: string): string =>
  text
    .replace(SWAP_CLAUSE, (_match, clause: string) => {
      if (WANTED_COMPUTER.test(clause)) return " ";
      const sold = SOLD_AFTER.exec(clause);
      return sold ? ` ${clause.slice(sold.index)}` : " ";
    })
    .replace(OFFERED_FOR, "$1 ")
    // «Alguna laptop por la GTX 750 Ti»: lo que pide, y después lo que da.
    .replace(/^(?:cambio\s+)?alguna?\s+[a-z ]{2,20}\s+por\s+(?=(?:la|el|mi)\s)/, "");

// ---------------------------------------------------------------------------------------------
// Lo que dice la descripción

const START = 160;
/** «para notebook», «ahora uso una laptop»: la palabra está, el aviso no es de eso. */
const ABOUT_ANOTHER = /(?:\b(?:para|por|ni|no|o|adquirir|tomar|comprar|a\s+la\s+de|sin|mi|otra|tambien|desde|como|que|uso|usar|quiero|busco|necesito|compre|consegui|cambi\w+|permut\w+|tomo|acepto|tengo|tener|pase|paso)\s+(?:a\s+)?(?:una?\s+|la\s+|algun[ao]?\s+)?(?:buena\s+|otra\s+)?|\b(?:pc|torre|escritorio)\s*(?:y|o|\/|,)\s*(?:una?\s+)?)$/;

function named(text: string, words: RegExp): boolean {
  for (const match of text.matchAll(new RegExp(words.source, "g"))) if (!ABOUT_ANOTHER.test(text.slice(0, match.index))) return true;
  return false;
}

const TOWER_IN_TEXT = /\b(?:torre|gabinete|fuente\s*(?:de\s*)?(?:poder|\d{3}\s*w?)|armad[ao]|de\s*escritorio|mother\w*|placa\s*madre|sin\s*monitor|monitor)\b/;
// Lo que sólo tiene una portátil, dicho al pasar: su batería, su pantalla de 14", una tecla que falta.
const PORTABLE_SIGNS = /\bbateria\b|\bpantalla\s*(?:de\s*|:\s*)?(?:full\s*hd\s*|fhd\s*|hd\s*)?(?:de\s*)?1[1-8](?:[.,]\d)?(?!\d|\s*(?:gb|ms))|(?<![0-9.,])1[1-7](?:[.,]\d)?\s*(?:"|''|pulgadas|pulg\b)|\bteclado\s*retro\s*-?\s*iluminado\b|\btouch\s*pad\b|\b[bv]isagras?\b|\bcargador\b|\bteclas?\b/;
const PORTABLE_NAME = anyOf([NOTEBOOK_WORD, PORTABLE, ...NOTEBOOK_LINES]);

type Machine = "notebook" | "all-in-one" | "mini-pc" | "desktop";

/** El tipo de máquina que la descripción deja claro; `null` si no lo dice. */
function machineInText(d: string): Machine | null {
  if (!d) return null;
  const head = d.slice(0, START);
  if (/\b(?:all\s*-?\s*in\s*-?\s*one|todo\s*en\s*(?:uno|1))\b/.test(head) && !LIQUID_COOLER.test(head)) return "all-in-one";
  if (named(head, PORTABLE_NAME)) return "notebook";
  if (DESKTOP_MODEL.test(head)) return MINI.test(head) ? "mini-pc" : "desktop";
  // Un i5-3330 no va en una portátil, aunque el aviso acepte «una notebook de menor valor».
  const tower = TOWER_IN_TEXT.test(d) || (hasCpu(d, DESKTOP_CPU) && !hasCpu(d, MOBILE_CPU));
  if (!tower && named(d, PORTABLE_NAME)) return "notebook";
  if (!tower && PORTABLE_SIGNS.test(d)) return "notebook";
  if (/\b(?:mini\s*pc|minipc|tiny)\b/.test(head)) return "mini-pc";
  return /\b(?:torre|gabinete|de\s*escritorio)\b/.test(d) ? "desktop" : null;
}

/** Los sufijos de los procesadores que sólo van soldados en una portátil o una mini PC. */
const MOBILE_CPU = /\d(?:u|h|hs|hx|hq|hk|mq|qm|p|y|g[1-7]|m)$/;
const DESKTOP_CPU = /^(?:(?:i[3579]|ryzen[3579])?[2-9]\d{3}|(?:i[3579])?1[0-4]\d{3}|g\d{4})(?:f|k|kf|ks|x|x3d|t|s|g|ge|gt|xt)?$/;
/** «F» y «K»: ni una portátil ni una marca los pone en otro lado. */
const TOWER_CPU = /\d(?:f|k|kf|ks|x3d)$/;

const hasCpu = (t: string, suffix: RegExp): boolean => {
  const model = exactCpu(t)?.model?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";
  return !!model && suffix.test(model);
};

/** Una placa madre dicha por su marca. */
const BOARD_BY_BRAND = /\bplaca\s+(?:madre\s+)?(?:asus|msi|gigabyte|asrock|biostar|foxconn|ecs|elitegroup)\b/;

/** Una máquina que el título no llama por su tipo: «Dell i5 16gb ram», «Ryzen 3 2200G, 20 gb ram, 240 ssd». */
function untypedMachine(t: string, d: string): KindReading {
  const head = d.slice(0, START);
  // «Placa Asus M4A785-M + procesador Phenom»; «Asus M5A88-M CPU FX 6300», y la ficha: «vendo placa Asus…».
  if (BOARD_BY_BRAND.test(`${t} / ${head.slice(0, 60)}`) && !readGpu(t)?.slug && !readGpu(head)?.slug && !hasCase(`${t} ${d}`)) return is("combo");
  if (DESKTOP_LINE.test(t) || DESKTOP_LINE.test(head)) return is(MINI.test(head) ? "mini-pc" : "desktop");
  const told = machineInText(d);
  if (told) return is(told);
  const branded = COMPUTER_BRAND.test(t);
  const whole = RAM_WORD.test(t) || STORAGE_WORD.test(t) || /\bddr\s*[2-5]\b/.test(t);
  if (hasCpu(t, TOWER_CPU)) return is(whole ? "desktop" : "combo");
  if (hasCpu(t, MOBILE_CPU) || PORTABLE_SIGNS.test(t) || /\btoshiba\b/.test(t)) return is("notebook");
  if (!branded && hasCpu(t, DESKTOP_CPU)) return is("desktop");
  if (!branded && readGpu(t)?.slug) return is(whole ? "desktop" : "combo");
  return no("tipo-sin-decir");
}

// ---------------------------------------------------------------------------------------------

const PC_PARTS = /\b(?:partes|componentes?)\s*(?:de\s*)?(?:una\s*)?(?:pc|computadora)\b|\b(?:pc|computadora)\s*(?:partes|componentes)\b|\bcomponentes\b|\bpartes\b/;

const COMPUTING = /\b(?:procesador|cpu|micro|mother\w*|mobo|placa|rams?|ddr[2-5]|ssd|intel|amd|ryzen|gtx|rtx|rx\s*\d{3,4}|i[3579]|pcs?|componentes|hardware|fuente)\b/;

/** El gabinete viene: «sin gabinete», «no incluye gabinete, fuente» no. */
function hasCase(text: string): boolean {
  for (const match of text.matchAll(/\b(?:gabinete|torre)\b/g)) if (!/\b(?:sin|no\s+(?:incluye|tiene|trae|va)|falta\w*|menos)\b[^.:]{0,30}$/.test(text.slice(0, match.index))) return true;
  return false;
}

/** «Ideal para armar una PC», «combo de actualización»: son las piezas, no el equipo. */
const TO_BUILD = /\b(?:para|en)\s+armar\b|\bactualiza(?:r|cion)\b|\bmejorar\s+tu\s+(?:equipo|pc)\b|\bcomponentes\s+para\s+pc\b/;

/** «Combo pc», «Combo Intel i5 + 12 GB»: ¿el equipo entero o placa, procesador y memoria? */
function comboOf(t: string, d: string): KindReading {
  const text = `${t} / ${d.slice(0, 400)}`;
  // «Combo de dama talle L», «combo llave de impacto + taladro».
  if (!COMPUTING.test(text) && !readCpu(t) && !chipsetOf(t)) return named(d.slice(0, START), PORTABLE_NAME) ? is("notebook") : no("sin-identidad");
  if (hasCase(t)) return is("desktop");
  if (cpuWithMobo(t) || MOBO_WORD.test(t) || TO_BUILD.test(text)) return is("combo");
  if (DESKTOP.test(t)) {
    if (hasCase(d)) return is("desktop");
    if (cpuWithMobo(d.slice(0, 400))) return is("combo");
    return is(PERIPHERALS.test(text) || /\bmonitor\b/.test(text) || !readCpu(t) ? "desktop" : "combo");
  }
  if (!readCpu(t) && !readGpu(t)?.slug && named(d.slice(0, START), PORTABLE_NAME)) return is("notebook");
  // «Combo gamer» y la descripción nombra gabinete y fuente: es la PC entera.
  return is(hasCase(d) && PSU_WORD.test(d) ? "desktop" : "combo");
}

/** «Componentes de PC», «PC partes»: lo que haya adentro lo dice la descripción. */
function partsOf(t: string, d: string): KindReading {
  const text = `${t} / ${d}`;
  if (d && !readCpu(text) && !readGpu(text)?.slug && !MOBO_WORD.test(text)) return no("sin-identidad");
  return is(hasCase(d) || (/\bmonitor\b/.test(d) && PERIPHERALS.test(d) && !/\$\s*\d/.test(d)) ? "desktop" : "combo");
}

function classifyMercadoLibre(t: string, category: string): KindReading {
  const mapped = ML_KIND[category];
  if (!mapped) return no("categoria");
  if (/\bstorage\s*flashsystem\b/.test(t)) return no("otro-producto");
  const pieces = (): KindReading | null => (!DESKTOP.test(t) && !/\bgabinete\b/.test(t) && cpuWithMobo(t) ? is("combo") : null);
  if (mapped === "desktop") {
    if (NOTEBOOK.test(t) && !/\b(torre|gabinete)\b/.test(t)) return is("notebook");
    if (isAllInOne(t)) return is("all-in-one");
    if (MINI.test(t)) return is("mini-pc");
    if (/^(?:vendo\s+)?monitor(es)?\b/.test(t)) return no("monitor");
    if (/^combo\s+am[45]\b/.test(t)) return is("combo");
    return pieces() ?? is("desktop");
  }
  if (mapped === "all-in-one" && MINI.test(t)) return is("mini-pc");
  if (mapped === "notebook" && /^(?:pantalla|display|teclado|tapa|carcasa|placa)\b/.test(t)) return no("accesorio");
  if ((PIECES as readonly string[]).includes(mapped)) {
    // «Memoria Ram 16gb Ddr4 … Para Pc» es una pieza: la categoría manda salvo que el título
    // ABRA con una máquina («Pc Gamer …» publicado en Procesadores).
    if (MACHINE_LEAD.test(t) && !cpuWithMobo(t)) return no("pc-en-categoria-de-pieza");
    if (mapped === "psu" && /\b(?:12|19|19\.5|24)\s*v\b/.test(t) && !/\b\d{3,4}\s*w/.test(t)) return no("accesorio");
    if (mapped === "gpu" && (NEVER.test(t) || NEVER_ALONE.test(t))) return no("otro-producto");
    if ((mapped === "motherboard" || mapped === "cpu") && (cpuWithMobo(t) || (mapped === "motherboard" && (JOINED_RAM.test(t) || JOINED_STORAGE.test(t)) && !/\b(?:ranuras?|slots?|soporta|para)\b/.test(t)) || (mapped === "cpu" && /\bplaca\b/.test(t) && RAM_WORD.test(t)))) {
      return is("combo");
    }
  }
  return is(mapped);
}

export function classifyKind(title: string, description: string, mlCategory?: string | null, fbAttributes?: Record<string, string> | null): KindReading {
  const t = (mlCategory ? title : withoutWanted(title)).replace(/^[^a-z0-9]+/, "");
  const d = mlCategory ? "" : withoutWanted(description);
  const specific = !!exactCpu(t) || /\b\d{1,4}\s*(?:gb|tb)\b/.test(t);

  // «Notebooks ventas y reparaciones», y la descripción es de UNA: «Acer Celeron, 4 GB, $ 8.000».
  const oneOnSale = /\bventas?\b/.test(t) && !!readCpu(d) && (d.match(/\$\s*\d/g) ?? []).length < 2;

  if (MULTI.test(t)) return no("multi");
  if (BUYS.test(t) || (!specific && BUYS.test(d) && !readCpu(d))) return no("compra");
  // «Fuente 600w para tu PC» vende la fuente.
  if (!mlCategory && ((SERVICE.test(PART_LEAD.test(t) ? t.replace(/\bpara\s+tu\s+\w+/, "") : t) && !specific && !oneOnSale) || /^(?:servicio|mantenimiento|formateo)\b/.test(t))) return no("servicio");
  if (!mlCategory && !specific && ((PLURAL_LEAD.test(t) && !oneOnSale && !readCpu(t) && !NOTEBOOK_LINE.test(t)) || (TWO_MACHINES.test(t) && !PART_LEAD.test(t)) || (PLURAL_PIECES.test(t) && !readCpu(t)?.slug && !readGpu(t)?.slug) || MULTI_TEXT.test(d.slice(0, 200)))) return no("multi");
  // «Combo … + Funda Notebook 15.6», «Repuestos Notebook Olidata X300c»: el accesorio nombra la
  // máquina a la que va. También en las categorías de ML, donde se publican como notebooks. Un título
  // que además declara procesador o memoria es la máquina con su accesorio.
  // «Notebook Acer Aspire 3620 - Carcasa Y Partes»: el despiece de una máquina tampoco es la máquina.
  if ((ACCESSORY_FOR.test(t) || /^repuestos?\b/.test(t) || /\b(carcasa\s+y\s+partes|despiece|desarme|en\s+partes)\b/.test(t)) && !/\b\d{1,3}\s*gb\b/.test(t) && !readCpu(t)) return no("accesorio");

  if (mlCategory) return classifyMercadoLibre(t, mlCategory);

  const cpu = readCpu(t);
  if (NEVER.test(t) || (NEVER_ALONE.test(t) && !MACHINE_LEAD.test(t) && !(cpu && cpu.brand !== "apple" && specific))) return no("otro-producto");
  const gpu = readGpu(t);
  if (DOCK.test(t) && !specific) return no("accesorio");
  if (LIQUID_COOLER.test(t) && !cpu && !gpu?.slug) return no("accesorio");
  if (BUNDLE.test(t) && !cpu && !gpu?.slug && !MOBO_WORD.test(t) && !NOTEBOOK.test(t) && !MINI.test(t)) {
    // «Combo gamer» a secas: lo dice la descripción.
    if (PERIPHERALS.test(`${t} / ${d.slice(0, 300)}`) && !readCpu(d) && !MOBO_WORD.test(d) && !/\b\d+\s*(?:g|gb|gigas|(?:de\s*)?ram)\b/.test(d)) return no("accesorio");
  }
  // Facebook: sólo palabras. La ficha decide cuando el título no dice qué máquina es.
  if (ACCESSORY_LEAD.test(t) && !(/\bgabinetes?\b/.test(t) && (cpu || /\b\d{1,2}\s*gb\b/.test(t)))) return no("accesorio");

  // La pieza que ABRE el título es lo que se vende, aunque después nombre la máquina a la que va:
  // «Memoria notebook 8gb ddr4», «Disco Duro Interno Toshiba 1TB 2.5" SATA (Notebook / PS4 / PC)»,
  // «motherboard pc y notebook», «Fuente para computadora» (publicadas como notebooks el 24/11/2026).
  if (RAM_MODULE.test(t) && !cpu) return is("ram");
  const lead = PART_LEAD.exec(t)?.[1] ?? (!MACHINE_LEAD.test(t) && !cpu ? PART_FOR_MACHINE.exec(t)?.[0] : undefined);
  if (lead) {
    const piece = pieceOf(lead);
    if (cpuWithMobo(t)) return is("combo");
    if (/\b(?:[+,/&]|y|mas|\+)\b|[+,]/.test(t) && !/\b(?:notebook|laptop|pc)\b/.test(t) && piecesTogether(withoutOwnTraits(t, piece), piece) > 1) return is("combo");
    if (piece === "cpu" && boardComesToo(d)) return is("combo");
    if (piece === "ram") return /\d\s*(?:gb|g\b|de\s*ram)|ddr\s*[2345]/.test(t) ? is("ram") : no("sin-identidad");
    if (piece === "storage") return /\d\s*(?:gb|tb|tera)|ssd|hdd|nvme|sata/.test(t) ? is("storage") : no("sin-identidad");
    return is(piece);
  }

  if (/\bpara\s+(?:notebook|laptop|pc|computadora|macbook|mac)\b/.test(t) && !machineWordsBefore(t)) return no("accesorio");
  // «Gateway Ryzen 7, permuto por drone, PS5, Xbox»: lo que ofrece está antes.
  const offered = title.split(/\bpermut\w*\s*(?:x|por)\b/)[0]!.trim() || t;
  if (NOT_COMPUTER.test(t) && NOT_COMPUTER.test(offered) && !(NOTEBOOK.test(t) || /\b(pc|computadora|torre|cpu)\b/.test(t) || (/\bsetup\b/.test(t) && (cpu || gpu?.slug)))) return no("otro-producto");
  const machineWords = NOTEBOOK.test(t) || isAllInOne(t, d) || MINI.test(t) || DESKTOP.test(t);
  if (/\b\d{2,3}\s*hz\b/.test(t) && !machineWords && !gpu?.slug && !cpu) return no("monitor");

  // «Combo i9 + Z490 + AIO»: el combo se decide antes que la palabra «aio» o «pc».
  if (/\bcombo\b/.test(t) && !NOTEBOOK.test(t) && !MINI.test(t)) return comboOf(t, d);
  if (NOTEBOOK.test(t) || (fbAttributes?.["Laptop Type"] && !DESKTOP.test(t))) return is("notebook");
  if (isAllInOne(t, d)) return is("all-in-one");
  if (MINI.test(t)) return is("mini-pc");
  if (/^gabinete\b/.test(t) && cpu) return is("desktop");
  if (/^(?:leer\s+descripcion\s+)?(?:componentes|partes)\b/.test(t)) return partsOf(t, d);
  // «Partes de Computadora», «Componentes de pc de entrada»: piezas sueltas vendidas juntas.
  if (PC_PARTS.test(t) && !DESKTOP.test(t.replace(PC_PARTS, ""))) return partsOf(t, d);
  if (cpuWithMobo(t) && !/\bgabinete\b/.test(t) && !DESKTOP.test(t)) return is("combo");

  if (DESKTOP.test(t)) {
    if (/^cpu\s+de\s+pc\b/.test(t) && cpu) return is("cpu");
    // «PC gamer» y la descripción: «sólo vendo combo de placa, CPU y RAM».
    if (!DESKTOP_LINE.test(t) && /\bcombo\s+(?:de\s+)?(?:placa|mother\w*|actualizacion|componentes|hardware|procesador|cpu|micro)\b/.test(d.slice(0, 80)) && cpuWithMobo(d.slice(0, 250)) && !hasCase(d)) return is("combo");
    // «Computadora HP», «PC gamer»: la palabra sirve para cualquiera; la descripción dice cuál.
    if (DESKTOP_LINE.test(t)) {
      const small = /\b(?:tiny|mini\s*pc)\b/.test(d.slice(0, START));
      return is(/\ball\s*-?\s*in\s*-?\s*one\b|\btodo\s*en\s*(?:uno|1)\b/.test(d.slice(0, START)) ? "all-in-one" : small ? "mini-pc" : "desktop");
    }
    if (hasCpu(t, DESKTOP_CPU) && !hasCpu(t, MOBILE_CPU)) return is("desktop");
    const told = machineInText(d);
    // «Compu», «vendo compu»: así se le dice a cualquiera de las dos.
    if (!told && /\bcompu\b/.test(t) && !cpu && !DESKTOP.test(t.replace(/\bcompu\b/g, "")) && !readCpu(d) && !/\b(?:gamer|completa|monitor|torre)\b/.test(`${t} ${d}`) && !PORTABLE_SIGNS.test(t)) return no("tipo-sin-decir");
    return is(told ?? (PORTABLE_SIGNS.test(t) && !TOWER_IN_TEXT.test(t) ? "notebook" : "desktop"));
  }

  // Una máquina que el título describe sin decir qué es. Va antes que las piezas: «Dell i5 16gb de
  // RAM» no es una memoria.
  const amount = /\b\d{1,3}\s*(?:gb|g)\b|\b\d{1,2}\s*(?:de\s*)?ram\b/.test(t);
  const drive = STORAGE_WORD.test(t) || /\b\d\s*tb\b|\b(?:1[26][08]|24\d|25[06]|320|480|500|512)\s*(?:gb|g)?\b/.test(t);
  const branded = COMPUTER_BRAND.test(t);
  const memoryMaker = /\bddr\s*[2-5]\b/.test(t) && !cpu && !drive;
  if (!GPU_WORD.test(t.replace(/^.{12}/, "")) || cpu) {
    if ((cpu && amount && (branded || drive || gpu?.slug)) || (branded && amount && drive && RAM_WORD.test(t) && !memoryMaker) || (cpu && branded && !chipsetOf(t) && (amount || !/\b(?:disipador|cooler)\b/.test(t)))) return untypedMachine(t, d);
  }
  if (/\bcpu\b/.test(t) && (amount || /\bram\b|\bssd\b|\bhdd\b/.test(t))) return is("desktop");
  // «Hermosa Dell, 16gb de RAM» o «RTX 4070 i9»: la descripción abre diciendo que es una notebook.
  if (d && !chipsetOf(t) && (branded || cpu || gpu || amount) && named(d.slice(0, 70), PORTABLE_NAME) && !memoryMaker) return is("notebook");

  if (GPU_WORD.test(t) || (gpu?.slug && !gpu.integrated && !cpu)) {
    if (/^.{0,30}\bcomponentes\s*:/.test(d) && cpuWithMobo(d.slice(0, 300))) return is("desktop");
    if (amount && /^.{0,20}\b(?:pc|computadora)\s+(?:completa|gamer)\b/.test(d)) return is("desktop");
    if (cpu && gpu?.slug) return is("desktop");
    return piecesTogether(t, "gpu") > 1 && JOINED_RAM.test(t) && /[+]/.test(t) ? is("combo") : is("gpu");
  }
  if (cpu && chipsetOf(t)) return is("combo");
  if (MOBO_WORD.test(t) || (chipsetOf(t) && !cpu)) return is(piecesTogether(t, "motherboard") > 1 && !/\b(?:para|soporta|ranuras?|slots?)\b/.test(t) ? "combo" : "motherboard");
  if (CPU_WORD.test(t) || (cpu?.slug && !RAM_WORD.test(t))) {
    if (!cpu) return no("sin-identidad");
    return boardComesToo(d) ? is("combo") : is("cpu");
  }
  if (cpu && amount) return MOBO_WORD.test(d) || cpu.slug ? is("combo") : untypedMachine(t, d);
  if (PSU_WORD.test(t)) return is("psu");
  if (RAM_WORD.test(t) && /\d{1,2}\s*(?:gb|g)\b/.test(t)) return is("ram");
  if (STORAGE_WORD.test(t) && /\d\s*(?:gb|tb|tera)/.test(t)) return is("storage");
  if (/\bgamer\b/.test(t) && (cpu || gpu)) return is("desktop");

  // Título sin nada («Vendo», «Pc»): la ficha.
  if (d) {
    if (MULTI.test(d.slice(0, 200))) return no("multi");
    if (NOTEBOOK.test(d.slice(0, START))) return is("notebook");
    if (/\b(pc|computadora|torre|equipo)\b/.test(d.slice(0, START)) && (readCpu(d) || readGpu(d))) return is("desktop");
  }
  return no("no-computadora");
}

/** «GT 630, 2 GB RAM» es la memoria de la placa, e «i5-8400 con gráfica» la integrada: no son otra pieza. */
function withoutOwnTraits(t: string, piece: ComputerKind): string {
  if (piece === "gpu") return t.replace(/(?:[,/]|\bcon\b)\s*\d{1,2}\s*gb\s*(?:de\s*)?(?:memoria\s*)?(?:ram\b|ddr\d)/g, " ");
  if (piece === "cpu") return t.replace(/\bcon\s+(?:graficos?|graficas?|video)\b(?!\s*(?:de\b|[rg]tx|rx|gt|nvidia|geforce|radeon\s*rx|\d))/g, " ");
  return t;
}

function pieceOf(lead: string): ComputerKind {
  if (/^(?:memoria|modulo)|\brams?\b|ddr/.test(lead)) return "ram";
  if (/^(?:disco|ssd|hdd|nvme|almacenamiento)/.test(lead)) return "storage";
  if (/^fuente/.test(lead)) return "psu";
  if (/procesador/.test(lead)) return "cpu";
  return /mother|madre|base|logica/.test(lead) ? "motherboard" : "gpu";
}

const machineWordsBefore = (t: string): boolean => {
  const cut = t.search(/\bpara\s+(?:notebook|laptop|pc|computadora|macbook|mac)\b/);
  const head = cut > 0 ? t.slice(0, cut) : "";
  return NOTEBOOK.test(head) || DESKTOP.test(head);
};
