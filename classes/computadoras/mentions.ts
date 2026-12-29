// Las piezas que un aviso NOMBRA sin venderlas. «Gráfica ASUS ROG STRIX 3070 TI / Rendimiento similar
// a RTX 5060 TI» publicaba la 5060 Ti como la placa del equipo (24/12/2026): una comparación, lo que se
// tomaría en permuta o lo que la máquina tenía antes llevan un modelo con la misma forma que el propio.
// Se borran antes de que lean `readCpu` y `readGpu`. Todo sobre `norm()`.

/** Lo que puede ir entre la frase y el modelo: artículos, el rótulo de la pieza y su marca. */
const LEAD = "(?:(?:una?|las?|los?|el|lo|de|del|al|placas?|graficas?|tarjetas?|video|gpu|procesador|cpu|micro|nv[a-z]{2,6}|geforce|amd|radeon|intel|core|msi|asus|gigabyte|zotac)\\s+){0,6}";
const GPU_MODEL =
  "(?:(?:rtx|gtx|gt|rx|arc)\\s*-?\\s*[ab]?\\d{3,4}|(?<![0-9])(?:1030|10[5-8]0|16[356]0|20[5-8]0|30[5-9]0|40[5-9]0|50[5-9]0))\\s*(?:ti|super|xtx|xt|gre)?(?![a-z0-9])(?:\\s*(?:laptop|mobile|\\d{1,2}\\s*gb(?!\\s*(?:de\\s*)?(?:ram|ddr|ssd|memoria))))?";
const CPU_MODEL =
  "(?:(?:ryzen|r)\\s*[3579](?![0-9])(?:\\s*(?:pro\\s*)?-?\\s*\\d{4}[a-z0-9]{0,3})?|ryzen(?:\\s*\\d{4}[a-z0-9]{0,3})?|i[3579](?![0-9])(?:\\s*-?\\s*\\d{3,5}[a-z]{0,2}(?![a-z0-9]))?|ultra\\s*[579]\\s*\\d{3}[a-z]{0,2})";
/** «…a RTX 3070 / RTX 4060 Ti, 5060»: la lista sigue mientras sea la misma clase de pieza. */
const chain = (model: string): string => `${LEAD}${model}(?:\\s*(?:,|/|-|\\by\\b|\\bo\\b|\\bu\\b|\\bni\\b)\\s*${LEAD}${model})*`;

/** «similar a», «a la par de», «superior a», «mejor que», «mismo rendimiento que», «supera a»… */
const COMPARED =
  "(?:simil|(?:similar(?:es)?|equivalentes?|equivale|comparables?|superior(?:es)?|inferior(?:es)?|parecid[oa]s?|cercan[oa]s?|semejantes?|iguala|igual|mejor(?:es)?|peor|mas|identic[oa]s?|mism[oa]|par|rinde|potente)(?:\\s+(?:rendimiento|potencia|global|en|juegos|potente|rapid[oa]|rinde|o|igual|superior))*\\s+(?:a|al|que|q|de|del|con|como)|par|supera(?:ndo|da)?(?:\\s+(?:a|al|por))?|no\\s+confundir\\s+con)";
/** Lo que se tomaría a cambio, lo que admite la mother, lo que le falta y lo que ya no está. */
const NOT_INCLUDED =
  "(?:(?:permut[oae]r?|cambi[oae]r?)(?:\\s+(?:solo|unicamente))?\\s+por|(?:upgrade|actualizar(?:l[ao])?|actualizable|mejorar(?:\\s+el\\s+procesador)?)\\s+a|instala(?:r|le|rle|ndo)|meter(?:le)?|pon[eé]le|agr[eé]gale|soporta(?:\\s+hasta)?|(?:agrega(?:r|ndo)|pon(?:er|iendo)|suma(?:r|ndo)|coloca(?:r|ndo))(?:le)?|(?:use|usaba|usado|usada|probado|probada)\\s+con|tenia)";

/**
 * Una mejora que todavía NO se hizo: «potencial de upgrade», «se puede ampliar», «upgrade a futuro», «para mejorar».
 * «Con mejoras como RTX 3060» o «la acabo de actualizar con piezas como…» nombran lo que la máquina ya tiene.
 */
const POSSIBLE =
  "(?:(?:potencial|posib[a-z]+|futur[a-z]+|margen|opcion|facil|permite|admite|pued[a-z]+|podes)\\b[^.;|]{0,25}?(?<!\\bcon\\s)\\b(?:upgrades?|actualizacion(?:es)?|mejoras?|actualizar|mejorar|ampliar)" +
  "|para\\s+(?:(?:un|futur[a-z]+|hacerle|posib[a-z]+)\\s+)*(?:upgrades?|actualizar|mejorar|ampliar)|upgrades?\\s+(?:a\\s+)?(?:futur[a-z]+|posib[a-z]+)|upgradeable|actualizable|ampliable)";
