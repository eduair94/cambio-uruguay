// Vocabulary for "qué cuesta un monopatín o una bicicleta eléctrica en Uruguay".
//
// This is a SECOND consumer of the equipar catalog machinery (`classes/equipar/{classify,catalog}.ts`),
// injected via `registry` (see `BuildCatalogInput.registry` in `catalog.ts`), not a fork of it. The
// shape is `EquiparCategory` because that is what `buildEquiparCatalog`/`specsFor` already know how
// to turn into rows, bands and offers — `room: "movilidad"` exists on `EquiparRoom` precisely so this
// file can satisfy the type without lying about which room of a house a scooter lives in (see the
// comment on `EquiparRoom` in `classes/equipar/types.ts`). `classes/equipar/basket.ts` only ever
// iterates `EQUIPAR_CATEGORIES` — never an injected registry — so neither category here can reach the
// equipar basket or its budget regardless of tier/quantity below; those two fields are filled
// sensibly anyway because the type requires them, not because anything reads them.
//
// THE HARD CONSTRAINT THIS FILE IS WRITTEN AGAINST: `matchesCategory()` in `classes/equipar/classify.ts`
// tests `include` against the TITLE — `context` (a store's category/tag text) only ever gets to VETO a
// match (`NOT_A_PRODUCT`, `exclude`), never grant one. That is deliberate shared behaviour and this
// file does not touch it. Measured 2026-09-17 against the two new Shopify stores: `voltbike.uy` and
// `shop.loop-bikes.com` both publish their real e-bikes and e-scooters under bare brand/model titles
// ("SuperVolt", "Loop Cruiser", "Michael Blast Outsider Sport", "Monopatin Air") with NEITHER
// "bicicleta"/"monopatín" NOR "eléctrica"/"eléctrico" anywhere in the title — only Shopify's own
// `product_type` says so ("Bicicleta Eléctrica", "Motopatín Eléctrico"). Fix round 1 (controller
// ruling): rather than loosen `include` (which would also re-admit Loop's plain "Loop Craft Kids 24""
// kids bike, `product_type: "Bicicleta"`, no "eléctrica"), `RetailStore.productTypeInTitle` (opt-in,
// per store, see `classes/retail/types.ts` and `classes/retail/sources/shopify.ts`) makes the SHOPIFY
// ADAPTER prepend a non-empty `product_type` to the title before either the classifier or the page
// ever sees it — "SuperVolt" becomes "Bicicleta Eléctrica SuperVolt", and "Loop Craft Kids 24""
// becomes "Bicicleta Loop Craft Kids 24"" (still correctly rejected: its `product_type` says
// "Bicicleta", never "Bicicleta eléctrica"). The flag is on for `voltbike`/`loopbikes` only — see
// `classes/retail/stores.ts` — and it moves the false-positive risk from "manual bike" to "the
// merchant's own `product_type` says Accesorio/Repuesto", which is exactly why `MONOPATIN_EXCLUDE`/
// `BICICLETA_EXCLUDE` below both reject a bare "accesorio"/"accesorios": once composed, "Accesorio de
// bicicleta eléctrica Canasto Central…" (a basket, loopbikes) would otherwise read as a real bicycle.
import type { EquiparCategory } from "../equipar/types";
import { UY_INTERIOR_ANCHORS } from "../facebook/anchors";

/**
 * `"monopatin electrico"`/`"monopatines electricos"`, `"motopatin electrico"` (voltbike's own name
 * for the same thing — its `product_type` says "Motopatín Eléctrico", composed onto the title by
 * `productTypeInTitle`), `"scooter electrico"`, `"patinete electrico"` (the Spain/import-listing
 * synonym — measured 2026-09-17 on MercadoLibre: "Patinete Eléctrico Adulto 430 W…", "Gotrax Patinete
 * Eléctrico A5…"), the English word order "electric scooter" (measured the same day: "Xiaomi Electric
 * Scooter 5 Pro Us Color Negro"), and `"e-scooter"`. Never a bare "monopatín"/"motopatín": that is
 * precisely the "sin motor" case the spec says never to publish as this category (a kick scooter, a
 * skateboard, a kid's toy) — measured cost of keeping the qualifier required: a seller who titles a
 * real electric scooter with NEITHER "eléctrico" NOR "electric" anywhere, and whose store does not say
 * so in `product_type` either ("Xiaomi Scooter 6 Pro", "Monopatin A Bateria Sgk6…", voltbike's own
 * "MONOPATN G2PRO" with blank `product_type`), is missed, and that is accepted on purpose rather than
 * loosen the gate that keeps "sin motor" out.
 */
