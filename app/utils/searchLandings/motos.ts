// `/motos-usadas-uruguay/motos-<búsqueda>`: the used-motorcycle directory with a brand, a type, a
// size or a department set. The slug starts with `motos-` because `/motos-usadas-uruguay/<marca>-<modelo>`
// is already the price page of a model. PURE module.
import { slugifyText } from '../longform'
import type { SearchLanding } from './core'

const PITCH =
  ' de Mercado Libre y Facebook: foto, precio, año, kilómetros y cilindrada, y la comparación con la misma moto.'

const moto = (
  slug: string,
  name: string,
  filters: Record<string, string>,
  lead: string,
  keywords?: readonly string[]
): SearchLanding => ({
  path: `/motos-usadas-uruguay/motos-${slug}`,
  filters,
  name,
  title: `${name}${name.includes(' en ') ? '' : ' en Uruguay'}`,
  lead,
  pitch: PITCH,
  noun: `${name.charAt(0).toLowerCase()}${name.slice(1)}`,
  ...(keywords && { keywords }),
})

/** By brand: what each one sells here and what to look at, from the adverts of 28/12/2026. */
const BRANDS: ReadonlyArray<readonly [slug: string, name: string, lead: string]> = [
  [
    'honda',
    'Honda',
    'Es la marca con más avisos. Hay de las dos puntas: Wave 110, CB 125F y XR 125L para todos los días, y CB 500 X, Twister o Tornado 250 para ruta y campo. Elegí el modelo antes de comparar precios.',
  ],
  [
    'yamaha',
    'Yamaha',
    'YBR 125 y Crypton para trabajar, FZ y FZ25 para ciudad y ruta, Ray ZR en scooter y las MT y R de más cilindrada. Elegí el modelo antes de comparar precios.',
  ],
  [
    'yumbo',
    'Yumbo',
    'Casi todas son de hasta 125 cc: GS 125, City, Max, Milestone y C110. Son de las usadas más baratas del directorio; en motos de este precio mirá papeles y deuda de patente antes que la chapa.',
  ],
  [
    'zanella',
    'Zanella',
    'Sapucai 125 y 200, ZB 110, ZR en varias cilindradas y la Patagonian Eagle entre las custom. El mismo nombre sale en más de un motor: filtrá por cilindrada para no comparar una 125 con una 200.',
  ],
  [
    'baccio',
    'Baccio',
    'PX 110, P110, X3M y Classic, casi todas de hasta 125 cc. Son motos de precio bajo: una con deuda de patente puede deber más de lo que ahorrás.',
  ],
  [
    'bmw',
    'BMW',
    'Sobre todo la línea GS: G 310, G 650, F 750, F 800 y F 850. En este tramo pedí los comprobantes de service y si las valijas y las defensas entran en el precio.',
  ],
  [
    'kawasaki',
    'Kawasaki',
    'Casi todas son de más de 250 cc: Versys 650, Ninja en varias cilindradas, Vulcan y ER-6N, con algunas KLX de campo. Filtrá por modelo: dentro de «Ninja» entra desde una 250 hasta una ZX-14.',
  ],
  [
    'ktm',
    'KTM',
    'Duke 200, 250 y 390, RC y toda la familia Adventure. «Adventure» solo no dice nada del precio: va de la 390 a la 1290, así que mirá la cilindrada de cada aviso.',
  ],
  [
    'suzuki',
    'Suzuki',
    'De la GN 125 y la Inazuma 250 a V-Strom, Bandit y Hayabusa. Hay bastantes modelos que ya no se venden nuevos: preguntá por los repuestos antes de cerrar.',
  ],
  [
    'bajaj',
    'Bajaj',
    'Pulsar NS y RS 200, Dominar 400, Discover y Pulsar 135. La NS 200 se publica con carburador y con inyección (FI): son dos precios distintos.',
  ],
  [
    'harley-davidson',
    'Harley-Davidson',
    'Sportster, Dyna, Softail y Touring. En estas motos el precio depende mucho de los accesorios y del mantenimiento: pedí la lista de cambios y si conserva las piezas originales.',
  ],
  [
    'royal-enfield',
    'Royal Enfield',
    'Himalayan, Classic 350, Hunter 350, Meteor 350 y las 650. Son modelos recientes, así que preguntá si la garantía sigue vigente y si pasa al nuevo dueño.',
  ],
  [
    'cfmoto',
    'CFMoto',
    'NK 250 y 650, MT, SR y CL-X. Casi todas tienen pocos años: compará siempre con lo que sale la misma nueva y preguntá por la garantía.',
  ],
  [
    'keeway',
    'Keeway',
    'RKS 125, K-Light, Superlight y V302C. Hay motos de calle y custom chicas con el mismo nombre de marca: elegí el tipo para compararlas entre sí.',
  ],
  [
    'husqvarna',
    'Husqvarna',
    'Las Svartpilen y Vitpilen de calle y las de enduro y cross. Son dos usos distintos: en una de campo importan las horas de motor más que los kilómetros.',
  ],
  [
    'benelli',
    'Benelli',
    'TRK 502 y 251, Leoncino, Imperiale y TNT. La TRK sale en versión de calle y X, con otra suspensión y otro precio.',
  ],
  [
    'ducati',
    'Ducati',
    'Monster, Scrambler, Multistrada y las deportivas. Preguntá cuándo se hizo el último control de válvulas: es el service caro de la marca.',
  ],
  [
    'triumph',
    'Triumph',
    'Tiger, Bonneville, Street Triple y Speed. Pedí el historial de service y que la versión quede escrita: una misma Tiger tiene varias.',
  ],
]

