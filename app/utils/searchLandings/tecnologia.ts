// `/consolas-uruguay/<búsqueda>`, `/tablets-uruguay/<búsqueda>`…: a technology directory with a line, a
// brand, a size or a state set. Only what people search (DataForSEO, 28/12/2026) and has adverts. PURE
// module.
import { TECNOLOGIA_PAGES, type TecnologiaCategory } from '../tecnologia'
import type { SearchLanding } from './core'

const PITCH: Readonly<Record<TecnologiaCategory, string>> = {
  consola: ' de tiendas, Mercado Libre y Facebook: precio de cada una, modelo y memoria.',
  tablet: ' de tiendas, Mercado Libre y Facebook: precio, pantalla y memoria de cada una.',
  monitor: ' de tiendas, Mercado Libre y Facebook: precio, pulgadas, resolución y Hz de cada uno.',
  smartwatch: ' de tiendas, Mercado Libre y Facebook: precio y modelo de cada uno.',
  ereader: ' de tiendas, Mercado Libre y Facebook: precio y modelo de cada uno.',
  proyector: ' de tiendas, Mercado Libre y Facebook: precio y modelo de cada uno.',
  cuatriciclo: ' de Mercado Libre y Facebook: precio, modelo y cilindrada de cada uno.',
}

const landing =
  (category: TecnologiaCategory) =>
  (
    slug: string,
    name: string,
    noun: string,
    filters: Record<string, string>,
    lead: string,
    keywords: readonly string[]
  ): SearchLanding => ({
    path: `${TECNOLOGIA_PAGES[category].path}/${slug}`,
    filters,
    name,
    title: `${name} en Uruguay: precios`,
    lead,
    pitch: PITCH[category],
    noun,
    keywords,
  })

const consola = landing('consola')
const tablet = landing('tablet')
const monitor = landing('monitor')
const reloj = landing('smartwatch')
const lector = landing('ereader')
const cuatri = landing('cuatriciclo')

