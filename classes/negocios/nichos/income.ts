// Cuánto entra por persona en los hogares de cada zona, contra el promedio del país (100).
//
// Es una ESTIMACIÓN propia del 30/12/2026: ninguna encuesta publica el ingreso por barrio. En Montevideo, el de cada CCZ
// (Encuesta Continua de Hogares 2022 y 2023, Intendencia de Montevideo) repartido entre sus barrios según la gente con
// alguna necesidad básica insatisfecha (Censo 2011). En el interior, el del departamento (MIDES, misma encuesta) corregido
// por la gente con estudios terciarios de la ciudad (Censo 2023). Escondiendo de a una las zonas con dato, le erra 14 %.
// Cómo rehacerla: docs/app/NICHOS_DE_NEGOCIOS.md.
const INCOME: Readonly<Record<string, number>> = {
  "artigas": 60, "bella-union": 54, "paso-carrasco": 101, "las-piedras": 82, "canelones": 99, "la-paz": 86, "pando": 89, "santa-lucia": 94,
  "18-de-mayo": 71, "progreso": 84, "san-ramon": 85, "barros-blancos": 74, "colonia-nicolich": 75, "joaquin-suarez": 76, "sauce": 90,
  "tala": 89, "villa-crespo-y-san-andres": 69, "camino-andaluz-y-ruta-84": 70, "atlantida": 131, "parque-del-plata": 107, "san-jacinto": 82,
  "toledo": 76, "san-jose-de-carrasco": 134, "barra-de-carrasco": 241, "las-toscas": 120, "parque-carrasco": 163, "salinas": 105,
  "solymar": 145, "el-pinar": 125, "pinamar-y-pinepark": 104, "lagomar": 142, "lomas-de-solymar": 128, "marindia": 103, "neptunia": 92,
  "melo": 71, "rio-branco": 59, "colonia-del-sacramento": 99, "carmelo": 92, "juan-lacaze": 85, "nueva-helvecia": 98, "rosario": 91,
  "nueva-palmira": 87, "tarariras": 87, "durazno": 88, "sarandi-del-yi": 77, "trinidad": 92, "florida": 98, "sarandi-grande": 85,
  "minas": 87, "jose-pedro-varela": 81, "maldonado": 82, "punta-del-este": 166, "san-carlos": 72, "pan-de-azucar": 68, "piriapolis": 92,
  "paysandu": 85, "guichon": 70, "nuevo-paysandu": 68, "chacras-de-paysandu": 83, "fray-bentos": 85, "young": 77, "rivera": 69,
  "tranqueras": 57, "rocha": 85, "castillos": 76, "lascano": 74, "chuy": 75, "la-paloma": 121, "salto": 85, "ciudad-del-plata": 82,
  "san-jose-de-mayo": 97, "libertad": 93, "mercedes": 93, "dolores": 86, "tacuarembo": 80, "paso-de-los-toros": 71, "treinta-y-tres": 81,
  "ejido-de-treinta-y-tres": 72, "ciudad-vieja": 133, "centro": 175, "barrio-sur": 177, "cordon": 136, "palermo": 158, "parque-rodo": 216,
  "punta-carretas": 249, "pocitos": 240, "buceo": 175, "parque-batlle-villa-dolores": 203, "malvin": 200, "malvin-norte": 89,
  "punta-gorda": 271, "carrasco": 320, "carrasco-norte": 175, "banados-de-carrasco": 72, "maronas-parque-guarani": 97, "flor-de-maronas": 98,
  "las-canteras": 115, "punta-de-rieles-bella-italia": 68, "jardines-del-hipodromo": 76, "ituzaingo": 94, "union": 118, "villa-espanola": 87,
  "mercado-modelo-bolivar": 136, "castro-perez-castellanos": 102, "cerrito": 96, "las-acacias": 68, "aires-puros": 117, "casavalle": 45,
  "piedras-blancas": 79, "manga-toledo-chico": 70, "paso-de-las-duranas": 156, "penarol-lavalleja": 83, "cerro": 86,
  "casabo-pajas-blancas": 66, "la-paloma-tomkinson": 62, "la-teja": 101, "prado-nueva-savona": 177, "capurro-bella-vista": 142,
  "aguada": 133, "reducto": 139, "atahualpa": 190, "jacinto-vera": 154, "la-figurita": 139, "larranaga": 176, "la-blanqueada": 199,
  "villa-munoz-retiro": 121, "la-comercial": 135, "tres-cruces": 169, "brazo-oriental": 144, "sayago": 145, "conciliacion": 78,
  "belvedere": 113, "nuevo-paris": 72, "tres-ombues-pueblo-victoria": 63, "paso-de-la-arena": 74, "colon-sureste-abayuba": 106,
  "colon-centro-y-noroeste": 84, "lezica-melilla": 107, "villa-garcia-manga-rural": 61, "manga": 73,
};

export const hasIncome = (zone: string): boolean => zone in INCOME;
/** Una zona nueva sin dato vale como el promedio. */
export const incomeOf = (zone: string): number => INCOME[zone] ?? 100;
