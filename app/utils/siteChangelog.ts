// /novedades: el registro público de lo que mejoramos y arreglamos en el sitio.
//
// Se escribe A MANO y en el idioma de quien lee, no se genera desde el historial de git: los
// mensajes de commit hablan de cachés, guardas y colecciones, y lo que le importa a una persona es
// qué puede hacer ahora que antes no podía. Tres reglas al sumar una entrada:
//
//   - Lo que la persona ve o usa, no cómo se hizo. «El año de la tabla lleva a esos avisos», no
//     «MarketTable acepta yearTo».
//   - Sin cifras de ingreso ni nada privado: este archivo se publica tal cual y el repo es público.
//   - `origin` sólo cuando es cierto. «reporte» quiere decir que alguien lo escribió en el buzón
//     (/contacto#sugerencias); inventarlo le quita valor a la marca cuando sí lo es.
//
// La lista va de la más nueva a la más vieja (lo verifica tests/unit/siteChangelog.test.ts, que
// también comprueba que cada `to` sea una página que existe).

export const CHANGE_KINDS = ['nuevo', 'mejora', 'arreglo'] as const
export type ChangeKind = (typeof CHANGE_KINDS)[number]

/** De dónde salió el cambio, cuando no salió sólo de nuestra lista de pendientes. */
export const CHANGE_ORIGINS = ['reporte', 'uso', 'comunidad'] as const
export type ChangeOrigin = (typeof CHANGE_ORIGINS)[number]

export interface SiteChange {
  /** Día en que quedó publicado en el sitio, `YYYY-MM-DD`. */
  date: string
  kind: ChangeKind
  title: string
  body: string
  /** La página donde se ve el cambio, si hay una. */
  to?: string
  origin?: ChangeOrigin
}

export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
  nuevo: 'Nuevo',
  mejora: 'Mejora',
  arreglo: 'Arreglo',
}

export const CHANGE_ORIGIN_LABELS: Record<ChangeOrigin, string> = {
  reporte: 'Lo reportaron en el buzón',
  uso: 'Visto en cómo se usa el sitio',
  comunidad: 'Pedido de la comunidad',
}