/** «Mucho potencial de upgrade, ejemplo R7 5800x3d, rtx 3070»: lo que se le podría poner, de cualquier clase. */
const UPGRADE_IDEA = new RegExp(
  `(?<![a-z0-9])(${POSSIBLE}\\b[^.;|]{0,30}?\\b(?:ejemplo|ej\\.?|como|tipo)\\s*:?)(\\s+${LEAD}(?:${GPU_MODEL}|${CPU_MODEL})(?:\\s*(?:,|/|-|\\+|\\by\\b|\\bo\\b)\\s*${LEAD}(?:${GPU_MODEL}|${CPU_MODEL}))*)`,
  "g"
);

const FOREIGN = new RegExp(`(?<![a-z0-9])(${COMPARED}|${NOT_INCLUDED})(\\s+(?:${chain(GPU_MODEL)}|${chain(CPU_MODEL)}))`, "g");

/** El texto sin las piezas ajenas: cada modelo comparado se cambia por `#`, que ningún `\s*` cruza. */
export function withoutForeignParts(text: string): string {
  const erase = (_all: string, phrase: string, part: string): string => phrase + "#".repeat(part.length);
  return text.replace(UPGRADE_IDEA, erase).replace(FOREIGN, erase);
}

const CARD = "(?:(?:placa|tarjeta)\\s*(?:de\\s*)?(?:video|grafica)|grafica|gpu)";
const CARD_GONE = new RegExp(
  `\\b${CARD}\\s+(?:ya\\s+)?(?:se\\s+vendio|(?:fue|esta)\\s+vendida|vendida|no\\s+(?:esta\\s+)?incluid|no\\s+(?:va|viene|se\\s+incluye)\\b)` +
    `|\\bfalta(?:ria)?\\s*:?\\s*(?:la\\s+|una\\s+)?${CARD}` +
    `|\\b(?:esta|viene|va|queda|torre|vendo|vende)\\s+sin\\s+(?:la\\s+)?${CARD}(?!\\s*(?:dedicad|integrad))`
);

/** «La gráfica ya se vendió», «falta: placa de video», «está sin gráfica»: el modelo que se nombre ya no viene. */
export const cardIsGone = (text: string): boolean => CARD_GONE.test(text);

// «Permuto por una mejor … características de la que busco: 512 GB, gráfica 3050, 16 ram»: publicaba la
// notebook que el vendedor QUIERE. Desde «busco» hasta que vuelve a hablar de la suya no hay nada propio.
// «Si buscas potencia», «no busco permutas» y «busco vender» hablan de lo que se vende.
const SOUGHT =
  /(?<!\bno\s)(?<!\bsi\s)\b(?:caracteristicas\s+(?:de\s+)?)?(?:(?:la|lo|el)\s+que\s+(?:yo\s+)?(?:busco|necesito|quiero)|(?:busco|necesito)\s+(?:una?|algo|otr[ao]|pc|notebook|laptop|computadora|placa|grafica)\b(?!\s*(?:vend|comprador)))/g;
const OWN_AGAIN = /\b(?:l[ao]\s+mi[ao]|mi\s+(?:pc|notebook|laptop|compu|computadora|equipo)|(?:la|lo|el)\s+que\s+(?:tengo|vendo|ofrezco|entrego)|ofrezco|entrego|doy|vendo|caracteristicas\s+de\s+(?:la\s+)?(?:mia|que\s+tengo))\b/;

/**
 * «Busco laptop o moto / Procesador: Ryzen 9…»: un «busco una» al pasar termina donde empieza la ficha.
 * La lista de «la que busco» no, y un punto tampoco alcanza: «Busco una placa. RTX 3060 o RX 6600».
 */
const NOT_ITS_SPEC = "(?<!\\b(?:con|de|del|y|o|buen|un|una|tenga|minimo)\\s)(?<!,\\s?)\\b";
const SHEET = new RegExp(`${NOT_ITS_SPEC}(?:procesador|microprocesador|caracteristicas|especificaciones|componentes|specs|motherboard|memoria\\s+ram)\\b`);
/** «La vendo porque necesito una notebook. Ryzen 5 3600…»: es el motivo, y lo que sigue es lo que vende. */
const REASON = /\b(?:porque|ya\s+que|pues)\s+$/;
const AFTER_REASON = new RegExp(`[.;|](?!\\d)|${SHEET.source}|${NOT_ITS_SPEC}(?:ryzen|intel|i[3579])(?![a-z])`);

/** El texto sin lo que el vendedor busca. */
export function withoutSought(text: string): string {
  let out = "";
  let from = 0;
  for (const match of text.matchAll(SOUGHT)) {
    if (match.index < from) continue;
    const after = match.index + match[0].length;
    const rest = text.slice(after);
    const ends = [OWN_AGAIN.exec(rest)?.index, /\bque\s/.test(match[0]) ? undefined : (REASON.test(text.slice(0, match.index)) ? AFTER_REASON : SHEET).exec(rest)?.index];
    const end = after + Math.min(...ends.map((index) => index ?? rest.length));
    out += `${text.slice(from, match.index)}# `;
    from = end;
  }
  return out + text.slice(from);
}