const MONOPATIN_INCLUDE =
  /\b(mo[nt]opatin(es)? electric[oa]s?|scooter(s)? electric[oa]s?|electric scooter(s)?|patinete(s)? electric[oa]s?|e-?scooter(s)?)\b/;

/**
 * What a monopatín-eléctrico LISTING never is, checked against title+context (so a Shopify tag of
 * "Repuesto"/"Accesorio" still vetoes a title that happened to name the compatible product). Beyond
 * the shared `NOT_A_PRODUCT` (repuesto, cable, rueda, juguete, …), this file adds what that list does
 * not cover and this domain measured today: loose batteries, chargers, helmets, tyres/inner tubes,
 * conversion-kit language, a bare "accesorio(s)" (fix round 1: with `productTypeInTitle` composing
 * voltbike's `product_type: "Accesorio"` onto the title, "Accesorio Cargador 60V Motopatin" and
 * similar now REACH the include gate — mostly still fail it since they lack the electric qualifier
 * next to "motopatin", but this is the belt to that suspenders), and — the one the controller called
 * out by name — a moto electrifying the word "eléctrico" without being a monopatín at all (Supermotos'
 * "e-Yumbo" line, read in `docs/superpowers/specs/2026-09-17-movilidad-electrica-design.md` and the
 * research notes, sells under "Moto Eléctrica", never "Monopatín"). Triciclos y cuatriciclos eléctricos
 * son otro vehículo, no un monopatín, y la Intendencia de San José ya los regula aparte (decreto 3278
 * vs. 3279).
 *
 * Fix round 2 (reproduced by review): a rigid multi-word phrase that only matches with one exact
 * connector word is the same bug shape twice over — "kit de conversión" missed the far more common
 * "Kit Conversión Bicicleta Eléctrica 36v 350w" (no "de") and "convertir tu bicicleta" missed
 * "convertir bicicleta" (no "tu"/"la") — so both are replaced by the BARE word underneath the phrase
 * (`conversion`, `convertir`, and `matricula` for the same reason `con matricula` missed "matrícula
 * incluida"): a complete factory e-bike/e-scooter title essentially never says any of the three,
 * connector present or not, so there is nothing a bare match costs here.
 */
/**
 * Una PIEZA o un accesorio que abre el título, para cualquiera de las dos categorías.
 *
 * Medido el 22/9/2026 sobre los 622 avisos de la primera corrida publicada: 12 de ellos son
 * repuestos que pasaban `include` porque el título nombra el vehículo al que van ("Pantalla Lcd
 * Para Bicicleta Eléctrica", "Palanca De Freno Para E-bike", "Sprocket Trasero De Acero Para
 * E-bike Y Scooter", "Llantas Y Cámaras Para E-bike"). No es un detalle cosmético del directorio:
 * a $ 2.958 una pantalla entra a la banda por abajo y encabeza "las ofertas más baratas".
 *
 * La regla es la de `IS_A_PART` en autos, y por la misma razón: la pieza vale sólo si ABRE el
 * título. Probado también "abre un segmento" (después de `-`, `|` o `,`) sobre los mismos 622: de
 * los 10 avisos extra que marcaba, 9 son vehículos reales — "Monopatín Eléctrico Knex Urban |
 * Motor 800w", "Segway Ninebot F25 Patinete Eléctrico, Motor Potente De 30..." — así que el modo
 * segmento se descartó con la medición en la mano. El precio que paga la regla estricta es un
 * aviso de 622: "Y&trefen Ebike - Juego De Palanca De Freno Macho De 2 Pines", que antepone la
 * marca. Un falso negativo es una fila de más en el directorio; un falso positivo borra
 * monopatines reales de la banda.
 *
 * Y el 5/12/2026, cuando las bicis de Facebook leídas en pesos dejaron de encabezar "más baratas",
 * quedaron arriba piezas de MercadoLibre que la lista no conocía ("Rotor Disco Freno Bicicleta…",
 * "Plato Cadena…", "Espejos…", "Juego Guardabarros…", "Horquilla Trasera Ebike…"): se sumaron esas
 * palabras de apertura (y "juego" a secas, que ya cubre "juego de"), medidas contra las 2.967 filas
 * guardadas de las dos categorías — sólo marcan esas nueve piezas.
 *
 * El `^` funciona porque `matchesCategory` prueba `exclude` contra `norm(`${title} ${context}`)`,
 * que empieza exactamente donde empieza el título.
 */
