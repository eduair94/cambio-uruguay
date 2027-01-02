// Public wire contract of the used-car directory. app/utils/carsPublic.ts mirrors this file and
// tests/autos/contracts.test.ts fails when the two drift.
import type { AdvertFacts } from "../advertfacts/types";

export type PublicCarCurrency = "USD" | "UYU";
export type PublicCarFuel = "nafta" | "diesel" | "electrico" | "hibrido" | "gnc";
export type PublicCarTransmission = "manual" | "automatica";
export type PublicCarSeller = "dealer" | "private";
/**
 * Fuel consumption in litres per 100 km. `basis` says where the figure comes from: "advert" = this
 * advert states it; the rest are estimates from what OTHER sellers state, one figure per seller — same
 * model and engine, same model, or (coarse) same fuel and displacement. `sellers` = how many sellers
 * stand behind an estimate.
 */
export interface PublicCarFuelEconomy {
  litersPer100Km: number;
  city: number | null;
  highway: number | null;
  combined: number | null;
  basis: "advert" | "model_engine" | "model" | "engine_class";
  sellers: number | null;
}

/**
 * La carrocería del auto. `basis` dice de dónde sale: "advert" = lo declara ESTE aviso (su ficha
 * propia, o la palabra que el vendedor escribió en el título); "model" = no lo declara, y es la
 * carrocería que muestran las fichas de los demás avisos de su mismo modelo. Un auto sin carrocería
 * no lleva este campo y nunca cumple un filtro de carrocería.
 */
export type PublicCarBodyType =
  | "sedan" | "hatchback" | "suv" | "pickup" | "rural" | "furgon" | "monovolumen" | "coupe" | "cabriolet";
export interface PublicCarBody {
  type: PublicCarBodyType;
  basis: "advert" | "model";
}

/** Medidas exteriores en milímetros (classes/autos/dimensions.ts). */
export interface PublicCarDimensions {
  lengthMm: number;
  widthMm: number | null;
  heightMm: number;
  wheelbaseMm: number | null;
  basis: "advert" | "model_year" | "model" | "reference";
  sellers: number | null;
  /** basis "reference": el artículo de en.wikipedia de esa generación. */
  article?: string | null;
  /** El largo que dice la ficha del aviso cuando la referencia la contradice. */
  statedLengthMm?: number | null;
}

/** El tamaño del auto entre los de su mismo tipo (classes/autos/size.ts). */
export type PublicCarSizeType = "mini" | "chico" | "mediano" | "grande" | "muy_grande";
export interface PublicCarSize {
  type: PublicCarSizeType;
  basis: "advert" | "model";
}

/**
 * Un ensayo de Latin NCAP (classes/autos/ncap.ts): `stars` es la nota única de los protocolos 2020+;
 * los de 2010 y 2016 calificaban por separado al ocupante adulto y al niño (`adult` / `child`).
 */
export interface PublicCarSafetyTest {
  stars: number | null;
  adult: number | null;
  child: number | null;
  year: number;
  protocol: number | null;
  title: string;
  url: string;
  note: string | null;
}

export interface PublicCarSafety {
  current: PublicCarSafetyTest[];
  older: PublicCarSafetyTest[];
  readAt: string;
}

/** El ciclo con que se midió la autonomía, si el aviso lo escribe. */
export type PublicCarRangeCycle = "NEDC" | "WLTP" | "CLTC";
export type PublicCarConnector = "tipo2" | "ccs2" | "gbt" | "tipo1" | "chademo" | "schuko";
/**
 * Autonomía, batería y carga de un eléctrico (classes/autos/electric.ts). `basis`: "advert" = lo dice este
 * aviso; "version" = lo registrado en URSEA para la versión que nombra; "model" = para su modelo, cuyas
 * versiones dan casi lo mismo; "sellers" = lo que dicen otros vendedores del mismo modelo.
 */
export interface PublicCarEv {
  range: { km: number; basis: "advert" | "version" | "model" | "sellers"; cycle: PublicCarRangeCycle | null } | null;
  battery: { kwh: number; basis: "advert" | "version" | "model" } | null;
  /** Sólo los de la ficha del aviso. */
  connectors: PublicCarConnector[];
  /** La carga que dice el aviso: hasta una hora es rápida; más, la de casa. */
  charge: { minutes: number; speed: "fast" | "slow" } | null;
}

/** Lo que Mercado Libre archiva bajo "Control de tracción": la tracción del auto. */
export type PublicCarDrivetrain = "delantera" | "trasera" | "4x4" | "4x2" | "integral";
/**
 * Lo que el aviso no declara y los demás vendedores de su modelo declaran todos igual
 * (classes/autos/modelFacts.ts). Nunca entra en una cohorte de precio ni cumple un filtro.
 */
export interface PublicCarModelFact<T> {
  value: T;
  basis: "version" | "model_year" | "model";
  sellers: number;
}
export interface PublicCarModelFacts {
  doors: PublicCarModelFact<number> | null;
  transmission: PublicCarModelFact<PublicCarTransmission> | null;
  engine: PublicCarModelFact<string> | null;
  seats: PublicCarModelFact<number> | null;
  drivetrain: PublicCarModelFact<PublicCarDrivetrain> | null;
}
export type PublicCarSteering = "hidraulica" | "electrica" | "asistida" | "mecanica";
/** El equipamiento que la ficha del aviso marca con Sí o No (classes/autos/specs.ts). */
export type PublicCarEquipment =
  | "abs" | "control_estabilidad" | "control_traccion" | "airbag_conductor" | "airbag_pasajero" | "isofix" | "alarma"
  | "blindado" | "camara_retroceso" | "sensor_estacionamiento" | "estacionamiento_automatico" | "sensor_lluvia"
  | "faros_antiniebla" | "faros_automaticos" | "tercera_luz_freno" | "alarma_luces"
  | "aire_acondicionado" | "climatizador" | "piloto_automatico" | "computadora_abordo" | "cristales_electricos"
  | "cierre_centralizado" | "cierre_automatico_vidrios" | "apertura_remota_baul" | "tapizado_cuero"
  | "asientos_calefaccionados" | "techo_solar" | "porta_vasos"
  | "bluetooth" | "apple_carplay" | "android_auto" | "usb" | "entrada_auxiliar" | "am_fm" | "cd" | "dvd" | "mp3"
  | "comando_volante"
  | "llantas_aleacion" | "porta_equipaje" | "defensa_delantera" | "desempanador_trasero" | "limpia_luneta"
  | "rueda_auxilio";

