// The words of each technology directory: head, how to choose and questions. The filters and the rest of
// its data are in utils/tecnologia.ts. Nothing here states a price: those come from the last run.
import { equiparMoney } from './equipar'
import type { FaqItem } from './faqAnswers'
import {
  TECNOLOGIA_PAGES,
  type TecnologiaCategory,
  type TecnologiaCoverage,
  type TecnologiaSummaryRow,
} from './tecnologia'

export interface TecnologiaPageCopy {
  /** `<title>` without the brand, and H1. */
  title: string
  /** 150 characters or fewer. */
  description: string
  lead: string
  keywords: readonly string[]
  /** «Qué mirar antes de comprar»: each one starts with what it is about. */
  tips: ReadonlyArray<{ term: string; text: string }>
  faq: readonly FaqItem[]
}

export const TECNOLOGIA_COPY: Readonly<Record<TecnologiaCategory, TecnologiaPageCopy>> =
  Object.freeze({
    consola: {
      title: 'Consolas en Uruguay: PlayStation, Xbox y Nintendo',
      description:
        'PS5, PS4, Xbox, Nintendo Switch y portátiles nuevas y usadas de tiendas, Mercado Libre y Facebook, con el precio de cada modelo.',
      lead: 'PlayStation, Xbox, Nintendo y portátiles, nuevas y usadas, de tiendas, Mercado Libre y Facebook Marketplace en una sola lista.',
      keywords: [
        'consolas uruguay',
        'ps5 uruguay',
        'playstation 5 precio',
        'nintendo switch uruguay',
      ],
      tips: [
        {
          term: 'Con lector o digital',
          text: 'una consola digital no lee discos: no podés comprar juegos usados ni revenderlos.',
        },
        {
          term: 'Usada',
          text: 'pedí verla encendida con un juego por diez minutos. Escuchá si el ventilador hace ruido y probá los dos controles.',
        },
        {
          term: 'Bloqueo en línea',
          text: 'una consola suspendida por el fabricante no entra a jugar por internet. Pedí que inicie sesión delante tuyo.',
        },
        {
          term: 'Cuenta del dueño anterior',
          text: 'que la borre y la restablezca de fábrica antes de que pagues.',
        },
      ],
      faq: [
        {
          id: 'consola-usada',
          question: '¿Conviene una consola usada?',
          answer:
            'Conviene si la diferencia con la nueva paga el riesgo: una usada casi nunca tiene garantía. Arriba, «Cuánto se pide hoy» muestra las dos cifras de cada consola cuando hay avisos suficientes. Pedí verla andando con un juego y que el dueño saque su cuenta.',
        },
        {
          id: 'consola-region',
          question: '¿Importa de qué región es la consola?',
          answer:
            'Para los juegos en disco, en general no en las consolas actuales. Sí importan el enchufe, la garantía (la de otro país no suele valer en Uruguay) y la tienda en línea, que depende de la región de tu cuenta.',
        },
      ],
    },
    tablet: {
      title: 'Tablets en Uruguay: iPad, Samsung y Android',
      description:
        'iPad, Galaxy Tab, Lenovo, Xiaomi y otras tablets nuevas y usadas de tiendas, Mercado Libre y Facebook, con pantalla, memoria y precio.',
      lead: 'iPad, Galaxy Tab y tablets Android nuevas y usadas, con la pantalla y la memoria que dice cada aviso.',
      keywords: ['tablet uruguay', 'ipad uruguay precio', 'tablet samsung uruguay', 'tablet usada'],
      tips: [
        {
          term: 'Memoria',
          text: '64 GB alcanzan para ver video y navegar. Para juegos, dibujo o bajar series, desde 128 GB.',
        },
        {
          term: 'Con chip o sólo wifi',
          text: 'la mayoría es sólo wifi. Si la querés usar en la calle, buscá una con chip o compartí internet del celular.',
        },
        {
          term: 'iPad usado',
          text: 'que el dueño lo saque de su cuenta de iCloud delante tuyo. Con la cuenta puesta no se puede activar.',
        },
        {
          term: 'Actualizaciones',
          text: 'una tablet vieja deja de recibir versiones nuevas y algunas aplicaciones dejan de andar. Buscá el año del modelo antes de pagar.',
        },
      ],
      faq: [
        {
          id: 'tablet-usada',
          question: '¿Qué mirar en una tablet usada?',
          answer:
            'Que la pantalla responda en toda la superficie, que cargue y aguante, y que no tenga la cuenta del dueño anterior (iCloud en un iPad, Google en Android). Pedí que la restablezca de fábrica delante tuyo y activala vos.',
        },
        {
          id: 'tablet-notebook',
          question: '¿Una tablet reemplaza a una notebook?',
          answer:
            'Para leer, mirar video, dibujar y tomar notas, sí. Para planillas grandes, programas de escritorio o trabajar con varias ventanas, una notebook usada suele rendir más por la misma plata.',
        },
      ],
    },
    monitor: {
      title: 'Monitores en Uruguay: para trabajar y gamer',
      description:
        'Monitores nuevos y usados de tiendas, Mercado Libre y Facebook: filtrá por pulgadas, resolución, Hz y panel, y compará el precio por modelo.',
      lead: 'Monitores nuevos y usados para trabajar y para jugar. Filtrá por pulgadas, resolución, Hz y panel.',
      keywords: [
        'monitor uruguay',
        'monitor gamer uruguay',
        'monitor 27 pulgadas',
        'monitor usado',
      ],
      tips: [
        {
          term: 'Tamaño y resolución',
          text: 'Full HD se ve bien hasta 24 pulgadas. En 27 conviene 2K, y desde 32, 4K: si no, las letras se ven gruesas.',
        },
        {
          term: 'Hz',
          text: '60 o 75 alcanzan para trabajar. Para juegos rápidos, 144 o más, si la placa de video llega a esos cuadros.',
        },
        {
          term: 'Panel',
          text: 'IPS tiene mejor color y se ve bien de costado; VA, negros más oscuros; OLED, el mejor contraste, con riesgo de marcas fijas.',
        },
        {
          term: 'Conexión',
          text: 'mirá que tenga la entrada de tu computadora (HDMI, DisplayPort o USB-C) y que ese cable soporte los Hz que querés.',
        },
      ],
      faq: [
        {
          id: 'monitor-usado',
          question: '¿Qué mirar en un monitor usado?',
          answer:
            'Pedí verlo con una imagen toda blanca y otra toda negra: ahí aparecen los píxeles quemados, las manchas y las fugas de luz. Probá las entradas que vas a usar y que el soporte no esté flojo.',
        },
        {
          id: 'monitor-televisor',
          question: '¿Puedo usar un televisor como monitor?',
          answer:
            'Sí, para ver video o jugar de lejos. De cerca un televisor chico suele tener menos resolución y más retardo, y las letras se leen peor que en un monitor del mismo tamaño.',
        },
      ],
    },
    smartwatch: {
      title: 'Smartwatches en Uruguay: Apple, Samsung y Garmin',
      description:
        'Apple Watch, Galaxy Watch, Garmin, Amazfit y Xiaomi nuevos y usados de tiendas, Mercado Libre y Facebook, con el precio de cada modelo.',
      lead: 'Apple Watch, Galaxy Watch, Garmin y otros relojes inteligentes, nuevos y usados.',
      keywords: [
        'smartwatch uruguay',
        'apple watch uruguay',
        'reloj inteligente',
        'garmin uruguay',
      ],
      tips: [
        {
          term: 'Tu teléfono',
          text: 'un Apple Watch sólo anda con iPhone y un Galaxy Watch nuevo sólo con Android. Garmin, Amazfit y Xiaomi andan con los dos.',
        },
        {
          term: 'Batería',
          text: 'Apple y Samsung se cargan casi todos los días. Garmin, Amazfit y las pulseras de Xiaomi duran varios días.',
        },
        {
          term: 'Usado',
          text: 'que el dueño lo desvincule de su teléfono delante tuyo. Un Apple Watch atado a otra cuenta no se activa.',
        },
        {
          term: 'Originales y copias',
          text: 'hay copias con nombres parecidos. Si un modelo caro se ofrece por mucho menos que el resto, pedí la caja y el número de serie.',
        },
      ],
      faq: [
        {
          id: 'reloj-android',
          question: '¿Un Apple Watch anda con Android?',
          answer:
            'No. Hace falta un iPhone para configurarlo y usarlo. Con un teléfono Android mirá Galaxy Watch, Garmin, Amazfit, Huawei o Xiaomi.',
        },
        {
          id: 'reloj-chip',
          question: '¿Qué es un reloj con chip o «Cellular»?',
          answer:
            'Uno que se conecta a la red móvil sin el teléfono cerca. Necesita un plan de tu operadora que lo admita: preguntá antes de pagar la diferencia. Sin ese plan funciona igual que uno común.',
        },
      ],
    },
    ereader: {
      title: 'Kindle y lectores de libros en Uruguay',
      description:
        'Kindle, Kobo, Boox y otros lectores de tinta electrónica nuevos y usados de tiendas, Mercado Libre y Facebook de Uruguay, con su precio.',
      lead: 'Kindle, Kobo y otros lectores de tinta electrónica, nuevos y usados. Una tablet no es lo mismo: su pantalla emite luz y la batería dura horas, no semanas.',
      keywords: [
        'kindle uruguay',
        'ebook uruguay',
        'lector de libros electronicos',
        'kobo uruguay',
      ],
      tips: [
        {
          term: 'Luz propia',
          text: 'los modelos viejos no tienen. Si leés de noche, confirmá que la tenga y, mejor, que se pueda poner cálida.',
        },
        {
          term: 'Tus libros',
          text: 'Kindle compra en Amazon y Kobo abre EPUB directo. Si ya tenés libros en EPUB, mirá primero Kobo, PocketBook o Boox.',
        },
        {
          term: 'Memoria',
          text: 'un libro ocupa pocos megas: 8 o 16 GB alcanzan para miles. Sólo hace falta más para audiolibros o historietas.',
        },
        {
          term: 'Usado',
          text: 'que lo desvinculen de su cuenta. Mirá la pantalla en blanco: las rayas o manchas fijas no se arreglan.',
        },
      ],
      faq: [
        {
          id: 'kindle-epub',
          question: '¿Un Kindle lee EPUB?',
          answer:
            'No lo abre directo, pero Amazon lo convierte si se lo mandás con «Enviar a Kindle». Kobo, PocketBook y Boox sí abren EPUB copiado desde la computadora.',
        },
      ],
    },
    proyector: {
      title: 'Proyectores en Uruguay: nuevos y usados',
      description:
        'Proyectores para cine en casa y oficina, y miniproyectores, nuevos y usados, de tiendas, Mercado Libre y Facebook de Uruguay, con su precio.',
      lead: 'Proyectores para cine en casa y oficina y miniproyectores, nuevos y usados.',
      keywords: [
        'proyector uruguay',
        'mini proyector',
        'proyector epson uruguay',
        'proyector usado',
      ],
      tips: [
        {
          term: 'Brillo',
          text: 'mirá los lúmenes ANSI. Muchos miniproyectores anuncian miles de «lúmenes» sin decir cuáles: sirven sólo a oscuras.',
        },
        {
          term: 'Resolución real',
          text: '«Soporta 4K» o «soporta Full HD» quiere decir que acepta esa señal, no que la proyecte. Buscá la resolución nativa.',
        },
        {
          term: 'Distancia',
          text: 'medí de la pared al lugar donde va. Uno común necesita entre dos metros y medio y tres para cien pulgadas; uno de tiro corto, mucho menos.',
        },
        {
          term: 'Usado',
          text: 'preguntá las horas de lámpara y cuánto sale una nueva: puede costar tanto como el proyector.',
        },
      ],
      faq: [
        {
          id: 'proyector-televisor',
          question: '¿Proyector o televisor?',
          answer:
            'Un televisor se ve bien de día y trae parlantes. Un proyector da una imagen mucho más grande por la misma plata, pero necesita oscuridad, una pared lisa y casi siempre un parlante aparte.',
        },
      ],
    },
    cuatriciclo: {
      title: 'Cuatriciclos en Uruguay: nuevos y usados',
      description:
        'Cuatriciclos, UTV e infantiles nuevos y usados de Mercado Libre y Facebook: filtrá por marca, modelo y cilindrada, y compará precios.',
      lead: 'Cuatriciclos para el campo y el paseo, UTV de dos o más asientos e infantiles a nafta, nuevos y usados.',
      keywords: ['cuatriciclos uruguay', 'cuatriciclo usado', 'utv uruguay', 'cuatriciclo 4x4'],
      tips: [
        {
          term: 'Cuatriciclo o UTV',
          text: 'en el cuatriciclo se va a caballo y se maneja con manillar. El UTV tiene asientos, volante y casi siempre caja de carga: por eso cuesta bastante más.',
        },
        {
          term: 'Cilindrada',
          text: 'para trabajar o llevar carga se buscan 400 cc o más con 4x4. Los de 125 a 250 cc suelen ser de tracción trasera, para paseo.',
        },
        {
          term: 'Usado',
          text: 'pedí verlo arrancar en frío, probá la 4x4 y la reversa, y mirá los fuelles de los ejes: si están rotos entra tierra y se gasta la junta.',
        },
        {
          term: 'Papeles',
          text: 'preguntá si está empadronado, a nombre de quién y si tiene deuda. Muchos se venden sin empadronar, y eso cambia dónde lo podés usar.',
        },
      ],
      faq: [
        {
          id: 'cuatriciclo-infantil',
          question: '¿Qué es un cuatriciclo infantil en esta lista?',
          answer:
            'Uno chico con motor a nafta, casi siempre de 49 o 50 cc. Los de juguete a batería de 6 o 12 voltios no están: son otro producto y otro precio.',
        },
        {
          id: 'cuatriciclo-usado',
          question: '¿Conviene un cuatriciclo usado?',
          answer:
            'Depende del trato que tuvo: el barro y el agua gastan ejes, frenos y rulemanes aunque tenga pocas horas. Arriba, «Cuánto se pide hoy» muestra el precio nuevo y el usado de cada tipo cuando hay avisos suficientes. Descontá del precio lo que cueste arreglar.',
        },
      ],
    },
  })