export const TECNOLOGIA_LANDINGS: Readonly<Record<TecnologiaCategory, readonly SearchLanding[]>> =
  Object.freeze({
    consola: [
      consola(
        'playstation-5',
        'PlayStation 5',
        'PlayStation 5',
        { tipo: 'ps5' },
        'PS5 con lector, digital, Slim y Pro, nuevas y usadas. La digital no lee discos: sólo juegos de la tienda en línea.',
        ['ps5', 'play 5', 'play station 5', 'playstation 5']
      ),
      consola(
        'playstation-4',
        'PlayStation 4',
        'PlayStation 4',
        { tipo: 'ps4' },
        'PS4 común, Slim y Pro, casi todas usadas. Pedí verla andando con un juego y escuchá el ventilador: el ruido es polvo o desgaste.',
        ['ps4', 'play 4', 'play station 4', 'playstation 4']
      ),
      consola(
        'playstation-3',
        'PlayStation 3',
        'PlayStation 3',
        { tipo: 'ps3' },
        'PS3 usadas, muchas con juegos incluidos. Preguntá si tiene los dos controles y si lee discos: el lector es lo que primero falla.',
        ['ps3', 'play 3', 'play station 3', 'playstation 3']
      ),
      consola(
        'xbox',
        'Xbox',
        'consolas Xbox',
        { tipo: 'xbox-series,xbox-one,xbox-360' },
        'Xbox Series X y S, One y 360, nuevas y usadas. La Series S es digital y tiene menos memoria: por eso cuesta mucho menos que la X.',
        ['xbox', 'xbox series s', 'xbox series x', 'xbox one', 'xbox 360']
      ),
      consola(
        'nintendo-switch',
        'Nintendo Switch',
        'Nintendo Switch',
        { tipo: 'switch-2,switch' },
        'Switch, Switch Lite, OLED y Switch 2, nuevas y usadas. La Lite no se conecta al televisor.',
        ['switch', 'nintendo switch', 'switch oled', 'switch lite', 'switch 2', 'nintendo']
      ),
      consola(
        'usadas',
        'Consolas usadas',
        'consolas usadas',
        { estado: 'usado' },
        'Todas las consolas usadas, de la PS2 a la PS5. Pedí verla encendida con un juego y que el dueño saque su cuenta antes de pagar.',
        ['consola usada', 'consolas usadas', 'play usada']
      ),
    ],
    tablet: [
      tablet(
        'ipad',
        'iPad',
        'iPad',
        { tipo: 'ipad' },
        'iPad, Air, Pro y mini, nuevos y usados. En uno usado, que el dueño lo saque de su cuenta de iCloud delante tuyo.',
        ['ipad', 'ipad air', 'ipad pro', 'ipad mini', 'tablet apple']
      ),
      tablet(
        'samsung',
        'Tablets Samsung',
        'tablets Samsung',
        { marca: 'samsung' },
        'Galaxy Tab A para gastar menos y Tab S para dibujar y trabajar, que además trae lápiz. Nuevas y usadas.',
        ['tablet samsung', 'galaxy tab', 'samsung tab']
      ),
      tablet(
        'xiaomi',
        'Tablets Xiaomi',
        'tablets Xiaomi',
        { marca: 'xiaomi' },
        'Redmi Pad, Xiaomi Pad y Poco Pad. El mismo modelo se vende con varias memorias: compará la misma.',
        ['tablet xiaomi', 'redmi pad', 'xiaomi pad']
      ),
      tablet(
        'lenovo',
        'Tablets Lenovo',
        'tablets Lenovo',
        { marca: 'lenovo' },
        'Lenovo Tab e IdeaTab nuevas y usadas, con la pantalla y la memoria que dice cada aviso.',
        ['tablet lenovo', 'lenovo tab']
      ),
      tablet(
        'usadas',
        'Tablets usadas',
        'tablets usadas',
        { estado: 'usado' },
        'Tablets usadas de todas las marcas. Probá la pantalla entera con el dedo y confirmá que no tenga la cuenta del dueño.',
        ['tablet usada', 'tablets usadas', 'ipad usado']
      ),
    ],
    monitor: [
      monitor(
        'gamer',
        'Monitores gamer',
        'monitores gamer',
        { tipo: 'gamer' },
        'Monitores de 120 Hz para arriba y líneas para jugar, nuevos y usados. Mirá si tu placa de video llega a esos cuadros.',
        ['monitor gamer', 'monitor 144hz', 'monitor gaming']
      ),
      monitor(
        '24-pulgadas',
        'Monitores 24 pulgadas',
        'monitores de 24 pulgadas',
        { pantalla: '24' },
        'De 23 a 25 pulgadas: el tamaño más común para un escritorio. Acá Full HD se ve bien.',
        ['monitor 24', 'monitor 24 pulgadas']
      ),
      monitor(
        '27-pulgadas',
        'Monitores 27 pulgadas',
        'monitores de 27 pulgadas',
        { pantalla: '27' },
        'De 26 a 28 pulgadas. En este tamaño conviene 2K: con Full HD las letras se ven gruesas de cerca.',
        ['monitor 27', 'monitor 27 pulgadas']
      ),
      monitor(
        'samsung',
        'Monitores Samsung',
        'monitores Samsung',
        { marca: 'samsung' },
        'Los Samsung comunes para trabajar y la línea Odyssey para jugar, con más Hz.',
        ['monitor samsung', 'odyssey']
      ),
      monitor(
        'curvos',
        'Monitores curvos',
        'monitores curvos',
        { curvo: '1' },
        'Monitores curvos nuevos y usados. La curva se nota desde 32 pulgadas o en un ultraancho; en 24 casi no cambia nada.',
        ['monitor curvo', 'monitor curved']
      ),
      monitor(
        'usados',
        'Monitores usados',
        'monitores usados',
        { estado: 'usado' },
        'Monitores usados. Pedí verlo con una imagen toda blanca y otra toda negra: ahí aparecen los píxeles quemados.',
        ['monitor usado', 'monitores usados', 'monitor barato']
      ),
    ],
    smartwatch: [
      reloj(
        'apple-watch',
        'Apple Watch',
        'Apple Watch',
        { tipo: 'apple-watch' },
        'Apple Watch SE, Series y Ultra, nuevos y usados. Sólo anda con iPhone. En uno usado, que lo desvinculen delante tuyo.',
        ['apple watch', 'reloj apple', 'iwatch']
      ),
      reloj(
        'samsung',
        'Galaxy Watch',
        'relojes Samsung',
        { tipo: 'galaxy-watch' },
        'Galaxy Watch y Galaxy Fit, nuevos y usados. Los Watch actuales sólo andan con teléfonos Android.',
        ['galaxy watch', 'reloj samsung', 'smartwatch samsung']
      ),
      reloj(
        'garmin',
        'Garmin',
        'relojes Garmin',
        { tipo: 'garmin' },
        'Forerunner para correr, Fenix e Instinct para el aire libre, Venu para todos los días. Andan con iPhone y con Android.',
        ['garmin', 'reloj garmin', 'forerunner', 'fenix']
      ),
    ],
    ereader: [
      lector(
        'kindle',
        'Kindle',
        'Kindle',
        { tipo: 'kindle' },
        'Kindle común, Paperwhite, Scribe y Colorsoft, nuevos y usados. En uno usado, que lo desvinculen de su cuenta de Amazon.',
        ['kindle', 'kindle paperwhite', 'ebook kindle']
      ),
    ],
    proyector: [],
    cuatriciclo: [
      cuatri(
        'utv',
        'UTV',
        'UTV',
        { tipo: 'utv' },
        'UTV de trabajo y de paseo, nuevos y usados: UForce, Defender, Mule, Ranger, Pioneer y otros. Tienen volante, asientos y casi siempre caja de carga.',
        ['utv', 'side by side', 'uforce']
      ),
      cuatri(
        'infantiles',
        'Cuatriciclos infantiles',
        'cuatriciclos infantiles',
        { tipo: 'infantil' },
        'Cuatriciclos chicos a nafta, de 49 o 50 cc. Los de juguete a batería no están en esta lista.',
        ['cuatriciclo infantil', 'cuatriciclo para ninos', 'mini cuatriciclo', 'cuatriciclo 50cc']
      ),
      cuatri(
        'usados',
        'Cuatriciclos usados',
        'cuatriciclos usados',
        { estado: 'usado' },
        'Cuatriciclos y UTV usados. Pedí verlo arrancar en frío y probá la 4x4 y la reversa antes de pagar.',
        ['cuatriciclo usado', 'cuatriciclos usados', 'utv usado']
      ),
    ],
  })
export const ALL_TECNOLOGIA_LANDINGS: readonly SearchLanding[] = Object.freeze(
  Object.values(TECNOLOGIA_LANDINGS).flat()
)