/**
 * La ficha técnica del aviso, y SÓLO del aviso: nada acá se estima. Sale de la tabla de la página
 * propia de Mercado Libre leída en `readAt`; los demás portales no tienen ficha leída y no la llevan.
 * Cada cifra es null cuando la ficha no la trae o cuando no puede ser la de un auto.
 */
export interface PublicCarSpecs {
  readAt: string;
  powerHp: number | null;
  valvesPerCylinder: number | null;
  gears: number | null;
  drivetrain: PublicCarDrivetrain | null;
  steering: PublicCarSteering | null;
  fuelTankL: number | null;
  trunkL: number | null;
  lengthMm: number | null;
  heightMm: number | null;
  widthMm: number | null;
  wheelbaseMm: number | null;
  seats: number | null;
  /** Lo que la ficha marca con "Sí", en el orden de classes/autos/specs.ts. */
  equipment: PublicCarEquipment[];
  /** Lo que la ficha marca con "No": el vendedor dice que el auto no lo tiene. */
  missing: PublicCarEquipment[];
  singleOwner: boolean | null;
  acceptsTrade: boolean | null;
  negotiable: boolean | null;
  mechanicalWarranty: boolean | null;
  factoryWarranty: boolean | null;
}

export type PublicCarFlag = "damaged" | "financing" | "foreign_plate" | "paperwork" | "price_mismatch" | "recovered";
export type PublicCarTier = "strict" | "exploratory";
export type PublicCarSource =
  | "mercadolibre" | "facebook" | "clasiautos" | "julio" | "shoppingdeautos" | "carper" | "fidocar" | "carone"
  | "motorlider" | "duenodirecto" | "marca" | "concesionaria";

export interface PublicCarReference {
  priceUsd: number;
  basis: "version" | "year";
  updatedAt: string;
}

/**
 * La patente anual de un auto, ANTES de bonificaciones. `basis`: "advert" = la declara este aviso (con
 * el contado y la cuota, y las dos cifras cierran); "model_year" = mediana de lo que declaran otros
 * avisos del mismo modelo y año; "model" = la fórmula del SUCIVE sobre el precio pedido, corregida por
 * lo que declaran avisos del mismo modelo a tres años; "price" = la misma fórmula con la corrección
 * general; "band" = los montos fijos de los modelos 1991 o anteriores; "new" = la regla de un 0 km
 * (5 % del precio sin IVA; un eléctrico, 3 a 5 % según su valor), sobre el precio pedido.
 */
export type PublicCarPatenteBasis = "advert" | "model_year" | "model" | "price" | "band" | "new";
export interface PublicCarPatente {
  annualUyu: number;
  basis: PublicCarPatenteBasis;
  adverts: number | null;
  sellers: number | null;
}
/** La cobertura sumada al costo: "soa" es sólo el seguro obligatorio. */
export type PublicCarCover = "soa" | "terceros" | "total";
/** Costo de bolsillo por mes con 8.000, 12.000 y 20.000 km por año, según la cobertura. */
export type PublicCarMonthlyKey = `${PublicCarCover}${8 | 12 | 20}`;
export interface PublicCarOwnership {
  patente: PublicCarPatente;
  /** null cuando la corrida no tuvo precios de combustible; una cobertura sin rango medido no está. */
  monthly: Partial<Record<PublicCarMonthlyKey, number>> | null;
}
/** Lo que declaran los avisos de un modelo y año sobre su patente. */
export interface PublicCarPatenteYear {
  year: number;
  electric: boolean;
  medianUyu: number;
  minUyu: number;
  maxUyu: number;
  adverts: number;
  sellers: number;
}
/** Lo que los avisos declaran de seguro voluntario, por año, para autos de hasta `maxUsd`. */
export interface PublicCarInsuranceBand {
  maxUsd: number | null;
  p25: number;
  median: number;
  p75: number;
  adverts: number;
  /** De cuántos vendedores distintos. */
  sellers?: number;
  /** Cuántos avisos son del vendedor que más declara. */
  topSeller?: number;
  /** Con cuántos avisos del mismo combustible (híbrido o eléctrico) se ajustó la franja general. */
  fuel?: PublicCarInsuranceFuel;
  /** Con cuántos avisos de la zona del aviso se ajustó el todo riesgo (sólo con el departamento conocido). */
  zone?: PublicCarInsuranceZoneFactor;
}
/** Cuánto declaran unos avisos contra la franja general del mismo precio (1,05 = 5 % más). */
export interface PublicCarInsuranceFactor {
  factor: number;
  adverts: number;
  sellers: number;
}
/** Un combustible (híbrido o eléctrico) contra uno a nafta o diésel del mismo precio. */
export type PublicCarInsuranceFuel = PublicCarInsuranceFactor;
/** Las tres zonas del BSE: Montevideo, Canelones (área metropolitana) y el resto del país. */
export type PublicCarInsuranceZone = "montevideo" | "canelones" | "interior";
/** Los avisos de una zona contra la franja de todo el país, con la zona que es. */
export interface PublicCarInsuranceZoneFactor extends PublicCarInsuranceFactor {
  zone: PublicCarInsuranceZone;
}
/** Desde qué año y qué precio hay avisos que declaran un todo riesgo. */
export interface PublicCarInsuranceFrom {
  year: number;
  priceUsd: number;
}
/** La base de los costos que no son de un auto en particular. */
export interface PublicCarCostBase {
  /** Cuánto más declaran los avisos que la fórmula aplicada al precio pedido (1,14 = 14 % más). */
  patenteFactor: number;
  patenteAdverts: number;
  patenteSellers: number;
  insuranceTotal: PublicCarInsuranceBand[];
  insuranceTerceros: PublicCarInsuranceBand | null;
  /** Sólo los combustibles con muestra; sin la clave, vale la franja general. */
  insuranceFuel?: Partial<Record<"hibrido" | "electrico", PublicCarInsuranceFuel>>;
  /** Todo riesgo por zona, sólo las zonas con muestra; sin la clave, vale la franja del país. Terceros no tiene. */
  insuranceZone?: Partial<Record<PublicCarInsuranceZone, PublicCarInsuranceFactor>>;
  /** Más viejo o más barato que esto nadie declara un todo riesgo: no se ofrece. */
  insuranceFrom?: PublicCarInsuranceFrom | null;
  insuranceAdverts: number;
}