const PIEZA_ABRE_EL_TITULO =
  /^(pantalla|panel|display|palanca|maneta|manija|pastilla|pastillas|faro|faros|sprocket|pinon|corona|biela|bielas|bolso|bolsa|mochila|canasto|canasta|llanta|llantas|camara|camaras|cubierta|cubiertas|neumatico|neumaticos|rueda|ruedas|guardabarro|guardabarros|cargador|cargadores|bateria|baterias|celda|celdas|controlador|acelerador|puno|punos|manubrio|asiento|sillin|portaequipaje|parrilla|soporte|funda|espejo|espejos|timbre|bocina|candado|bomba|inflador|motor|eje|rodamiento|tornillo|cable|cables|conector|velocimetro|odometro|casco|cascos|guantes|chaleco|alarma|gps|protector|cubre|adaptador|valvula|repuesto|repuestos|juego|proteccion|rotor|rotores|disco|discos|freno|frenos|plato|platos|amortiguador|amortiguadores|horquilla)\b/;

const MONOPATIN_EXCLUDE_WORDS =
  /\b(bateria|baterias|cargador|cargadores|casco|cascos|cubierta|cubiertas|neumatico|neumaticos|camara( de aire)?|conversion|convertir|kit|accesorio|accesorios|moto|motos|motoneta|ciclomotor|triciclo|triciclos|cuatriciclo|cuatriciclos|yumbo|homologad\w*|rifa|rifas|sorteo|empadronable|matricula|hoverboard|guante|guantes)\b/;

/** `"bicicleta electrica"`/`"bicicletas electricas"`, `"bici electrica"`, `"e-bike"`/`"ebike"`. Never
 * a bare "bicicleta": a normal pedal bike is not this category, and Loop's own catalogue tags a plain
 * kids' bike `bicinormal` right next to the electric ones — `product_type: "Bicicleta"`, never
 * "Bicicleta eléctrica", so `productTypeInTitle` never turns it into one. */
const BICICLETA_INCLUDE = /\b(bicicletas? electric[oa]s?|bici electric[oa]|e-?bike|ebike)\b/;

/**
 * Same reasoning as {@link MONOPATIN_EXCLUDE}: loose batteries, chargers, helmets, tyres/tubes,
 * conversion kits (a motor kit bolted to a normal frame is not a factory e-bike), plus triciclos y
 * cuatriciclos, which are not bicycles either. `lubricante` earned its spot by measurement
 * (2026-09-17, `loopbikes`): "Lubricante de Cadena Zefal eBike 120ml" is chain oil, not a bike, and it
 * matches `BICICLETA_INCLUDE` on the bare word "eBike" printed on the bottle. `accesorio`/`accesorios`
 * earned theirs the same day, fix round 1: loopbikes tags dozens of REAL accessories (baskets,
 * mirrors, footrests, phone mounts, racks) `product_type: "Accesorio de bicicleta eléctrica"`, which
 * `productTypeInTitle` composes onto the title as "Accesorio de bicicleta eléctrica Canasto Central…"
 * — that phrase contains "bicicleta eléctrica" adjacent and would otherwise pass `include` outright.
 *
 * Fix round 2: `kit de conversion`/`motor de conversion`/`convertir (tu|la) bicicleta` all missed the
 * connector-free phrasing a real listing is at least as likely to use ("Kit Conversión Bicicleta
 * Eléctrica 36v 350w", "Motor Conversión Bicicleta Eléctrica 350w") — see {@link MONOPATIN_EXCLUDE}
 * for the full reasoning. Replaced by the bare `conversion`/`convertir`; `convertidor` was already
 * bare and stays.
 */