export const SITE_CHANGES: SiteChange[] = [
  {
    date: '2027-01-01',
    kind: 'nuevo',
    title: 'Publicá tu app uruguaya, gratis',
    body: 'Una página para mandar tu app, tu web o tu juego: el nombre, el enlace y qué hace. También dice qué entra, qué no y qué pasa después.',
    to: '/publicar-app-uruguaya',
  },
  {
    date: '2027-01-01',
    kind: 'nuevo',
    title: 'Talleres mecánicos y services oficiales de autos',
    body: 'Elegí tu marca y tu departamento, y ves los talleres que la marca nombra como suyos, con teléfono y mapa. Los talleres que no son oficiales están en el directorio de negocios.',
    to: '/services-oficiales-de-autos-uruguay',
  },
  {
    date: '2027-01-01',
    kind: 'nuevo',
    title: 'Qué revisar al comprar un auto eléctrico',
    body: 'Una lista para ir marcando en el celular, para un usado o un 0 km: batería, enchufe, garantía, dónde lo cargás y papeles. Incluye una cuenta para saber si la batería está bien para sus kilómetros, y la ficha de cada eléctrico te lleva a la lista.',
    to: '/que-revisar-al-comprar-un-auto-electrico-uruguay',
  },
  {
    date: '2026-12-31',
    kind: 'nuevo',
    title: 'Autos eléctricos por autonomía',
    body: 'Cada eléctrico dice cuánto anda con una carga, qué batería tiene, qué cargador usa y de dónde sale el dato. Podés pedir una autonomía mínima y ordenar de mayor a menor. Si no medimos los repuestos de un modelo, la ficha lo dice y te lleva a buscarlos.',
    to: '/autos-usados-uruguay',
  },
  {
    date: '2026-12-31',
    kind: 'nuevo',
    title: 'Apartamentos en pozo, contra uno terminado',
    body: 'Cada aviso en pozo dice cuánto más o menos pide que un terminado parecido, cuándo se entrega y qué dejaría alquilado contando los meses de espera. Abajo, la diferencia por barrio y qué revisar antes de firmar.',
    to: '/apartamentos-en-pozo-uruguay',
  },
  {
    date: '2026-12-31',
    kind: 'nuevo',
    title: 'Qué comida poner en cada local en alquiler',
    body: 'Cada local en alquiler o en venta dice qué tipo de comida cerraría mejor ahí, cuánto hay que poner, cuánto quedaría por mes y cuántos compiten cerca. Al abrirlo podés cambiar los números y se vuelve a calcular.',
    to: '/donde-abrir-un-restaurante-uruguay',
  },
  {
    date: '2026-12-30',
    kind: 'nuevo',
    title: 'Dónde abrir un negocio, por barrio y ciudad',
    body: 'Elegís qué querés abrir o dónde, y ves en el mapa qué rubro falta: cuántos hay, cuántos tienen las zonas parecidas y cuántos vecinos quedan lejos. También muestra los locales en alquiler de cada zona.',
    to: '/donde-abrir-un-negocio-uruguay',
  },
  {
    date: '2026-12-29',
    kind: 'mejora',
    title: 'Los precios de UTE y OSE de 2027',
    body: 'El comparador de tarifas de UTE usa los precios que rigen desde el 1.º de enero y dice cuánto más vas a pagar por mes. La página de OSE muestra cuánto sube cada cargo y el sobreprecio de verano que empieza en diciembre de 2027.',
    to: '/factura-de-ute-uruguay',
  },
  {
    date: '2026-12-29',
    kind: 'nuevo',
    title: 'Cuatriciclos y UTV, nuevos y usados',
    body: 'Un directorio con los avisos de Mercado Libre y Facebook. Se filtra por marca, modelo, cilindrada y precio, y muestra cuánto se pide nuevo y usado de cada tipo.',
    to: '/cuatriciclos-uruguay',
  },
  {
    date: '2026-12-29',
    kind: 'nuevo',
    title: 'Consolas, tablets, monitores, relojes, lectores y proyectores',
    body: 'Seis directorios nuevos con los avisos de tiendas, Mercado Libre y Facebook, nuevos y usados. Cada uno tiene su buscador de modelo y sus filtros: memoria, pulgadas, Hz, estado, departamento y precio.',
    to: '/consolas-uruguay',
  },
  {
    date: '2026-12-28',
    kind: 'nuevo',
    title: 'Placas de video, procesadores y más, por modelo',
    body: 'Abrís la pieza y ves cuántos avisos hay de cada modelo y desde cuánto. Decís cuál mirás y cuánto te piden, y te mostramos si por esa plata hay algo mejor, aunque sea de otra marca.',
    to: '/componentes-pc-uruguay',
  },
  {
    date: '2026-12-27',
    kind: 'nuevo',
    title: 'Dentistas, ferreterías, farmacias y otros negocios, por barrio',
    body: 'Elegís el rubro y la zona, en lista o en mapa. De cada negocio ves su puntaje en Google y lo que dice ofrecer en su sitio, con la frase. Si publica precios, también están.',
    to: '/negocios-uruguay',
  },
  {
    date: '2026-12-27',
    kind: 'nuevo',
    title: 'Cuánto cobra un dentista en Uruguay',
    body: 'El precio de cada tratamiento según la Asociación Odontológica, la Facultad y las clínicas que lo publican. Podés comparar tu presupuesto y contar cuánto pagaste.',
    to: '/precios-dentista-uruguay',
  },
  {
    date: '2026-12-27',
    kind: 'nuevo',
    title: 'Comparar autos eléctricos 0 km',
    body: 'Yuan Plus, Aion V, ORA 5 y EX5 lado a lado: elegís los autos y qué te importa, y ves cuál gana, con el precio de los avisos, la autonomía medida en ruta y lo bueno y lo malo de cada uno.',
    to: '/comparar-autos-electricos-uruguay',
    origin: 'comunidad',
  },
  {
    date: '2026-12-27',
    kind: 'nuevo',
    title: 'Oportunidades de compra para alquilar',
    body: 'Las viviendas en venta que, alquiladas, dejan más que lo usual en su zona, ordenadas por lo que queda al año después de gastos. Cada una dice qué alquiler contamos, con qué avisos lo comparamos y qué revisar antes de comprar.',
    to: '/oportunidades-compra-para-alquilar-uruguay',
  },
  {
    date: '2026-12-26',
    kind: 'mejora',
    title: 'Autos usados por marca, modelo y año, con foto',
    body: 'Cada marca tiene su página con la foto de todos sus modelos, cuántos hay en venta y desde cuánto. Y en cada modelo elegís el año: cuántos avisos hay de cada uno, el más barato y la foto de uno de ellos.',
    to: '/autos-usados-uruguay/precios',
  },
  {
    date: '2026-12-26',
    kind: 'nuevo',
    title: 'Depósitos y galpones, en alquiler y en venta',
    body: 'Los avisos de InfoCasas, Casasweb y Mercado Libre juntos y sin repetidos, con cuánto se pide por m² según el tamaño y la zona. Se filtra por lo que dice el aviso: altura, entrada para camiones, trifásica, muelle, oficinas, vigilancia o si se vende con renta.',
    to: '/depositos-y-galpones-en-alquiler-uruguay',
  },
  {
    date: '2026-12-26',
    kind: 'nuevo',
    title: 'Terrenos, chacras y campos en venta, con lo que se pide por m²',
    body: 'Buscá por zona, tamaño, servicios, cercanía al mar o categoría de suelo, en lista o en mapa. Cada terreno se compara con los parecidos de la zona, y una página aparte junta los que piden menos, con el motivo a la vista.',
    to: '/terrenos-en-venta-uruguay',
  },
  {
    date: '2026-12-26',
    kind: 'nuevo',
    title: 'Casas contenedor y contenedores, en venta y alquiler',
    body: 'Dos directorios con los avisos de Mercado Libre y Facebook y las listas de precios de empresas uruguayas. Muestran cuánto se pide por dormitorios y por tamaño, con filtros de superficie, uso, estado y departamento, las medidas de cada caja y qué dicen cuatro intendencias sobre instalar una casa.',
    to: '/casas-contenedor-uruguay',
  },
  {
    date: '2026-12-26',
    kind: 'nuevo',
    title: 'Lo más visto de cada directorio',
    body: 'Autos, alquileres, viviendas, motos, celulares y los demás directorios tienen su ranking de lo que más se mira, con las marcas, los barrios y los precios que más interesan. Y cada ficha dice cuántas personas la vieron en la semana y en el mes.',
    to: '/lo-mas-visto-uruguay',
  },
  {
    date: '2026-12-26',
    kind: 'mejora',
    title: 'Cada modelo de auto usado, con lo que hay en venta',
    body: 'La página de cada modelo abre con cuántos avisos hay, el más barato, el de menos kilómetros y el más nuevo, sigue con los autos en venta y las versiones, y lleva al directorio ya filtrado. Y una portada nueva junta todos los modelos por marca, con buscador.',
    to: '/autos-usados-uruguay/precios',
  },
  {
    date: '2026-12-26',
    kind: 'mejora',
    title: 'En cuántos días se vende o se alquila',
    body: 'Autos, motos, computadoras, alquileres, viviendas y los demás directorios tienen su propia página de lo que ya se vendió, con los mismos filtros y la misma ficha, cuánto pedía y cuántos días estuvo publicado.',
    to: '/avisos-vendidos-uruguay',
  },
  {
    date: '2026-12-26',
    kind: 'nuevo',
    title: 'Residenciales y hogares de ancianos de todo el país',
    body: 'Buscá por nombre, barrio o departamento y mirá cuáles están en la lista de habilitados del Ministerio de Salud Pública, con dirección, teléfono y plazas. También qué mirar en la visita, qué tiene que decir el contrato y a quién denunciar.',
    to: '/residenciales-para-adultos-mayores-uruguay',
  },
  {
    date: '2026-12-25',
    kind: 'nuevo',
    title: 'Casas y apartamentos en venta, zona por zona',
    body: 'Cada zona que más se busca tiene su página: los avisos de hoy y cuánto se pide por dormitorios o por barrio. También hay páginas de alquileres por departamento, monoambientes, dueño directo y residencias estudiantiles.',
    to: '/venta-viviendas-uruguay',
  },
  {
    date: '2026-12-25',
    kind: 'nuevo',
    title: 'Una página de laptops usadas',
    body: 'Las laptops de Facebook y Mercado Libre sin mezclarlas con PC ni piezas, y páginas para MacBook, HP, Lenovo, Dell, Asus, gamer y de hasta US$ 200.',
    to: '/laptops-usadas-uruguay',
  },
  {
    date: '2026-12-25',
    kind: 'nuevo',
    title: 'Qué se vendió y cuánto pedía',
    body: 'Los avisos de computadoras, alquileres, viviendas, autos y motos que se vendieron, se reservaron o se retiraron en los últimos 60 días, con el último precio que pedían. Y los que Facebook marca como vendidos salen antes de los directorios.',
    to: '/avisos-vendidos-uruguay',
  },
  {
    date: '2026-12-25',
    kind: 'mejora',
    title: 'Los autos 0 km, con la misma información que los usados',
    body: 'Cada 0 km tiene su ficha: cuánto cuesta mantenerlo, qué tan fáciles y caros son los repuestos, las medidas, el equipamiento y las fotos del aviso. También podés filtrarlos por eso y ponerlos en el comparador al lado de un usado.',
    to: '/autos-0km-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'nuevo',
    title: 'Autos 0 km, y cuánto te ahorrás con uno usado',
    body: 'Hay un listado de autos 0 km con sus precios, solo o junto con los usados. Y cada auto usado dice cuánto menos pide que el mismo modelo 0 km.',
    to: '/autos-0km-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'nuevo',
    title: 'Juegos hechos por uruguayos',
    body: 'Los videojuegos de estudios y desarrolladores de Uruguay en una sola lista: la portada, dónde se juegan, cuánto salen en pesos y qué dicen quienes los jugaron. Los filtrás por género, plataforma y precio.',
    to: '/juegos-hechos-en-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'mejora',
    title: 'Las apps uruguayas, con buscador y filtros',
    body: 'La lista de apps hechas en Uruguay se busca y se filtra por tema, por dónde se usa y por precio, y carga de a una página.',
    to: '/apps-hechas-en-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'mejora',
    origin: 'comunidad',
    title: '41 apps uruguayas más',
    body: 'La lista de apps hechas en Uruguay suma las que sus autores presentaron en Reddit: ómnibus en vivo, cartelera de cine, gastos compartidos, deporte y juegos. Cada una con su ficha: qué hace, cuánto cuesta y dónde probarla.',
    to: '/apps-hechas-en-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'mejora',
    title: 'Contactos de Marketplace en las listas de autos y viviendas',
    body: 'Las listas de contactos de autos usados y de viviendas suman los avisos de Facebook Marketplace donde el vendedor escribió su teléfono. Los filtrás por origen y los descargás como los demás.',
    to: '/contactos-autos-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'nuevo',
    title: 'La IA te arma la PC, y la ves en la torre',
    body: 'En el armador, contale a la IA cuánta plata tenés y qué querés: elige las piezas y las pone en una torre en 3D. También te dice qué piezas conviene traer de Amazon o eBay, con el flete, el impuesto y el tope sin IVA ya calculados.',
    to: '/armar-pc-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'nuevo',
    title: 'Armá tu PC con ofertas de hoy',
    body: 'Decís para qué la querés y cuánto tenés, y te proponemos la PC que más rinde con piezas publicadas en tiendas uruguayas, Mercado Libre y Marketplace. Cambiás la que quieras, marcás lo que ya tenés y te avisamos si algo no entra.',
    to: '/armar-pc-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'nuevo',
    title: 'WhatsApp o llamar, desde el aviso',
    body: 'Si el vendedor escribió su teléfono en el aviso, ahora le escribís por WhatsApp o lo llamás desde acá: motos, computadoras, productos usados, autos y alquileres de Marketplace. ¿Es tu número? Lo sacás ahí mismo con un toque.',
    to: '/motos-usadas-uruguay',
  },
  {
    date: '2026-12-23',
    kind: 'nuevo',
    title: 'Actualidad: qué cambia y cómo te toca el bolsillo',
    body: 'Un aumento, una ley o un servicio que se cae: qué pasó, a quién le afecta y cuánta plata es, con cada dato enlazado a su fuente y el día en que lo leímos.',
    to: '/actualidad',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    origin: 'comunidad',
    title: '¿Qué auto usado compro? Preguntas con respuesta',
    body: 'Automático por menos de US$ 10.000, híbrido, eléctrico o uno contra otro: las preguntas que más se repiten al comprar un usado, contestadas todos los días con los avisos vigentes y con qué cambia si aflojás un requisito.',
    to: '/autos-usados-uruguay/preguntas',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    title: 'Precios de paneles, inversores y baterías',
    body: 'Los equipos solares publicados en Mercado Libre y siete tiendas uruguayas, leídos una vez por día, con el precio por watt, por kW y por kWh para comparar tamaños distintos.',
    to: '/paneles-solares-uruguay/equipos',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    title: 'Guía: cuándo convienen los paneles solares',
    body: 'Cuánto rinde la plata según tu consumo y tu tarifa de UTE, qué sistemas se venden y para qué sirve cada uno, qué pasa si los pagás en cuotas y qué pedir antes de firmar.',
    to: '/guias/conviene-poner-paneles-solares-uruguay',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    title: 'Calculadora de paneles solares',
    body: 'Subí el recibo de UTE, o escribí tus kWh o lo que pagás de luz por mes, y te dice si te conviene poner paneles, cuántos, cuánto ahorrarías por mes y en cuántos años los recuperás. Si no te conviene, también lo dice.',
    to: '/herramientas/calculadora-paneles-solares',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    title: 'Directorio de desarmaderos',
    body: 'Desarmaderos y casas de autopartes de todo el país, por departamento, con dirección, reseñas de Google y teléfono. Para cuando la pieza que buscás no está publicada en ningún aviso.',
    to: '/desarmaderos-de-autos-uruguay',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    title: 'Guía para dar de baja un vehículo',
    body: 'Qué pide y cuánto cobra cada intendencia, qué deudas hay que pagar antes y cómo evitar que te sigan llegando la patente y las multas de un auto que vendiste para repuestos.',
    to: '/guias/dar-de-baja-un-vehiculo-uruguay',
  },
  {
    date: '2026-12-22',
    kind: 'arreglo',
    title: 'Montos, porcentajes y nombres mejor escritos',
    body: 'Los precios usan siempre coma decimal, un monto ya no se parte entre el signo y la cifra, y las casas y monedas aparecen con su nombre y sus tildes. En el teléfono, las tablas del asistente y del análisis con IA se leen sin deslizar.',
  },
  {
    date: '2026-12-22',
    kind: 'arreglo',
    title: 'Computadoras averiadas, fuera de las oportunidades',
    body: 'Un aviso que dice «averiada» ahora cuenta como una computadora con fallas: no entra en las oportunidades ni en las comparaciones de precio.',
    to: '/oportunidades-computadoras-usadas-uruguay',
  },
  {
    date: '2026-12-22',
    kind: 'arreglo',
    title: 'Listas y campos que cortaban el texto',
    body: 'En el teléfono, varias listas, filtros y tarjetas dejaban frases por la mitad: ahora se leen enteras. En el conversor de la portada los dólares llevan su signo, US$, y la página para viajar a Brasil vuelve a mostrar el precio de las casas uruguayas.',
    to: '/llevar-dolares-o-reales-a-brasil',
  },
  {
    date: '2026-12-22',
    kind: 'arreglo',
    title: 'Textos más legibles en todo el sitio',
    body: 'Corregimos letras con poco contraste, íconos que no aparecían y montos que se cortaban entre el signo $ y la cifra, en el tema claro y en el oscuro.',
  },
  {
    date: '2026-12-22',
    kind: 'nuevo',
    title: 'Avisarme cuando aparezca un repuesto',
    body: 'Buscá la pieza en el directorio de repuestos, tocá «Avisarme» y te escribimos cuando alguien la publique para ese auto. También sirve para autos que se venden por partes.',
    to: '/repuestos-de-autos-uruguay',
  },
  {
    date: '2026-12-22',
    kind: 'mejora',
    title: 'El precio de la pieza usada, al lado de la nueva',
    body: 'La tabla de repuestos de cada auto usado suma desde cuánto se ofrece hoy la misma pieza usada, con un enlace a esos avisos.',
    to: '/autos-usados-uruguay',
  },
  {
    date: '2026-12-21',
    kind: 'arreglo',
    title: 'Todas las páginas con el mismo ancho',
    body: 'Más de cien páginas tenían un ancho propio y el contenido cambiaba de lugar al pasar de una a otra. Ahora todas empiezan y terminan en los mismos bordes.',
  },
  {
    date: '2026-12-21',
    kind: 'nuevo',
    title: 'Directorio de paneles solares',
    body: 'Empresas que instalan o venden paneles solares en Uruguay, con lo que hace cada una, dónde trabaja y cómo contactarla. Los precios publicados están en tablas aparte: instalados, y kits sin instalación.',
    to: '/paneles-solares-uruguay',
  },
  {
    date: '2026-12-21',
    kind: 'nuevo',
    title: 'Directorio de repuestos de autos',
    body: 'Piezas usadas de desarmadoras, repuestos nuevos y autos que se venden por partes, en una sola lista por marca, modelo y año. Cada marca muestra cuánto se pide por cada pieza, usada y nueva por separado. En cada filtro podés elegir varias opciones a la vez.',
    to: '/repuestos-de-autos-uruguay',
  },
  {
    date: '2026-12-21',
    kind: 'mejora',
    title: 'Cada auto usado dice si sus repuestos se consiguen',
    body: 'La vista rápida y la ficha muestran qué tan fácil es encontrar las piezas de ese modelo y año, cuánto cuestan y qué saldría en piezas un golpe delantero. Se puede filtrar y ordenar por eso.',
    to: '/autos-usados-uruguay',
  },
  {
    date: '2026-12-20',
    kind: 'mejora',
    title: 'Los filtros se aplican solos',
    body: 'En la computadora, cada filtro de los directorios cambia la lista al tocarlo, sin un botón de aplicar. En el teléfono sigue el botón, que dice cuántos avisos hay.',
    to: '/directorios-uruguay',
  },
  {
    date: '2026-12-20',
    kind: 'nuevo',
    title: 'Calculadora de licencia y salario vacacional',
    body: 'Cuántos días te tocan según la fecha en que entraste a trabajar y cuánto cobrás por la licencia.',
    to: '/herramientas/calculadora-licencia-y-salario-vacacional',
  },
  {
    date: '2026-12-19',
    kind: 'mejora',
    title: 'Descuentos: tu tarjeta exacta y la lista según el mapa',
    body: 'Elegís qué tarjetas tenés y ves el porcentaje que te toca en cada comercio. La lista sigue la zona del mapa que estás mirando.',
    to: '/descuentos-con-tarjeta-uruguay',
  },
  {
    date: '2026-12-17',
    kind: 'nuevo',
    title: 'Una página por local de supermercado',
    body: 'Los precios oficiales de cada local, con la foto de cada artículo.',
    to: '/precios-de-supermercado-uruguay',
  },
  {
    date: '2026-12-11',
    kind: 'nuevo',
    title: 'Todas las casas de cambio habilitadas por el Banco Central',
    body: 'El registro entero del BCU, con las sucursales de cada empresa y cuáles publican su cotización.',
    to: '/casas-de-cambio-habilitadas-bcu',
  },
  {
    date: '2026-12-08',
    kind: 'mejora',
    title: 'Los avisos de Facebook vendidos salen de las listas',
    body: 'Cuando un aviso figura como vendido o reservado, deja de aparecer. Y si te interesa uno, podés pedir que te avisemos cuando se venda.',
    to: '/autos-usados-uruguay',
  },
  {
    date: '2026-12-06',
    kind: 'nuevo',
    title: 'Cuánto rinde comprar una vivienda para alquilar',
    body: 'Cada propiedad en venta muestra una estimación del alquiler que daría, por todo el año o por temporada.',
    to: '/venta-viviendas-uruguay',
  },
  {
    date: '2026-12-04',
    kind: 'nuevo',
    title: 'Directorio de cortadoras de césped y tractores',
    body: 'Máquinas nuevas y usadas de Mercado Libre, Facebook y tiendas, con el motor, el ancho de corte y el precio típico de cada tipo.',
    to: '/cortadoras-de-cesped-uruguay',
  },
  {
    date: '2026-12-03',
    kind: 'nuevo',
    title: 'Cuánto cuesta tener cada auto',
    body: 'Patente, seguro, combustible y service, estimados por mes para cada auto usado, con filtro y orden.',
    to: '/autos-usados-uruguay',
  },
  {
    date: '2026-12-02',
    kind: 'nuevo',
    title: '¿Los sueldos le ganan a la inflación?',
    body: 'El salario real mes a mes con los datos del INE, para todos, para el sector privado y para el público.',
    to: '/salario-real-uruguay',
  },
  {
    date: '2026-12-01',
    kind: 'nuevo',
    title: 'Feeds RSS del dólar del día, el blog, el termómetro y estas novedades',
    body: 'Ahora podés seguir el sitio desde un lector de RSS, un canal de Slack o Discord, o tu propia app: cuatro feeds con el texto completo, sin clave, y un archivo OPML para sumarlos todos de una vez.',
    to: '/desarrolladores',
  },
  {
    date: '2026-11-22',
    kind: 'nuevo',
    title: 'Esta página de novedades',
    body: 'Un registro de lo que cambia en el sitio, semana a semana, con lo que arreglamos a partir de lo que nos escriben.',
  },
  {
    date: '2026-11-21',
    kind: 'arreglo',
    title: 'Elegir el destino tocando la fila del ranking',
    body: 'En el ranking de destinos de la calculadora de comisiones, tocar una fila ahora la elige y sube a la cuenta. Antes había que volver a la lista de arriba.',
    to: '/comisiones-de-transferencia-uruguay',
    origin: 'uso',
  },
  {
    date: '2026-11-21',
    kind: 'mejora',
    title: 'Del precio por año a los autos de ese año',
    body: 'En la página de precios de cada modelo, el año y la cantidad de avisos llevan directo al directorio con esos autos.',
    to: '/autos-usados-uruguay',
    origin: 'uso',
  },
  {
    date: '2026-11-21',
    kind: 'mejora',
    title: 'Toda la tarjeta del producto abre el aviso',
    body: 'En los directorios de productos, monopatines y bicicletas, tocar cualquier parte de la tarjeta abre el aviso, no sólo el título.',
    to: '/equipar-casa-uruguay',
    origin: 'uso',
  },
  {
    date: '2026-11-20',
    kind: 'nuevo',
    title: 'Productos que te cambian la vida',
    body: 'Lo que recomendó la comunidad de r/uruguay, con el precio de hoy en Mercado Libre al lado de cada uno.',
    to: '/productos-que-te-cambian-la-vida-uruguay',
    origin: 'comunidad',
  },
  {
    date: '2026-11-20',
    kind: 'nuevo',
    title: 'Apps hechas en Uruguay',
    body: 'Un recopilatorio de proyectos de desarrolladores uruguayos, para encontrarlos y probarlos.',
    to: '/apps-hechas-en-uruguay',
    origin: 'comunidad',
  },
  {
    date: '2026-11-20',
    kind: 'arreglo',
    title: 'Veinte arreglos de interfaz en el teléfono',
    body: 'El menú, el aviso de cookies, el conversor de la portada, los selectores y el buscador, revisados uno por uno en pantallas chicas.',
  },
  {
    date: '2026-11-20',
    kind: 'arreglo',
    title: 'Alquileres: «Más recientes» ordena por fecha',
    body: 'El orden «Más recientes» del directorio de alquileres mostraba los avisos por precio. Además, el primer aviso ya entra en la primera pantalla del teléfono.',
    to: '/alquileres-uruguay',
  },
  {
    date: '2026-11-15',
    kind: 'mejora',
    title: 'El aguinaldo, también en líquido',
    body: 'La calculadora de aguinaldo da lo que cobrás en mano, con cada descuento y de dónde sale.',
    to: '/herramientas/calculadora-aguinaldo',
  },
  {
    date: '2026-11-14',
    kind: 'nuevo',
    title: 'Comparar autos usados lado a lado',
    body: 'Elegí hasta tres avisos y compará precio, kilómetros, equipamiento y lo que declara cada vendedor.',
    to: '/autos-usados-uruguay/comparar',
  },
  {
    date: '2026-11-13',
    kind: 'nuevo',
    title: 'Datos abiertos de alquileres, viviendas y autos',
    body: 'Las series de precios del sitio, para descargar y reutilizar, con quién ya las cita.',
    to: '/datos-abiertos-uruguay',
  },
  {
    date: '2026-11-12',
    kind: 'nuevo',
    title: 'Armadores de muebles en Montevideo',
    body: 'Quién arma muebles en cada barrio y cuánto cobra por mueble, con la fuente de cada precio.',
    to: '/armadores-de-muebles-montevideo',
  },
  {
    date: '2026-11-11',
    kind: 'nuevo',
    title: 'Buzón de sugerencias y reporte de errores',
    body: 'Desde el pie de cualquier página podés contarnos un error o proponer una mejora. Lo leemos todo y lo que arreglamos queda en esta página.',
    to: '/contacto',
  },
  {
    date: '2026-11-11',
    kind: 'mejora',
    title: 'El asistente con IA muestra tarjetas y cotizaciones',
    body: 'Las respuestas del asistente traen las fotos de los avisos, carruseles y el panel de cotizaciones, y el chat se puede abrir en pantalla completa.',
    to: '/asistente-ia',
  },
  {
    date: '2026-11-11',
    kind: 'arreglo',
    title: 'Una pizarra congelada ya no aparece como la mejor',
    body: 'Si una casa de cambio publica el mismo precio hace días, no se la muestra como la que mejor paga: el número puede estar viejo.',
    to: '/mejor-casa-de-cambio',
  },
  {
    date: '2026-11-08',
    kind: 'arreglo',
    title: 'Alquileres: los barrios son barrios',
    body: 'Los selectores de barrio mostraban direcciones de algunos avisos como si fueran barrios. Ahora ofrecen sólo lugares reales, también los que tienen un solo aviso.',
    to: '/alquileres-uruguay',
  },
  {
    date: '2026-11-08',
    kind: 'mejora',
    title: 'Más privacidad',
    body: 'Si rechazás las cookies, vale desde la primera página. La dirección de referencia ya no viaja en el enlace y la política de privacidad dice lo que el sitio hace.',
    to: '/privacidad',
  },
  {
    date: '2026-11-04',
    kind: 'nuevo',
    title: 'Ficha técnica y asesor de tamaño para electrodomésticos',
    body: 'Heladeras, lavarropas, televisores y aires con litros, kilos, pulgadas o frigorías, filtros por ficha y un asesor que dice qué tamaño necesitás.',
    to: '/equipar-casa-uruguay',
  },
  {
    date: '2026-11-04',
    kind: 'nuevo',
    title: 'Monopatines y bicicletas eléctricas por modelo',
    body: 'Una página por modelo, comparador y un asesor para elegir según el uso.',
    to: '/monopatines-electricos-uruguay',
  },
  {
    date: '2026-11-01',
    kind: 'mejora',
    title: 'Topes de usura del BCU al día',
    body: 'La página de préstamos muestra el tope vigente con la tabla del BCU del mes y su fecha.',
    to: '/prestamos-uruguay',
  },
]

/** Las entradas de un mes juntas, en el orden de la lista. */
export function changesByMonth(changes: SiteChange[]): { month: string; items: SiteChange[] }[] {
  const groups: { month: string; items: SiteChange[] }[] = []
  for (const change of changes) {
    const month = change.date.slice(0, 7)
    const last = groups[groups.length - 1]
    if (last && last.month === month) last.items.push(change)
    else groups.push({ month, items: [change] })
  }
  return groups
}

/**
 * Fechas legibles sin depender de la zona del servidor ni del navegador: el borde guarda una sola
 * copia de la página, y una fecha calculada con la hora local puede cambiar de día entre el HTML
 * del servidor y la hidratación.
 */
export function formatChangeDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
}

/** «Noviembre de 2026»: sólo la primera letra en mayúscula (un `text-transform` subía la «de»). */
export function formatChangeMonth(month: string): string {
  const label = new Date(`${month}-15T12:00:00Z`).toLocaleDateString('es-UY', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}