/** Dónde está y qué es un daño visto en una foto (lista cerrada en classes/autos/llm/vision.ts). */
export type PublicCarDamageZone =
  | "paragolpes_delantero" | "paragolpes_trasero" | "capot" | "techo" | "baul" | "puerta" | "guardabarros"
  | "lateral" | "zocalo" | "optica" | "parabrisas" | "vidrio" | "espejo" | "llanta" | "interior" | "tablero" | "motor";
export type PublicCarDamageKind =
  | "abolladura" | "rayon" | "pintura" | "oxido" | "rotura" | "pieza_faltante" | "vidrio_roto" | "desgaste"
  | "golpe_estructural" | "airbag";
/**
 * Lo que una IA vio en las fotos del propio aviso: cada daño con LA FOTO que lo muestra, para que el
 * lector la mire y juzgue. Nunca un rótulo ni texto libre del modelo. `items: []` con `damage:
 * "ninguno"` = se miró y no se vio ninguno.
 */
export interface PublicCarPhotoInspection {
  readAt: string;
  photos: number;
  damage: "ninguno" | "leve" | "grave" | "no_se_ve";
  items: Array<{ picture: string; zone: PublicCarDamageZone; kind: PublicCarDamageKind; severity: "leve" | "grave" }>;
}

/**
 * Qué tan cerca está lo que pide el aviso de lo que pagaría una automotora: "debajo" = pide menos que
 * eso; "cerca" = hasta 10 % arriba; "negociable" = hasta 25 %; "lejos" = más.
 */
export type PublicCarDealerFit = "debajo" | "cerca" | "negociable" | "lejos";
/**
 * Cuánto pagaría una automotora por el auto: una ESTIMACIÓN armada con lo medido en los avisos y tres
 * supuestos declarados (margen, costo de capital, preparación base). Cada componente viaja para que
 * la ficha muestre la cuenta entera (classes/autos/dealerOffer.ts).
 */
export interface PublicCarDealerOffer {
  version: 1;
  /** Dólares, redondeados a 100: `low` con el margen alto, `high` con el bajo. */
  low: number;
  mid: number;
  high: number;
  /** precio pedido / mid − 1. */
  gap: number;
  fit: PublicCarDealerFit;
  /** El precio de mercado de ESTE auto: la mediana pedida de su cohorte limpia, corregida por sus km. */
  value: { usd: number; basis: "version" | "year"; n: number; kmFactor: number | null };
  /** Cuánto más pide una automotora que un particular por el mismo modelo y año (medido). */
  dealerPremium: { share: number; basis: "model" | "market"; cohorts: number | null };
  /** A cuánto la publicaría la automotora: valor × (1 + premio). */
  listUsd: number;
  /** Lo que se rebaja un aviso cuando se rebaja (medido), y a cuánto se vendería con eso. */
  negotiationCut: number;
  resaleUsd: number;
  /** Días hasta venderlo: un supuesto declarado (los avisos no miden lo que tarda una automotora en revender). */
  holding: { days: number; measured: boolean; monthlyRate: number; usd: number };
  /** Preparación (lavado, service, detalles): base supuesta × índice de repuestos MEDIDO del modelo. */
  preparation: { usd: number; baseUsd: number; partsIndex: number | null };
  /**
   * El daño visto en las fotos, valuado con lo que se pide de menos por los avisos que DECLARAN un daño
   * así contra los mismos autos limpios. "sin_revisar" = las fotos todavía no se miraron.
   */
  damage: { level: "ninguno" | "leve" | "grave" | "sin_revisar"; share: number; adverts: number; usd: number };
  /** El margen bruto que se le deja a la automotora (supuesto): `low` arma `high` y al revés. */
  margin: { low: number; high: number };
  /** El vendedor escribe que el precio se negocia ("negociable", "escucho ofertas"). */
  saysNegotiable: boolean;
}

export type PublicCarSaleSpeedTier = "fast" | "normal" | "slow";

/**
 * Velocidad de venta estimada (classes/autos/saleSpeed.ts): no son días, porque Mercado Libre vence
 * los avisos a los 30 y eso corta la medición; es cuántos de cada 100 autos como éste se van antes
 * de las 4 semanas sin volver a publicarse.
 */
export interface PublicCarSaleSpeed {
  tier: PublicCarSaleSpeedTier;
  /** 0..1, redondeado al por ciento. */
  share: number;
  /** De qué sale la tasa de base: el propio modelo o, con pocos avisos del modelo, su marca. */
  basis: "model" | "brand";
  /** Avisos observados de esa base. */
  adverts: number;
}

/**
 * Lo que sale 0 km un auto como éste, y cuánto menos (o más) pide el usado. `basis: "version"`: hay 0 km
 * de su misma versión y `priceUsd` es la mediana de lo que piden; `"model"`: no la hay, y es el 0 km más
 * barato de su modelo que respaldan la tienda oficial o dos vendedores (classes/autos/newCars.ts).
 */