const DEPARTMENTS: readonly string[] = [
  'Montevideo',
  'Canelones',
  'Maldonado',
  'Colonia',
  'San José',
  'Soriano',
  'Salto',
  'Paysandú',
  'Rocha',
  'Tacuarembó',
]

export const MOTO_LANDINGS: readonly SearchLanding[] = Object.freeze([
  ...BRANDS.map(([slug, name, lead]) =>
    moto(slug, `Motos ${name} usadas`, { marca: slug }, lead, [`${name} usada`, `motos ${name}`])
  ),
  moto(
    'electricas',
    'Motos eléctricas usadas',
    { combustible: 'electrica' },
    'Motos y scooters eléctricos usados. Lo que vale es la batería: preguntá cuántos kilómetros hace hoy con una carga, si se puede sacar para cargarla adentro y cuánto sale una nueva.',
    ['moto electrica', 'scooter electrico', 'ciclomotor electrico']
  ),
  moto(
    'scooter',
    'Scooters usados',
    { tipo: 'scooter' },
    'Scooters usados, a nafta y eléctricos: automáticos, con piso para apoyar los pies y lugar para el casco abajo del asiento. Fijate en la correa de transmisión, que es lo primero que se gasta.',
    ['scooter', 'scooters', 'moto automatica']
  ),
  moto(
    'enduro',
    'Motos enduro usadas',
    { tipo: 'enduro' },
    'Motos de enduro usadas, para campo y con luces. Una moto de campo se gasta por horas y no por kilómetros: mirá suspensión, corona y plásticos, y preguntá si está empadronada para la calle.',
    ['enduro', 'moto de campo']
  ),
  moto(
    'cross',
    'Motos de cross usadas',
    { tipo: 'cross' },
    'Motos de cross usadas. Muchas no están empadronadas y sólo sirven para pista: si la querés para la calle, preguntá por la libreta y la matrícula antes de ir a verla.',
    ['motocross', 'moto de cross', 'moto cross']
  ),
  moto(
    'custom',
    'Motos custom usadas',
    { tipo: 'custom,chopper' },
    'Custom y chopper usadas, de una 125 a una Harley. Manejo sentado y con los pies adelante; probala parado, porque el peso se siente al maniobrar.',
    ['custom', 'chopper', 'moto chopper', 'choperas']
  ),
  moto(
    'deportivas',
    'Motos deportivas usadas',
    { tipo: 'deportiva' },
    'Motos deportivas y de pista usadas, de una 200 a una 1000. Buscá marcas de caída en el escape, los estribos y las tapas del motor, y preguntá si se usó en pista.',
    ['deportiva', 'moto de pista', 'motos r']
  ),
  moto(
    'doble-proposito',
    'Motos doble propósito usadas',
    { tipo: 'doble-proposito' },
    'Motos para calle y camino de tierra: las XR y Tornado de siempre, y las Adventure y GS más grandes. Mirá la llanta delantera y la suspensión, que son las que cobran los pozos.',
    ['doble proposito', 'motos trail', 'adventure']
  ),
  moto(
    'naked',
    'Motos naked usadas',
    { tipo: 'naked' },
    'Motos de calle sin carenado, de las 125 a las 1000. Es el tipo con más avisos: sumá un tramo de cilindrada y un año para que la lista sea comparable.',
    ['naked', 'moto de calle']
  ),
  moto(
    '125',
    'Motos 125 usadas',
    { ccMin: '120', ccMax: '130' },
    'Motos de 125 cc usadas: las de trabajo y ciudad, con más avisos y repuestos que cualquier otra cilindrada. Incluye las 124 y 125 que el aviso o su ficha declaran.',
    ['125', '125cc', 'moto 125', '125 cc']
  ),
  moto(
    '150',
    'Motos 150 usadas',
    { ccMin: '145', ccMax: '165' },
    'Motos de alrededor de 150 cc usadas (149 a 165): un paso más que una 125 para salir a la ruta, con consumo parecido.',
    ['150', '150cc', 'moto 150', '150 cc']
  ),
  moto(
    '200',
    'Motos 200 usadas',
    { ccMin: '190', ccMax: '210' },
    'Motos de alrededor de 200 cc usadas: Duke, Pulsar NS y RS, ZR y las de campo. Alcanzan para ruta de a uno y siguen siendo baratas de mantener.',
    ['200', '200cc', 'moto 200', '200 cc']
  ),
  moto(
    '250',
    'Motos 250 usadas',
    { ccMin: '240', ccMax: '260' },
    'Motos de 250 cc usadas: Twister, Tornado, Inazuma, FZ25, Duke 250 y Ninja 250. Hay de calle, de campo y deportivas: elegí el tipo antes de comparar.',
    ['250', '250cc', 'moto 250', '250 cc']
  ),
  moto(
    'baratas',
    'Motos usadas baratas',
    { precioMaxUsd: '1000' },
    'Motos usadas de hasta US$ 1.000. A este precio lo que decide son los papeles: pedí la libreta, consultá la deuda de patente por matrícula y desconfiá de una que se vende «sin papeles».',
    ['moto barata', 'motos economicas', 'motos hasta 1000 dolares']
  ),
  ...DEPARTMENTS.map(name =>
    moto(
      `en-${slugifyText(name)}`,
      `Motos usadas en ${name}`,
      { departamento: name },
      `Motos usadas publicadas en el departamento de ${name} en Mercado Libre y Facebook Marketplace, comparadas con las mismas motos de todo el país.`
    )
  ),
])