/** «PlayStation 5: $ 33.990 nueva y $ 24.000 usada», with only the halves that were measured. */
function summaryText(category: TecnologiaCategory, row: TecnologiaSummaryRow): string {
  const ending = TECNOLOGIA_PAGES[category].feminine ? 'a' : 'o'
  const halves = [
    row.newMedianUyu && `${equiparMoney(row.newMedianUyu)} nuev${ending}`,
    row.usedMedianUyu && `${equiparMoney(row.usedMedianUyu)} usad${ending}`,
  ].filter(Boolean)
  return `${row.label}, ${halves.join(' y ')}`
}

/** «¿Cuánto sale…?», written with the last run. Without one, the page does not ask it. */
export function tecnologiaPriceFaq(
  category: TecnologiaCategory,
  coverage: TecnologiaCoverage | null
): FaqItem | null {
  const rows = (coverage?.summary ?? []).filter(row => row.newMedianUyu || row.usedMedianUyu)
  if (!rows.length) return null
  const { one, feminine } = TECNOLOGIA_PAGES[category]
  return {
    id: `${category}-precio`,
    question: `¿Cuánto sale ${feminine ? 'una' : 'un'} ${one} en Uruguay?`,
    answer: `Lo que se suele pedir en los avisos de hoy (la mediana): ${rows
      .slice(0, 8)
      .map(row => summaryText(category, row))
      .join('; ')}. Son precios pedidos, no de venta cerrada.`,
  }
}