export interface PublicCarNewPrice {
  priceUsd: number;
  basis: "version" | "model";
  /** Año del 0 km con el que se compara: siempre el del usado. */
  year: number;
  adverts: number;
  sellers: number;
  /** 0 km menos usado, en dólares; negativo si el usado pide más. */
  gapUsd: number;
  /** La misma diferencia sobre el precio 0 km: 0,31 = pide 31 % menos. */
  gap: number;
}

/**
 * Al revés, en un 0 km: lo que se pide por un usado del mismo modelo y año (mediana de tres vendedores
 * o más; "version", además de la misma versión). La diferencia es sobre el precio de este 0 km.
 */
export interface PublicCarUsedPrice {
  priceUsd: number;
  basis: "version" | "model";
  year: number;
  adverts: number;
  /** Este 0 km menos el usado, en dólares; negativo si el usado pide más. */
  gapUsd: number;
  gap: number;
}

export interface PublicCarListing {
  key: string;
  source: PublicCarSource;
  sourceName: string;
  brand: string;
  brandSlug: string;
  model: string;
  modelSlug: string;
  marketSlug: string;
  title: string;
  year: number;
  km: number | null;
  price: number;
  /**
   * What the portal lists when it is NOT the car's price: the advert states a cash price ("US$12990
   * Contado") and `price` is that one; the listed number was the down payment. Null otherwise.
   */
  listedPrice: number | null;
  currency: PublicCarCurrency;
  priceUsd: number;
  priceConverted: boolean;
  currencyInferred: boolean;
  transmission: PublicCarTransmission | null;
  fuel: PublicCarFuel | null;
  fuelEconomy: PublicCarFuelEconomy | null;
  /** Autonomía, batería y carga; ausente en uno a combustión y en filas anteriores al 2026-12-31. */
  ev?: PublicCarEv | null;
  /** Lo que cuesta tenerlo, precalculado por la corrida; ausente en filas anteriores al 2026-12-03. */
  ownership?: PublicCarOwnership | null;
  body: PublicCarBody | null;
  /** Puertas y color: sólo si los declara la ficha propia del aviso. */
  doors: number | null;
  color: string | null;
  /** Medidas exteriores: de la ficha del aviso, o "≈" del consenso de su modelo (classes/autos/dimensions.ts). */
  dimensions: PublicCarDimensions | null;
  /** Muy chico, chico, mediano…: sale de las medidas, así que sin medidas no hay tamaño. */
  size: PublicCarSize | null;
  /** Sólo lo sirve la ficha, como las medidas. */
  modelFacts: PublicCarModelFacts | null;
  /** Las estrellas de Latin NCAP que le aplican al auto, o null si ningún ensayo le aplica sin dudas. */
  safety: PublicCarSafety | null;
  engine: string | null;
  trim: string | null;
  department: string | null;
  neighborhood: string | null;
  sellerType: PublicCarSeller | null;
  dealerName: string | null;
  picture: string | null;
  pictureCount: number | null;
  /** La galería del propio aviso (hasta 6, del host de fotos de su fuente); sólo la sirve la ficha. */
  pictures: string[];
  permalink: string;
  firstSeen: string;
  lastSeen: string;
  priceDrop: { from: number; currency: PublicCarCurrency; since: string } | null;
  flags: PublicCarFlag[];
  /** What the advert itself declares about the car, quoted. Empty for almost every row. */
  risks: PublicCarRisk[];
  opportunity: { tier: PublicCarTier; gap: number; median: number; n: number } | null;
  reference: PublicCarReference | null;
  /** La ficha técnica del aviso (sólo Mercado Libre); sólo la sirve la ficha, las listas no. */
  specs: PublicCarSpecs | null;
  /** Hay un teléfono publicable para este aviso; se pide aparte, a /api/cars/contact/<key>. */
  hasContact?: boolean;
  /** Cuánto pagaría una automotora y qué tan cerca está el precio pedido; ausente antes del 2026-12-11. */
  dealerOffer?: PublicCarDealerOffer | null;
  /** Qué tan rápido se van los autos como éste (classes/autos/saleSpeed.ts). Null sin modelo ni marca medidos. */
  saleSpeed?: PublicCarSaleSpeed | null;
  /** Repuestos de su modelo y año (classes/autos/repuestosGrade.ts). Null sin calificación. */
  parts?: PublicCarPartsGrade | null;
  /** El puntaje de sus dueños (classes/carreviews). Null si el modelo todavía no juntó opiniones suficientes. */
  review?: PublicCarReviewGrade | null;
  /** Lo que dice el texto del aviso: cómo se paga y qué promete (classes/advertfacts). Null si no dice nada de eso. */
  advert?: AdvertFacts | null;
  /** Los daños que se ven en las fotos del aviso, cada uno con su foto; sólo la sirve la ficha. */
  photoInspection?: PublicCarPhotoInspection | null;
  /** Ausente en un usado; "new" en un 0 km (colección `carnewcatalog`). */
  condition?: "new";
  /** Sólo en un 0 km: lo publica la tienda oficial de la marca, o el precio es «desde». */
  official?: boolean;
  priceFrom?: boolean;
  /** Sólo en un 0 km: el sitio no dice de qué año es, y `year` lleva el año en curso. */
  yearInferred?: boolean;
  /** Cuánto sale 0 km y la diferencia; null si su modelo no se vende 0 km en ese año. */
  newPrice?: PublicCarNewPrice | null;
  /** Sólo en un 0 km: lo que se pide por uno usado de su mismo modelo y año. */
  usedPrice?: PublicCarUsedPrice | null;
}

/** Un teléfono del vendedor: `value` se marca ("+59899123456", "08002525"), `display` se lee. */
export interface PublicCarContactPhone {
  value: string;
  display: string;
  mobile: boolean;
}

