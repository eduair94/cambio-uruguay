// Lo que se busca en TikTok para descubrir cuentas uruguayas. Cada corrida de la OMEN 15 (tiktok-mcp/src/texts.ts) hace
// unas pocas y sigue donde quedó: la lista entera lleva unos tres días. El orden está mezclado a propósito.
//
// La búsqueda devuelve el id y el autor, a veces de otro país: acá sólo interesa la cuenta. Si sirve lo dicen sus
// videos, uno por uno (judge.ts).
export const TIKTOK_UY_QUERIES: readonly string[] = Object.freeze([
  "economia uruguay", "prex uruguay", "restaurantes montevideo", "liceo utu inscripciones uruguay", "playas de montevideo", "pizza montevideo",
  "exportar servicios uruguay", "correo uruguayo", "argentinos viviendo en uruguay", "salud uruguay mutualista fonasa", "sueldo uruguay cuanto gana",
  "devolucion fonasa", "san jose uruguay", "living in uruguay", "sequia uruguay", "dolar uruguay", "mercado pago uruguay", "donde comer montevideo",
  "carne de salud uruguay", "la paloma rocha", "chivito uruguayo", "unipersonal uruguay", "hospital uruguay asse", "alquiler montevideo",
  "ute tarifa uruguay", "feria tristan narvaja", "irpf devolucion uruguay", "melo cerro largo", "moving to uruguay", "tren montevideo",
  "finanzas personales uruguay", "descuentos uruguay", "comida uruguaya receta", "licencia de conducir trabajador uruguay", "punta del diablo",
  "asado uruguayo", "sas uruguay abrir empresa", "mutualista cambio febrero", "comprar casa uruguay", "ose agua uruguay",
  "ahorrar en el super uruguay", "precio de la carne uruguay", "treinta y tres", "cost of living uruguay", "aeropuerto carrasco", "ahorro uruguay",
  "impuestos uruguay contador", "emprender en uruguay", "seguro de paro uruguay", "valizas uruguay", "torta frita receta",
  "facturacion electronica uruguay", "vacunas uruguay", "inmobiliaria uruguay consejos", "antel uruguay", "bolsa uruguay", "canasta basica uruguay",
  "artigas amatistas", "montevideo travel", "byd uruguay", "inversiones uruguay", "contadora uruguay", "emprendimiento uruguay",
  "licencia por maternidad uruguay", "santa teresa camping", "dulce de leche uruguay", "marketing uruguay emprendedores", "salud mental uruguay",
  "credito hipotecario uruguay", "noticias uruguay hoy", "remate uruguay", "feria barrio montevideo precios", "estancia turistica uruguay",
  "uruguay travel tips", "cargar auto electrico uruguay", "bps uruguay", "monotributo uruguay", "negocios uruguay", "horas extras uruguay",
  "piriapolis que hacer", "mate uruguayo", "feria de emprendedores montevideo", "dentista uruguay precio", "cooperativa de vivienda uruguay",
  "informativo uruguay", "plan ceibal uruguay", "ropa barata montevideo", "ruta del vino uruguay", "punta del este travel guide",
  "comprar auto usado uruguay", "dgi uruguay irpf", "abogado uruguay", "empresa uruguay startup", "trabajar en negro uruguay", "jose ignacio",
  "alfajores uruguayos", "veterinario uruguay", "farmacia uruguay precio medicamentos", "patente uruguay", "uruguay datos curiosos",
  "transporte montevideo stm", "outlet montevideo", "bodegas uruguay", "morar no uruguai", "motos delivery uruguay", "aguinaldo uruguay",
  "abogada uruguay", "programador uruguay", "trabajadora domestica uruguay bps", "casapueblo", "postre chaja", "perros castracion uruguay",
  "genericos uruguay", "autos uruguay", "historia de uruguay", "omnibus montevideo", "shopping montevideo descuentos", "montevideo barrios",
  "brasileiro no uruguai", "multas transito uruguay", "despido uruguay derechos laborales", "escribana uruguay", "campo uruguay ganaderia",
  "desalojo uruguay inquilino", "minas lavalleja paseo", "palabras uruguayas", "huerta uruguay", "estafa whatsapp uruguay", "motos uruguay",
  "montevideo historia", "mudarse a montevideo", "once uruguay comprar mayorista", "ciudad vieja montevideo", "uruguai dicas viagem", "sucive",
  "salario minimo uruguay", "defensa del consumidor uruguay", "agro uruguay", "garantia de alquiler uruguay anda porto", "salto del penitente",
  "uruguayos y argentinos diferencias", "produccion rural uruguay", "billetera digital uruguay", "auto electrico uruguay", "turismo uruguay",
  "nomada digital uruguay", "importar de china uruguay", "rambla montevideo", "cubana en montevideo", "ciclovia montevideo", "trabajo en uruguay",
  "jubilacion uruguay afap", "ganado uruguay precio", "anv vivienda uruguay", "quebrada de los cuervos", "costumbres uruguayas", "tambo uruguay",
  "brou app", "nafta uruguay precio", "lugares para visitar uruguay", "uruguay noticias economia", "aduana uruguay paquetes",
  "palacio salvo historia", "dominicana en uruguay", "uber montevideo", "sueldos en uruguay", "mides uruguay asignacion", "inflacion uruguay",
  "entre todos sueña en grande programa vivienda", "tacuarembo gaucho", "lo que no sabias de uruguay", "soja uruguay cosecha", "plazo fijo uruguay",
  "libreta de conducir uruguay", "punta del este precios", "verano uruguay", "courier miami uruguay", "mercado agricola montevideo",
  "residencia uruguay tramite", "pedidosya repartidor uruguay", "costo de vida uruguay", "tramites uruguay", "casa contenedor uruguay",
  "comprar terreno uruguay", "rivera uruguay", "artigas historia uruguay", "apicultura uruguay", "letras de regulacion uruguay", "peajes uruguay",
  "rocha uruguay playas", "carnaval uruguay", "aliexpress uruguay", "parque rodo", "dni uruguay extranjeros", "internet fibra antel",
  "precios supermercado uruguay", "cedula uruguay", "construccion uruguay precio", "casa en la costa uruguay precio", "salto termas dayman",
  "guerra grande uruguay", "pesca uruguay", "comprar dolares uruguay", "compras en el exterior uruguay", "cabo polonio",
  "dialecto uruguayo palabras", "compras rivera free shop", "prado montevideo", "trabajo para extranjeros uruguay", "celulares uruguay precios",
  "cuanto cuesta vivir en uruguay", "pasaporte uruguay", "paneles solares uruguay", "sucesion uruguay herencia", "paysandu",
  "dictadura uruguay historia", "aves uruguay", "afap uruguay consejos", "franquicia uruguay courier", "colonia del sacramento",
  "jubilados uruguay aumento", "chuy compras", "museos montevideo", "estudiar medicina uruguay", "streaming uruguay", "vivir en uruguay",
  "ciudadania uruguay", "estafas uruguay", "divorcio uruguay pension alimenticia", "fray bentos anglo", "inmigrantes uruguay historia",
  "fauna uruguay", "reforma jubilatoria uruguay", "temu uruguay", "termas uruguay", "aumento tarifas ute ose antel",
  "viajar a brasil desde uruguay en auto", "montevideo gratis", "enfermeria uruguay", "cedula digital uruguay", "emigrar a uruguay", "becas uruguay",
  "clima uruguay inumet", "clearing de informes uruguay", "mercedes soriano", "candombe", "ballenas uruguay", "presupuesto familiar uruguay",
  "free shop rivera chuy", "camping uruguay", "boleto montevideo", "buquebus colonia barato", "cafeterias montevideo",
  "ort universidad uruguay carrera", "firma digital uruguay", "cubanos en uruguay", "universidad uruguay udelar", "ley uruguay",
  "deudas uruguay prestamos", "durazno uruguay", "murga uruguaya", "tormenta uruguay alerta", "ahorrar sueldo uruguay",
  "tarjetas de credito uruguay descuentos", "montevideo que hacer", "becas bienestar universitario uruguay",
  "cruzar a buenos aires desde montevideo", "mejores hamburguesas montevideo", "programacion uruguay trabajo remoto", "gub.uy tramites",
  "venezolanos en uruguay", "estudiar en uruguay", "uruguay economia explicada", "iva tarjeta debito uruguay", "florida uruguay",
  "expats in uruguay", "ola de calor uruguay",
]);

/** Las que tocan en una hora dada: `size` seguidas, dando la vuelta. */
export function queriesForHour(hour: number, size: number): string[] {
  const start = (hour * size) % TIKTOK_UY_QUERIES.length;
  return Array.from({ length: Math.min(size, TIKTOK_UY_QUERIES.length) }, (_, index) => TIKTOK_UY_QUERIES[(start + index) % TIKTOK_UY_QUERIES.length]!);
}
