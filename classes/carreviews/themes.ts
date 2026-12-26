import type { PublicCarReviewCountry, PublicCarReviewTheme } from "../autos/publicTypes";

/** De qué habla un dueño, con lo que entra en cada tema (lo lee el clasificador). */
export const REVIEW_THEMES: Readonly<Record<PublicCarReviewTheme, string>> = {
  consumo: "cuánto gasta de combustible o de energía",
  confiabilidad: "si se rompe o no, fallas, fierro, durabilidad",
  mantenimiento: "costo y facilidad del service y del mecánico",
  repuestos: "conseguir y pagar repuestos",
  motor: "potencia, respuesta, ruido del motor",
  caja: "caja de cambios, embrague",
  manejo: "dirección, suspensión, agarre, estabilidad, frenos",
  confort: "comodidad, asientos, ruido adentro, aire acondicionado",
  espacio: "espacio de las plazas y del baúl",
  seguridad: "airbags, asistencias, choques",
  terminacion: "calidad de materiales, plásticos, pintura, ruidos de encastre",
  tecnologia: "pantalla, conectividad, equipamiento",
  precio: "precio de compra, reventa, relación precio y calidad, seguro",
  autonomia: "alcance y carga de un eléctrico",
};
export const REVIEW_THEME_KEYS = Object.keys(REVIEW_THEMES) as PublicCarReviewTheme[];

/** Las comunidades que se leen, con los modelos que se venden acá, y de qué país son. */
export const REVIEW_SUBS: ReadonlyArray<{ sub: string; country: PublicCarReviewCountry }> = [
  { sub: "AutosUy", country: "uy" },
  { sub: "uruguay", country: "uy" },
  { sub: "ArAutos", country: "ar" },
  { sub: "carros", country: "br" },
  { sub: "chile_autos", country: "cl" },
];
