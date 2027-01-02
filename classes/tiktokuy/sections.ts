// Las secciones de /videos-de-tiktok-uruguay. Espejo de app/utils/tiktokUySections.ts
// (app/tests/unit/tiktokUySectionsParity.test.ts). El texto de la derecha es para el que juzga, no para la página.
export const TIKTOK_UY_SECTIONS = Object.freeze({
  bolsillo: "precios, descuentos, tarjetas, bancos, ahorro, impuestos, costo de vida",
  trabajo: "sueldos, despido, licencia, aguinaldo, derechos del trabajador, buscar empleo, llamados públicos",
  tramites: "cómo hacer un trámite, BPS, DGI, documentos, salud, educación, derechos del consumidor, herencias",
  vivienda: "alquilar, comprar, construir, garantías, reglas de un edificio; no el aviso de una propiedad",
  vivir: "mudarse a Uruguay, cómo se vive acá contado por quien llegó o vive, costumbres",
  lugares: "playas, pueblos, paseos, qué hacer, rutas y turismo dentro de Uruguay",
  historia: "historia del país, personajes, edificios, palabras y datos curiosos de Uruguay",
  comida: "comida uruguaya, recetas de acá, dónde comer en Uruguay",
  transporte: "autos, motos, patentes, peajes, ómnibus, manejar en Uruguay",
  actualidad: "una noticia que le cambia algo al que vive acá: tarifas, clima, obras, servicios, leyes nuevas",
} as const);

export type TiktokUySection = keyof typeof TIKTOK_UY_SECTIONS;
export const TIKTOK_UY_SECTION_KEYS = Object.keys(TIKTOK_UY_SECTIONS) as TiktokUySection[];