const BICICLETA_EXCLUDE_WORDS =
  /\b(bateria|baterias|cargador|cargadores|casco|cascos|cubierta|cubiertas|neumatico|neumaticos|camara( de aire)?|conversion|convertidor|convertir|kit|accesorio|accesorios|triciclo|triciclos|cuatriciclo|cuatriciclos|lubricante|rifa|rifas|sorteo)\b/;

/** Explicit power/speed language, or an unambiguous off-road/dual-motor claim. Kept as `match` (a
 * plain regex over the title), not `numeric`, because `EquiparUnit` has no watts/km-per-hour unit and
 * this domain does not need one — a monopatín's title either says the number with its own unit right
 * there or it says nothing, and "nothing" correctly falls to `urbano`. */
const ALTO_RENDIMIENTO_MATCH =
  /\b([89]\d{2}|\d{4,5}) ?w(?:atts?)?\b|\b(4[5-9]|[5-9]\d) ?km\/?h\b|\btodo ?terreno\b|\bcross\b|\boff-?road\b|\bdoble motor\b|\bdual drive\b|\bfat ?tire\b/;

/**
 * "Juego de <pieza>" en CUALQUIER posición del título.
 *
 * Es el único falso negativo que dejaba {@link PIEZA_ABRE_EL_TITULO}: "Y&trefen Ebike - Juego De
 * Palanca De Freno Macho De 2 Pines" antepone la marca, así que la pieza no abre nada. No se
 * arregla aflojando el ancla —ya está medido que "abre un segmento" borra vehículos reales— sino
 * con una frase que por sí sola nunca describe un vehículo: un "juego de" seguido de una pieza es
 * un repuesto, esté donde esté. Medido sobre los mismos 622 avisos: marca ese aviso y ninguno más.
 */
const JUEGO_DE_PIEZAS =
  /\bjuego de (palanca|palancas|biela|bielas|llanta|llantas|camara|camaras|pastilla|pastillas|luces|luz|tornillo|tornillos|puno|punos|cable|cables|freno|frenos|pedal|pedales|guardabarro|guardabarros|espejo|espejos)\b/;

/**
 * Los accesorios de BICICLETA, que casi nunca abren el título con una pieza de la lista de arriba.
 *
 * Medido el 4/11/2026 sobre los 478 avisos frescos de bicicleta eléctrica: 30 eran luces,
 * portabicicletas, cadenas, frenos, pantallas, empuñaduras, mochilas, cestas y camisetas, y pasaban
 * `include` porque nombran la bici a la que van. Con el directorio ordenado por precio, encabezaban.
 * Las formas que tienen, y que una bici real no tiene nunca:
 *
 *   * "para / compatible con / apto para" + la palabra bici: "Set De Frenos Hidráulicos A Disco Para
 *     Bicicleta Eléctrica", "Cesto E-bike Retroceso Compatible Con Todas Las Bicicletas". Una bici es
 *     "para adultos" o "para niños", nunca "para bicicleta";
 *   * un accesorio que abre el título y no está en {@link PIEZA_ABRE_EL_TITULO} (luz, placas de freno,
 *     poste de asiento, cadena, cesto,
 *     portabicicletas, camiseta, remolque, medidor, indicador, conmutador, "set", "1 par"), o una marca
 *     seguida de la pieza ("Jadeshay Bike Acelerador 36v", "Bafang Pantalla De Bicicleta Electrica");
 *   * un sustantivo de accesorio de las importaciones en inglés ("E-bike Headlight", "Bike Handlebar
 *     Holder", "Hitch Rack", "Battery Anchor Bracket") o una empuñadura, sólo si el título NO abre con
 *     "Bicicleta"/"Bici" — "Bicicleta Eléctrica Rodado 20 + Holder Para Celular" es una bici que trae
 *     el soporte (revisión de rama, 4/11/2026) —, y en cualquier lugar los que ninguna bici lleva
 *     (portabicicletas, camiseta, el chip que quita el límite de velocidad);
 *   * Facebook: "cambio por bici eléctrica", "permuto por bici electrica" — es OTRA cosa que el
 *     vendedor ofrece a cambio de una bici eléctrica. "Bici Eléctrica Permuto Por Bici De Montaña" sí
 *     es una bici: lo que sigue a "por" no es eléctrico.
 *
 * Medido sobre los mismos 478: 34 fuera, cero bicis reales. Quedan adentro, a propósito, las que
 * nombran un accesorio que traen ("Rodado 26 Nakto 250w 32km/h C/ Canasto", "Fat Bike Luz Señaleros"):
 * por eso "luz", "canasto" y "cesta" sólo cuentan si ABREN el título.
 */