/**
 * Cómo contactar al vendedor de UN aviso, pedido aparte y con un clic: nunca viaja con el catálogo.
 * "advert_text" = lo escribió el vendedor en el texto público de su aviso (`sourceUrl` es el aviso);
 * "dealer_site" = el número comercial de la automotora en su propia web (`sourceUrl` es esa página).
 * "dealer_branch" = la línea comercial de la sucursal identificada en este aviso de Mercado Libre.
 */
export interface PublicCarContact {
  key: string;
  origin: "advert_text" | "dealer_site" | "dealer_branch" | "ml_session";
  phones: PublicCarContactPhone[];
  sourceUrl: string;
  observedAt: string;
  /** Nombre de la automotora que publica el número comercial. */
  dealerName: string | null;
  /** Sólo para "dealer_branch". El nombre proviene de la lista de sucursales verificadas. */
  branchOffice?: string;
  /** Aviso de Mercado Libre: cuántos autos de la web de la automotora publica también esa cuenta. */
  accountTwins: number | null;
}

export interface PublicCarModelSummary {
  slug: string;
  brand: string;
  model: string;
  listings: number;
}

export interface PublicCarSourceCoverage {
  source: PublicCarSource;
  name: string;
  listings: number;
  duplicates: number;
  lastReadAt: string | null;
  ok: boolean;
}

export interface PublicCarCatalogMeta {
  key: "uy-cars";
  generatedAt: string;
  freshDays: number;
  /** The rows carry `advert` (classes/advertfacts). */
  advertFacts?: true;
  sourceCoverage: "partial";
  listings: number;
  usdUyu: number;
  lastFullReadAt: string | null;
  lastReadAt: string | null;
  reportedTotal: number | null;
  opportunities: number;
  models: PublicCarModelSummary[];
  sources: PublicCarSourceCoverage[];
}

/** Un modelo que se vende 0 km, contra lo que piden por uno usado del mismo año. */
export interface PublicCarNewModel {
  slug: string;
  brandSlug: string;
  brand: string;
  model: string;
  /** Avisos 0 km vigentes y cuántos vendedores los publican. */
  listings: number;
  sellers: number;
  /** Lo que sale 0 km; null si ningún precio tiene respaldo suficiente. */
  fromUsd: number | null;
  /** El año de ese 0 km; null si su web no lo dice. */
  fromYear?: number | null;
  /** El usado del mismo año que ese 0 km, con tres vendedores o más. */
  used: { year: number; medianUsd: number; n: number; gap: number } | null;
}

export interface PublicCarNewCatalogMeta {
  key: "uy-cars-new";
  generatedAt: string;
  freshDays: number;
  listings: number;
  usdUyu: number;
  lastReadAt: string | null;
  reportedTotal: number | null;
  models: PublicCarNewModel[];
}

export interface PublicCarMarketRow {
  year: number;
  trim: string | null;
  engine: string | null;
  transmission: PublicCarTransmission | null;
  n: number;
  sellers: number;
  p25: number;
  median: number;
  p75: number;
  kmMedian: number;
}

export interface PublicCarGuideVersion {
  name: string;
  priceUsd: number;
}

export interface PublicCarGuideYear {
  year: number;
  averageUsd: number | null;
  versions: PublicCarGuideVersion[];
}

/** Una versión que nombran dos avisos o más del modelo. */
export interface PublicCarModelTrim {
  name: string;
  n: number;
  /** El más barato entre los que cuentan para el precio; null si ninguno de ellos cuenta. */
  fromUsd: number | null;
  yearFrom: number;
  yearTo: number;
  /** Buscar la versión en el directorio devuelve exactamente estos avisos. */
  searchable: boolean;
}

/** Un año de un modelo: todos sus avisos vigentes (classes/autos/modelAvailability.ts). */
export interface PublicCarModelYear {
  year: number;
  n: number;
  /** El más barato entre los que cuentan para el precio; null si ninguno de ellos cuenta. */
  fromUsd: number | null;
  /** La de uno de esos avisos; null si ninguno trae una que sirva. */
  photo: string | null;
}

/** Lo que hoy se ofrece de un modelo (classes/autos/modelOffer.ts). */
export interface PublicCarModelOffer {
  /** Avisos que cuentan para el precio: sin moneda deducida, riesgo declarado ni precio increíble. */
  n: number;
  fromUsd: number;
  medianUsd: number;
  toUsd: number;
  /** Los años de todos los avisos vigentes. */
  yearFrom: number;
  yearTo: number;
  /** La carrocería de la mayoría; null si el modelo se reparte entre varias. */
  body: PublicCarBodyType | null;
  cheapestKey: string;
  lowestKmKey: string | null;
  newestKey: string;
  trims: PublicCarModelTrim[];
}

export interface PublicCarMarketSnapshot {
  version: 1;
  slug: string;
  brand: string;
  model: string;
  brandSlug: string;
  modelSlug: string;
  generatedAt: string;
  listings: number;
  /** La oferta de hoy; ausente en los snapshots anteriores al 2026-12-26, null con menos de tres avisos limpios. */
  offer?: PublicCarModelOffer | null;
  /** La foto del modelo, de un aviso vigente; ausentes las dos en los snapshots anteriores al 2026-12-27. */
  photo?: string | null;
  /** Los años con avisos, del más nuevo al más viejo; suman `listings`. */
  byYear?: PublicCarModelYear[];
  years: PublicCarMarketRow[];
  /**
   * Los años del modelo que NO juntan cinco avisos limpios (de 1 a 4). Van aparte de `years`, que
   * todo el sitio lee como «años con muestra»: con dos avisos un cuartil es ruido y esto no es una
   * banda. Los usa sólo el tasador, que los suma a los de los años vecinos para contestar por un
   * modelo que tiene avisos pero repartidos. Ausente en los snapshots anteriores al 2026-11-30.
   */
  thinYears?: PublicCarMarketRow[];
  /** Años cuya patente declaran dos avisos o más; ausente en los snapshots anteriores al 2026-12-03. */
  patentes?: PublicCarPatenteYear[];
  rows: PublicCarMarketRow[];
  guide: PublicCarGuideYear[];
  guideUpdatedAt: string | null;
}

