// El alquiler que se FIRMA por barrio de Montevideo, según el INE (Indicadores de Actividad
// Inmobiliaria). Espejo de `app/utils/ineBarrioRents.ts`.

export const INE_RENTS_KEY = "montevideo";

export interface IneRentRow {
  /** Promedio en pesos corrientes de los contratos iniciados en los doce meses hasta `period`. */
  average: number;
  contracts: number;
  /** La misma medida un año antes. */
  previousAverage: number;
}

export interface IneRentSnapshot {
  /** Último mes de los doce, "AAAA-MM". */
  period: string;
  previousPeriod: string;
  /** Día uruguayo en que se leyó la planilla. */
  readAt: string;
  montevideo: IneRentRow;
  barrios: (IneRentRow & { name: string })[];
}

/**
 * Las zonas de la planilla, con el nombre exacto del INE. El app busca cada barrio por ese nombre
 * (`COMPOSITE` en `app/utils/ineBarrioRents.ts`): si el INE renombra o parte una zona, la página de
 * ese barrio perdería el dato sin ningún error. Por eso el job se niega a guardar hasta que un
 * cambio de código actualice las dos listas; `tests/inerents` vigila que coincidan.
 */
export const INE_RENT_ZONES: readonly string[] = [
  "Aguada",
  "Aires Puros",
  "Atahualpa",
  "Bañados de Carrasco",
  "Barrio Sur",
  "Belvedere",
  "Brazo Oriental",
  "Buceo",
  "Capurro, Bella Vista",
  "Carrasco",
  "Carrasco Norte",
  "Casabó, Pajas Blancas",
  "Casavalle",
  "Castro, Castellanos",
  "Centro",
  "Cerrito",
  "Cerro",
  "Ciudad Vieja",
  "Colón centro y noroeste",
  "Conciliación",
  "Cordón",
  "Figurita",
  "Flor de Maroñas",
  "Ituzaingó",
  "Jacinto Vera",
  "Jardines del Hipódromo",
  "La Blanqueada",
  "La Comercial",
  "La Paloma, Tomkinson",
  "La Teja",
  "Larrañaga",
  "Las Acacias",
  "Las Canteras",
  "Lezica, Melilla",
  "Malvín",
  "Malvín Norte",
  "Manga",
  "Manga, Toledo Chico",
  "Maroñas, P.Guaraní",
  "Nuevo Paris",
  "Palermo",
  "Parque Rodó",
  "Paso de la Arena",
  "Paso de las Duranas",
  "Peñarol, Lavalleja",
  "Piedras Blancas",
  "Pocitos",
  "Pque.Batlle, V.Dolores",
  "Prado, Nueva Savona",
  "Punta Carretas",
  "Punta Gorda",
  "Reducto",
  "Sayago",
  "Tres Cruces",
  "Tres Ombues, P.Victoria",
  "Unión",
  "Villa García",
  "Villa Muñoz, Retiro",
  "Colón sureste, Abayubá",
  "Merc.Modelo, Bolívar",
  "Punta Rieles, Bell.Italia",
  "Villa Española",
];