const BICI_ACCESORIO =
  /\b(?:para|compatibles? con|apto para)\s+(?:(?:tu|la|su|el|una|todas las|\d+)\s+)?(?:bicicletas?|bicis?|e-?bikes?|ebikes?|bicycles?|cadena)\b|^(?:luz|luces|placas?|poste|cadena|cadenas|cesta|cesto|portabicicletas?|porta ?bicis?|camiseta|remolque|medidor|indicador|conmutador|set|chip|1 par)\b|^\S+ (?:bike |e-?bike )?(?:acelerador|pantalla|display|controlador|cargador|bateria)\b|^(?!bicicletas?\b|bicis?\b).*\b(?:headlights?|headlamp|taillights?|holder|bracket|stabilizer|hitch|apparel|empunaduras?)\b|\b(?:portabicicletas?|camiseta|deslimitador|speedbox)\b|\b(?:cambio|cambia|permuto|permuta) por (?:una? )?(?:bici|bicicleta) electric/;

/** Las dos listas de palabras, cada una con las dos reglas de pieza. */
const MONOPATIN_EXCLUDE = new RegExp(
  `${PIEZA_ABRE_EL_TITULO.source}|${JUEGO_DE_PIEZAS.source}|${MONOPATIN_EXCLUDE_WORDS.source}`
);
const BICICLETA_EXCLUDE = new RegExp(
  `${PIEZA_ABRE_EL_TITULO.source}|${JUEGO_DE_PIEZAS.source}|${BICICLETA_EXCLUDE_WORDS.source}|${BICI_ACCESORIO.source}`
);