export interface PublicCarComparable {
  key: string;
  source: PublicCarSource;
  sourceName: string;
  title: string;
  year: number;
  km: number;
  priceUsd: number;
  trim: string | null;
  engine: string | null;
  sellerType: PublicCarSeller | null;
  permalink: string;
  lastSeen: string;
}

export interface PublicCarSample {
  n: number;
  sellers: number;
  dealers: number;
  privates: number;
  p25: number;
  median: number;
  p75: number;
  spread: number;
  kmMedian: number;
  kmP75: number;
}

export interface PublicCarOpportunityItem {
  subject: PublicCarListing;
  tier: PublicCarTier;
  gap: number;
  conservativeGap: number;
  sellerSensitivityGap: number;
  sample: PublicCarSample;
  comparables: PublicCarComparable[];
  detailReadAt: string;
}

export interface PublicCarTierPolicy {
  minimumComparables: number;
  minimumSellers: number;
  maximumSpread: number;
  minimumGap: number;
  minimumConservativeGap: number;
  minimumSellerSensitivityGap: number;
}

export interface PublicCarOpportunityPolicy {
  freshDays: number;
  kmToleranceRatio: number;
  kmToleranceMin: number;
  maximumPerSeller: number;
  maximumGap: number;
  strict: PublicCarTierPolicy;
  exploratory: PublicCarTierPolicy;
}

export interface PublicCarOpportunityStats {
  input: number;
  eligible: number;
  analyzed: number;
  candidates: number;
  verified: number;
  strict: number;
  exploratory: number;
  review: number;
  excluded: Record<string, number>;
  rejectedByDetail: Record<string, number>;
}

export interface PublicCarOpportunitySnapshot {
  version: 1;
  algorithm: "car-cohort-v2";
  generatedAt: string;
  usdUyu: number;
  policy: PublicCarOpportunityPolicy;
  items: PublicCarOpportunityItem[];
  stats: PublicCarOpportunityStats;
}

export type PublicCarRiskCategory =
  | "deuda" | "papeles" | "siniestro" | "recupero" | "mecanica" | "reparaciones" | "chapa_extranjera" | "uso_intensivo";
export type PublicCarRiskSeverity = "alta" | "media";

export interface PublicCarRisk {
  category: PublicCarRiskCategory;
  severity: PublicCarRiskSeverity;
  /** The seller's own words. The site quotes, it does not conclude. */
  quote: string;
  from: "title" | "description";
}

export interface PublicCarRiskItem {
  subject: PublicCarListing;
  risks: PublicCarRisk[];
  severity: PublicCarRiskSeverity;
  /** Discount against the SAME car without a declared risk; null when there is nothing to compare. */
  gap: number | null;
  median: number | null;
  n: number | null;
  sellers: number | null;
  /** The advert's own photos show the damage the advert itself declares. */
  photoConfirms: boolean;
}

export interface PublicCarRiskCategoryStat {
  category: PublicCarRiskCategory;
  adverts: number;
  measured: number;
  medianGap: number | null;
  p25Gap: number | null;
  p75Gap: number | null;
}

export interface PublicCarRiskStats {
  input: number;
  declared: number;
  measured: number;
  withoutDescription: number;
}

export interface PublicCarRiskSnapshot {
  version: 1;
  generatedAt: string;
  usdUyu: number;
  items: PublicCarRiskItem[];
  categories: PublicCarRiskCategoryStat[];
  stats: PublicCarRiskStats;
}

export interface PublicCarReportRange {
  p25: number;
  median: number;
  p75: number;
}

export interface PublicCarReportModel {
  marketSlug: string;
  brand: string;
  model: string;
  adverts: number;
  share: number;
  price: PublicCarReportRange;
  medianYear: number;
  medianKm: number | null;
  /** Cuánto pierde por año, del promedio de años consecutivos. Null si la curva no alcanza. */
  annualDrop: number | null;
  /** Qué tan abierto está el abanico de precios del mismo modelo: (p75-p25)/mediana. */
  spread: number;
  dealerShare: number;
  automaticShare: number;
  declaredRiskShare: number;
}

export interface PublicCarReportDepreciationPoint {
  year: number;
  adverts: number;
  medianUsd: number;
}

export interface PublicCarReportDepreciation {
  marketSlug: string;
  brand: string;
  model: string;
  annualDrop: number | null;
  points: PublicCarReportDepreciationPoint[];
}

export interface PublicCarReportBudgetModel {
  marketSlug: string;
  brand: string;
  model: string;
  adverts: number;
  medianUsd: number;
  medianYear: number;
  medianKm: number | null;
}

export interface PublicCarReportBudget {
  maxUsd: number;
  adverts: number;
  models: PublicCarReportBudgetModel[];
}

export interface PublicCarReportSellerGap {
  marketSlug: string;
  brand: string;
  model: string;
  dealerMedian: number;
  privateMedian: number;
  gap: number;
  cohorts: number;
}

export interface PublicCarReportNegotiation {
  windowDays: number;
  changed: number;
  cut: number;
  raised: number;
  medianCut: number | null;
  shareOfMarket: number;
}

export interface PublicCarReportRotation {
  measurable: boolean;
  historyDays: number;
  retired: number;
  note: string;
  /**
   * Siempre null desde el 12/12/2026: la vida mediana de un aviso de Mercado Libre es su vencimiento
   * (30 días), no el tiempo de venta. Queda en la forma para los informes guardados antes.
   */
  medianDays: number | null;
  /** Proporción de los avisos que se va antes de `earlyDays` sin volver a publicarse (classes/autos/saleSpeed.ts). */
  earlyShare?: number | null;
  earlyDays?: number;
  /** Avisos de Mercado Libre vistos de punta a punta sobre los que se mide `earlyShare`. */
  observed?: number;
}

export interface PublicCarCoefficient {
  /** Fraction of the price: 0.04 is 4 %. Null when there are not enough cohorts. */
  value: number | null;
  cohorts: number;
  p25: number | null;
  p75: number | null;
}

