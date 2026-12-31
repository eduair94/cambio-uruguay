// Lo que un aviso de local dice sobre servir comida ahí. Precisión antes que cantidad: la mitad de los avisos no trae más que
// el título, así que callar no quiere decir nada y nunca se publica como un «no».
import { denied, plain } from "../terrenos/text";

/**
 * `no`: el aviso no deja poner comida. `hecha`: ya tiene la cocina o la extracción, o fue un local de comida. `apta`: el aviso
 * dice que sirve para gastronomía.
 */
export type KitchenNote = "no" | "hecha" | "apta";
export interface FoodNotes {
  kitchen: KitchenNote | null;
  /** Se paga una llave por lo que hay adentro o por la clientela. */
  key: boolean;
  /** Adentro de una galería o un shopping, en un piso o en un subsuelo: sin salida de humo ni gente que pase por la puerta. */
  indoors: boolean;
}

const TRADE = "(?:gastronom\\w*|comidas?|restaurant\\w*|restoran\\w*|elaboracion(?:es)?)";
const PLACE = "(?:restaurante?|restoran|pizzeria|parrillada|parrilla|bar|cafe|cafeteria|panaderia|heladeria|rotiseria|hamburgueseria|cerveceria|fabrica de pastas|confiteria)";
const FORBIDDEN = new RegExp(
  [
    `\\bno (?:se )?(?:es )?(?:apt[oa]s?|permit\\w*|admit\\w*|acept\\w*|habilitad\\w*|alquila|puede\\w*)?\\s*(?:para |a |de |el |la |rubros? |uso |locales )*${TRADE}`,
    `\\b(?:excepto|menos|salvo|sin|excluye|excluid[oa]s?|no incluye)\\s+(?:para |el |la |rubros? |uso |locales )*gastronom\\w*`,
    "\\bgastronom\\w* no\\b(?! (?:excluyente|incluye))",
  ].join("|")
);
const READY = new RegExp(
  [
    `\\bex[ -]+${PLACE}\\b`,
    `\\b(?:funciono|funcionaba|funcionando|funciona)\\s+(?:como |una? |el |la |antes |hasta hace poco )*${PLACE}\\b`,
    `\\b${PLACE} (?:en funcionamiento|funcionando|en marcha|equipad[oa])\\b`,
    "\\bcocina (?:industrial|comercial|profesional|equipada para)\\b",
    "\\bcamara de grasa\\b|\\binterceptor de grasa\\b|\\bgrasera\\b",
    "\\bequipad[oa] (?:para |como )(?:uso )?(?:gastronom\\w*|restaurant\\w*|cafeteria|panaderia|pizzeria)\\b",
    "\\bequipamiento gastronomico\\b",
    "\\bhabilitad[oa] (?:para |como )(?:uso )?(?:gastronom\\w*|restaurant\\w*|cafeteria|panaderia|bar)\\b",
  ].join("|"),
  "g"
);
/** Una casa también tiene campana: vale sólo si el aviso habla de servir comida. */
const HOOD = /\bcampana (?:de |con |para |y )*(?:extrac\w*|cocina|industrial|gastronomica|ducto)\b|\bcampana conectada\b|\bductos? (?:de |para |y )*(?:extraccion|humos?|cocina|campana)\b|(?<!posibilidad de )\b(?:puntos?|salidas?|sistema|extractor) (?:de )?(?:extraccion|humo|industrial)\b/g;
/** Lo que se podría hacer no está hecho. «Ideal», «apto» y «perfecto» hablan de lo que sigue, hasta un «con»: «perfecto estado con cocina industrial». */
const COULD = /\b(?:posibilidad(?:es)?|se puede\w*|podria\w*|permite|proyecto|para (?:instalar|poner|hacer|colocar|armar))\b[^.,;:]{0,30}$|\b(?:ideal(?:es)?|perfect[oa]|apt[oa])\b(?:(?!\bcon\b)[^.,;:]){0,30}$/;
/** El aviso lo dice, sin negarlo y sin dejarlo para después. */
const has = (text: string, what: RegExp): boolean =>
  [...text.matchAll(what)].some(({ index }) => !denied(text, index) && !COULD.test(text.slice(Math.max(0, index - 60), index)));
const SERVES = new RegExp(`\\b(?:gastronom\\w*|comidas?|industrial|azotea|${PLACE})\\b`);
const SUITED = new RegExp(`\\b(?:apt[oa]s?|ideal(?:es)?|perfect[oa]|permite|excelente|especial)\\s+(?:para |rubros? |uso |local |el |la |un |una |tu )*(?:${TRADE}|${PLACE})\\b|\\blocal gastronomico\\b|\\bpermite gastronom\\w*|\\brubros? gastronom\\w*`);
/** «Sin cobro de llave» y «entrega de llaves» no son una llave. */
const KEY = /\b(?:venta de|vende|vendo|traspaso de|traspasa|se paga|precio de|valor de|pide|mas) (?:la )?llave\b(?! en mano)|\bllave (?:de local|del negocio|comercial|por separado|aparte|usd|u\$s)\b|\bfondo de comercio\b/;
const NO_KEY = /\bsin (?:cobro de |pago de |costo de )?llave\b|\bno (?:se )?(?:paga|cobra|hay) (?:la )?llave\b/;
const INDOORS = /\b(?:en|dentro de|interior de|adentro de) (?:una |la |el |un )?(?:\w+ )?(?:galeria|shopping)\b(?! (?:techada|abierta))|\blocal (?:de |en )?galeria\b|\bgaleria (?:comercial|cristal|uruguay|de las americas|del sol)\b|\bubicad[oa] en (?:el )?(?:primer|segundo|tercer|1er|2do) piso\b|^\W*local subsuelo\b|\blocal (?:comercial )?(?:en )?planta alta\b/;
/** En el título, el piso es el del local; en la descripción puede ser el del depósito. */
const UPSTAIRS = /^(?!.*\b(?:planta baja|pb)\b).*\b(?:primer|segundo|tercer|1er|2do) piso\b/;
/** La boca de una galería da a la vereda. */
const STREET = /\bboca de galeria\b|\bfrente (?:a|al)\b[^.]{0,20}(?:galeria|shopping)/;

export function foodNotes(title: string, description = ""): FoodNotes {
  const head = plain(title), text = `${head} . ${plain(description)}`;
  const kitchen = FORBIDDEN.test(text) ? "no" : has(text, READY) || (has(text, HOOD) && SERVES.test(text)) ? "hecha" : SUITED.test(text) ? "apta" : null;
  return { kitchen, key: KEY.test(text) && !NO_KEY.test(text), indoors: (INDOORS.test(text) || UPSTAIRS.test(head)) && !STREET.test(text) };
}