export const MOVILIDAD_CATEGORIES: EquiparCategory[] = [
  {
    key: "monopatin-electrico",
    label: "Monopatín eléctrico",
    room: "movilidad",
    tier: "B",
    regime: "modelo",
    reason:
      "No es una necesidad de la casa, es transporte: entra cuando el resto de la lista ya está resuelto.",
    usedOk: true,
    usedNote:
      "La batería es lo que se degrada; un monopatín usado sin fecha ni ciclos de carga declarados es una apuesta.",
    variants: [
      {
        key: "infantil",
        label: "Infantil",
        match: /\b(infantil|para (ninos?|ninas?|chicos))\b/,
        rank: 1,
      },
      { key: "urbano", label: "Urbano o estándar", fallback: true, rank: 2 },
      {
        key: "alto-rendimiento",
        label: "Alto rendimiento (potencia o velocidad declarada)",
        match: ALTO_RENDIMIENTO_MATCH,
        rank: 3,
      },
    ],
    include: MONOPATIN_INCLUDE,
    exclude: MONOPATIN_EXCLUDE,
    urlHint: /(monopatin|scooter-electric|e-scooter)/i,
    storeQueries: ["monopatin electrico", "monopatin", "scooter electrico"],
    mlQueries: [
      "monopatin electrico",
      "monopatin electrico adultos",
      "monopatin electrico xiaomi",
      "monopatin electrico ninebot",
      "scooter electrico",
      "monopatin electrico plegable",
    ],
    // "scooter electrico" is the same thing in the seller's words (MONOPATIN_INCLUDE already takes it).
    fbQueries: ["monopatin electrico", "scooter electrico"],
    // 2026-10-14, 30 scrolls each, accepted adverts the directory was not showing after the two
    // wordings: up to $ 15.000 73, over 85. "monopatin xiaomi" added 4 and stays out.
    fbPriceBands: [[1, 15_000], [15_000, 200_000]],
    fbAnchors: UY_INTERIOR_ANCHORS,
  },
  {
    key: "bicicleta-electrica",
    label: "Bicicleta eléctrica",
    room: "movilidad",
    tier: "B",
    regime: "commodity",
    reason:
      "Igual que el monopatín: transporte, no infraestructura de la casa. Entra cuando hay resto.",
    usedOk: true,
    usedNote: "Pedí la fecha y los ciclos de carga de la batería: es la pieza que decide si el precio es bueno.",
    variants: [
      // Primera: una bici de equilibrio de $ 15.000 plegable o "urbana" corría la banda de las de
      // adulto (medido 4/11/2026: seis avisos así en 478). Sólo por palabra, nunca por rodado: la
      // Gyroor C3 de 14″ es plegable para adultos.
      {
        key: "infantil",
        label: "Infantil o de equilibrio",
        match: /\b(infantil|para (ninos?|ninas?|chicos)|de (equilibrio|balance|balanceo))\b/,
        rank: 0,
      },
      { key: "plegable", label: "Plegable", match: /\bplegable\b/, rank: 1 },
      { key: "urbana", label: "Urbana o paseo", fallback: true, rank: 2 },
      { key: "montana", label: "Montaña", match: /\bmontana\b|\bmtb\b/, rank: 3 },
      { key: "carga", label: "De carga (cargo bike)", match: /\bde carga\b|\bcargo\b/, rank: 4 },
    ],
    include: BICICLETA_INCLUDE,
    exclude: BICICLETA_EXCLUDE,
    urlHint: /(bicicleta-electric|bici-electric|e-?bike)/i,
    storeQueries: ["bicicleta electrica", "bici electrica", "ebike"],
    mlQueries: [
      "bicicleta electrica",
      "bicicleta electrica plegable",
      "bicicleta electrica montana",
      "bicicleta electrica urbana",
      "e-bike",
      "bicicleta electrica carga",
    ],
    fbQueries: ["bicicleta electrica", "bici electrica"],
    // Same measurement: up to $ 30.000 15, over 42 (the expensive ones the wordings rank last).
    // "e-bike" lists 36 cards in all and stays out.
    fbPriceBands: [[1, 30_000], [30_000, 300_000]],
    fbAnchors: UY_INTERIOR_ANCHORS,
  },
];

export const MOVILIDAD_BY_KEY = new Map(MOVILIDAD_CATEGORIES.map((category) => [category.key, category]));

/**
 * Stores `sync_movilidad.ts` (Task 3) will actually harvest — every store registered in
 * `classes/retail/stores.ts` for this domain that measured at least one real accepted product through
 * the actual `matchesCategory()` gate (`scripts/oneoff/movilidad_dry_run.ts`, not a guess from the
 * storefront's own category page).
 *
 * Measured 2026-09-17: `delcar` (3 monopatines, 9 bicicletas, all titled "… Eléctric[oa] …"),
 * `superbikers` (2 monopatines), `covercompany` (already in the shared registry for other consumers; a
 * full scan of its ~1.750-product catalogue found 6 "Monopatin electrico Xiaomi MI Electric Scooter
 * 5/6 …" listings — no bicicletas eléctricas). Fix round 1, same day: `voltbike` and `loopbikes`
 * initially measured ZERO — their real inventory is titled by bare brand/model with the type only in
 * Shopify's `product_type` — and are now IN this list with `productTypeInTitle: true` set on both (see
 * `classes/retail/stores.ts`): `voltbike` re-measured at 6 accepted (5 bicicletas, 1 monopatín),
 * `loopbikes` at 12 (bicicletas only), with none of their many "Accesorio"/"Repuesto"/"Accesorio de
 * bicicleta eléctrica" listings slipping through.
 */
export const MOVILIDAD_STORE_KEYS = ["delcar", "superbikers", "covercompany", "voltbike", "loopbikes"] as const;