export interface PublicCarPriceEnding {
  ending: string;
  adverts: number;
}

export interface PublicCarValuation {
  km: PublicCarCoefficient;
  automatic: PublicCarCoefficient;
  automaticWithTrim: PublicCarCoefficient;
  diesel: PublicCarCoefficient;
  endings: PublicCarPriceEnding[];
}

export interface PublicCarReportSnapshotData {
  market: {
    adverts: number;
    brands: number;
    models: number;
    price: PublicCarReportRange;
    year: PublicCarReportRange;
    km: PublicCarReportRange | null;
    sellers: Record<PublicCarSeller | "unknown", number>;
    fuels: Array<{ fuel: PublicCarFuel | "unknown"; adverts: number }>;
    transmissions: Array<{ transmission: PublicCarTransmission | "unknown"; adverts: number }>;
    departments: Array<{ department: string; adverts: number }>;
    priceBands: Array<{ from: number; to: number | null; adverts: number }>;
  };
  brands: Array<{ slug: string; name: string; adverts: number; share: number; medianUsd: number; medianYear: number }>;
  models: PublicCarReportModel[];
  depreciation: PublicCarReportDepreciation[];
  budgets: PublicCarReportBudget[];
  sellerGaps: { median: number | null; models: PublicCarReportSellerGap[] };
  negotiation: PublicCarReportNegotiation;
  rotation: PublicCarReportRotation;
  risk: { adverts: number; share: number; byCategory: Array<{ category: PublicCarRiskCategory; adverts: number }> };
  /** Lo que mueve el precio dentro del mismo modelo y año: km, caja, combustible. */
  valuation: PublicCarValuation;
}

export interface PublicCarReportSnapshot {
  version: 1;
  generatedAt: string;
  usdUyu: number;
  data: PublicCarReportSnapshotData;
}

/** Las piezas del relevamiento de repuestos (classes/autos/repuestos.ts); las seis primeras son las del índice. */
export type PublicCarPartKey =
  | "pastillas" | "filtro_aceite" | "amortiguador" | "embrague" | "distribucion" | "optica"
  | "paragolpe_delantero" | "paragolpe_trasero" | "capot" | "guardabarros" | "espejo"
  | "tapa_cilindro" | "radiador" | "alternador" | "arranque" | "bomba_agua";

/** Mediana en pesos de una pieza, sobre avisos de Mercado Libre Uruguay que nombran el modelo. */
export interface PublicCarPartPrice {
  key: PublicCarPartKey;
  median: number;
  offers: number;
}

export interface PublicCarAdvisorParts {
  readAt: string;
  /** Media geométrica de (mediana del modelo / mediana de todos) con 3+ piezas; null si no alcanza. */
  index: number | null;
  /** Ofertas coincidentes sumadas en las seis piezas: avisos de repuestos, no stock de las casas. */
  offers: number;
  parts: PublicCarPartPrice[];
}

/** Grupos de piezas: lo que cuesta un choque, una rotura grande del motor y el service. */
export type PublicCarPartGroup = "choque" | "mecanica" | "mantenimiento";
/**
 * Estado de una pieza para un año: `sin_oferta` = la búsqueda vino completa y nada sirve para ese
 * año; `sin_dato` = no se pudo saber (página cortada o búsqueda no leída). Nunca se confunden.
 */
export type PublicCarPartState = "disponible" | "escasa" | "sin_oferta" | "sin_dato";
export type PublicCarPartsEase = "facil" | "regular" | "dificil";
export type PublicCarPartsCost = "economico" | "promedio" | "caro";

export interface PublicCarPartsGroupGrade {
  ease: PublicCarPartsEase | null;
  /** (disponibles + ½ escasas) / piezas con dato; null con pocas piezas con dato. */
  easeScore: number | null;
  cost: PublicCarPartsCost | null;
  /** Media geométrica de (mediana del modelo-año / mediana de todos los modelo-año) por pieza. */
  costIndex: number | null;
}

/** El resumen que viaja en cada fila de `carcatalog` (`parts`): filtra, ordena y pinta la tarjeta. */
export interface PublicCarPartsGrade {
  ease: PublicCarPartsEase | null;
  cost: PublicCarPartsCost | null;
  /** El menor easeScore entre choque y mecánica: lo que ordena "más fáciles de conseguir". */
  easeRank: number | null;
  costIndex: number | null;
  /** Paragolpe delantero + óptica + capot, a la centena; null si falta alguna. */
  hitUyu: number | null;
  readAt: string;
}

export interface PublicCarPartsYearPart {
  key: PublicCarPartKey;
  state: PublicCarPartState;
  offers: number;
  sellers: number;
  /** Sólo con la pieza disponible: con una o dos ofertas un precio no es una referencia. */
  median: number | null;
  p25: number | null;
  p75: number | null;
}

export interface PublicCarPartsYear {
  year: number;
  groups: Record<PublicCarPartGroup, PublicCarPartsGroupGrade>;
  parts: PublicCarPartsYearPart[];
  grade: PublicCarPartsGrade;
}

/** APP DB `carpartsreports`, un documento por modelo: el detalle de la ficha. */
export interface PublicCarPartsReport {
  marketSlug: string;
  brand: string;
  model: string;
  readAt: string;
  years: PublicCarPartsYear[];
}

export interface PublicCarAdvisorYear {
  year: number;
  n: number;
  p25: number;
  median: number;
  p75: number;
  kmMedian: number | null;
  /** Patente anual de ese año y combustible, con la misma escalera que los avisos. */
  patenteUyu?: number;
}

/** Combustible × caja: un Corolla híbrido automático y uno a nafta manual no cuestan ni consumen lo mismo. */
export interface PublicCarAdvisorVariant {
  fuel: PublicCarFuel;
  transmission: PublicCarTransmission;
  adverts: number;
  litersPer100Km: number | null;
  /** Qué parte de los avisos con consumo lo declara; el resto es la estimación por modelo. */
  consumptionDeclaredShare: number | null;
  years: PublicCarAdvisorYear[];
}

