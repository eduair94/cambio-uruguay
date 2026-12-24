// Adónde puede apuntar un 0 km leído de la web de una marca o de una concesionaria, y qué servidores
// pueden poner su foto (además del propio sitio). Espejo de classes/autos/newWeb/hosts.ts
// (tests/unit/carSourcesParity.test.ts compara las reglas).
interface NewCarHosts {
  links: readonly string[]
  pictures: readonly string[]
}

export const NEW_CAR_HOSTS: Readonly<Record<'marca' | 'concesionaria', NewCarHosts>> = {
  marca: {
    links: [
      'byd.com.uy',
      'changan.uy',
      'chery.com.uy',
      'geely.com.uy',
      'gwm.com.uy',
      'hondauruguay.com',
      'jetour.com.uy',
      'jmev.com.uy',
      'karry.com.uy',
      'kia.com.uy',
      'lynkco.uy',
      'mazda.com.uy',
      'mguruguay.com.uy',
      'mini.com.uy',
      'mitsubishi-motors.com.uy',
      'nevo.com.uy',
      'omodajaecoo.com.uy',
      'riddara.com.uy',
      'seat.uy',
      'soueast.com.uy',
      'store.nissan.com.uy',
      'www.dongfengmotors.uy',
      'www.gacmotor.uy',
      'www.hyundai.com.uy',
      'www.kia.com.uy',
      'www.leapmotor.com.uy',
      'www.mazda.com.uy',
      'www.renault.com.uy',
      'www.toyota.com.uy',
      'www.volkswagen.com.uy',
      'www.wuling.uy',
    ],
    pictures: [
      'assets.volkswagen.com',
      'cdn.impel.io',
      'cdn.prod.website-files.com',
      'cdn.sanity.io',
      'ddam7hqojzrd9.cloudfront.net',
      'static.wixstatic.com',
    ],
  },
  concesionaria: {
    links: [
      'alpina.com.uy',
      'autoplaza.com.uy',
      'autostore.com.uy',
      'carone.com.uy',
      'chevroletmontevideo.com.uy',
      'gonzaloruiz.com.uy',
      'julioautomoviles.com.uy',
      'mariniosport.com',
      'motorlider.com.uy',
      'multimarca.com.uy',
      'rcristofano.com',
      'shoppingdeautos.uy',
      'silca.uy',
      'vladimir.com.uy',
      'wernerbernheim.com.uy',
      'www.autoland.com.uy',
      'www.boulevardautomoviles.uy',
      'www.chevroletflorida.com.uy',
      'www.fontes.uy',
      'www.masautos.com.uy',
      'www.motorlider.com.uy',
      'www.vipercar.com.uy',
    ],
    pictures: [
      'cdn.impel.io',
      'cdn.nibiru.services',
      'f.fcdn.app',
      'imagenes.boulevardautomoviles.uy',
      'sabkt-silca2.s3.amazonaws.com',
      'tyywkunwrdgtxslrqxox.supabase.co',
    ],
  },
}

const anyOf = (hosts: readonly string[]): string =>
  `(?:${hosts.map(host => host.replace(/[\\.]/g, '\\$&')).join('|')})`
export const newCarPermalink = ({ links }: NewCarHosts): RegExp =>
  new RegExp(`^https:\\/\\/${anyOf(links)}(?:\\/[^\\s"'<>\\\\]*)?$`)
export const newCarPictureHost = ({ links, pictures }: NewCarHosts): RegExp =>
  new RegExp(`^${anyOf([...links, ...pictures])}$`)