/** Sí / (sí + no) entre las fichas que mencionan el dato; lo no mencionado no cuenta. */
export interface PublicCarAdvisorShare {
  share: number;
  n: number;
}

export interface PublicCarAdvisorModel {
  marketSlug: string;
  brand: string;
  model: string;
  brandSlug: string;
  modelSlug: string;
  adverts: number;
  sellers: number;
  body: PublicCarBodyType | null;
  bodyShare: number | null;
  /** Fichas técnicas leídas: la base de plazas, baúl, largo, potencia y equipamiento. */
  specsN: number;
  seats: number | null;
  trunkL: number | null;
  lengthMm: number | null;
  powerHp: number | null;
  fourByFour: PublicCarAdvisorShare | null;
  abs: PublicCarAdvisorShare | null;
  airbags: PublicCarAdvisorShare | null;
  esc: PublicCarAdvisorShare | null;
  isofix: PublicCarAdvisorShare | null;
  annualDrop: number | null;
  dealerShare: number;
  declaredRiskShare: number;
  variants: PublicCarAdvisorVariant[];
  parts: PublicCarAdvisorParts | null;
}

export interface PublicCarAdvisorSnapshotData {
  /** Caída anual típica del mercado: la que se usa cuando el modelo no tiene curva propia. */
  typicalDrop: number | null;
  /** Mediana de cada pieza entre todos los modelos medidos: la base del índice de repuestos. */
  partsBaseline: PublicCarPartPrice[];
  models: PublicCarAdvisorModel[];
  /** Ausente en los snapshots anteriores al 2026-12-03. */
  costs?: PublicCarCostBase | null;
}

export interface PublicCarAdvisorSnapshot {
  version: 1;
  generatedAt: string;
  usdUyu: number;
  data: PublicCarAdvisorSnapshotData;
}

/** Lo que un dueño elogia o critica de su auto: lista cerrada (classes/carreviews/themes.ts). */
export type PublicCarReviewTheme =
  | "consumo" | "confiabilidad" | "mantenimiento" | "repuestos" | "motor" | "caja" | "manejo" | "confort"
  | "espacio" | "seguridad" | "terminacion" | "tecnologia" | "precio" | "autonomia";

/** El puntaje de dueños del modelo, en cada aviso: de 1 a 5 y de cuántas personas sale. */
export interface PublicCarReviewGrade {
  score: number;
  people: number;
}

export interface PublicCarReviewThemeCount {
  theme: PublicCarReviewTheme;
  people: number;
}

export type PublicCarReviewCountry = "uy" | "ar" | "br" | "cl";

/** Un hilo público de donde salieron opiniones: su título y su enlace, nunca lo que dijo alguien. */
export interface PublicCarReviewThread {
  title: string;
  sub: string;
  url: string;
  people: number;
}

/** Las opiniones de dueños de un modelo (colección `carreviewreports`, un documento por modelo). */
export interface PublicCarReviewReport {
  marketSlug: string;
  brand: string;
  model: string;
  /** Null con menos de las personas necesarias: todavía sin puntaje. */
  score: number | null;
  people: number;
  /** Cuántas personas pusieron 1, 2, 3, 4 y 5. */
  histogram: number[];
  likes: PublicCarReviewThemeCount[];
  dislikes: PublicCarReviewThemeCount[];
  countries: Partial<Record<PublicCarReviewCountry, number>>;
  /** De esas personas, las que calificaron en este sitio. */
  site: number;
  threads: PublicCarReviewThread[];
  updatedAt: string;
}

/** Cuánto conserva un modelo a tres años y qué tan rápido se va (classes/autos/resale.ts). */
export interface PublicCarResaleModel {
  marketSlug: string;
  brand: string;
  model: string;
  adverts: number;
  medianYear: number;
  medianUsd: number;
  /** Lo que pide hoy el mismo modelo tres años más viejo, como parte de lo que pide éste (0 a 1). */
  keep3: number;
  /** Los avisos del modelo que se van antes de vencer; null sin muestra propia. */
  early: { share: number; adverts: number; tier?: PublicCarSaleSpeedTier } | null;
  /** La de uno de sus avisos vigentes. */
  photo?: string | null;
  /** Cumple las dos cosas: conserva más que el modelo del medio y es de venta rápida (`early.tier`). */
  both: boolean;
}

export type PublicCarResaleGroup = "deportivo" | "4x4" | "descapotable";

/** Autos de nicho que se juntan por familia, porque de a un modelo hay dos o tres avisos. */
export interface PublicCarResaleFamily {
  id: string;
  label: string;
  group: PublicCarResaleGroup;
  adverts: number;
  years: { from: number; to: number } | null;
  /** Null con menos de cinco avisos: dos o tres precios no son una referencia. */
  price: { low: number; median: number; high: number } | null;
  /** La de uno de sus avisos vigentes. */
  photo?: string | null;
  /** Los filtros del directorio que más se le parecen: pueden traer autos de más o de menos. */
  search: { brand?: string; model?: string; q?: string; yearMax?: number } | null;
}

export interface PublicCarResaleSnapshotData {
  /** Avisos leídos: con precio en dólares propio y sin deuda ni choque declarado. */
  adverts: number;
  /** El `keep3` del modelo del medio: el supuesto para un auto sin curva propia. */
  typicalKeep3: number | null;
  /** Qué parte de todos los avisos se va antes de vencer. */
  early: { share: number; days: number } | null;
  /** Rebaja mediana de los avisos que bajaron el precio en la última semana. */
  negotiationCut: number | null;
  models: PublicCarResaleModel[];
  families: PublicCarResaleFamily[];
}

export interface PublicCarResaleSnapshot {
  version: 1;
  generatedAt: string;
  usdUyu: number;
  data: PublicCarResaleSnapshotData;
}
