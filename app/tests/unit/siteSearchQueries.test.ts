import { describe, expect, it } from 'vitest'
import { searchSiteNav } from '../../server/utils/siteNavIndex'
import { makeDoc, scoreDocs } from '../../utils/siteNav'

// El buscador del sitio con lo que la gente escribe. Los ocho primeros abrían otra página el 24/12/2026.
describe('el primer resultado es la página que contesta', () => {
  it.each([
    ['aumento jubilaciones 2027', '/guias/aumento-de-jubilaciones-uruguay'],
    ['aumento de jubilaciones', '/guias/aumento-de-jubilaciones-uruguay'],
    ['salario mínimo 2027', '/guias/salario-minimo-uruguay-cuanto-es'],
    ['tarifas ute 2027', '/factura-de-ute-uruguay'],
    ['tarifas antel 2027', '/planes-antel-uruguay'],
    ['bpc 2027', '/indicadores/bpc'],
    ['ur', '/glosario/unidad-reajustable'],
    ['cuando cobro bps', '/fecha-de-cobro-bps-uruguay'],
    ['usd', '/dolar-hoy'],
    ['aumento jubilados', '/guias/aumento-de-jubilaciones-uruguay'],
    ['aumento salarial 2027', '/guias/aumento-salarial-uruguay'],
    ['feriados 2027', '/feriados-2027-uruguay'],
    ['valor ur', '/indicadores/unidad-reajustable'],
    ['fecha de cobro bps', '/fecha-de-cobro-bps-uruguay'],
    ['multa por no votar', '/multa-por-no-votar-uruguay'],
    ['unidad indexada', '/indicadores/unidad-indexada'],
    ['bpc', '/indicadores/bpc'],
    ['salario minimo', '/guias/salario-minimo-uruguay-cuanto-es'],
    ['impuesto a la herencia', '/guias/hay-impuesto-a-la-herencia-uruguay'],
    ['prestamo sin recibo', '/prestamo-sin-recibo-de-sueldo-uruguay'],
    ['peso argentino', '/cotizacion/peso-argentino'],
    ['real', '/cotizacion/real'],
    ['euro', '/cotizacion/euro'],
    ['oro', '/cotizacion/oro'],
    ['prex', '/casa/prex'],
    ['nafta', '/precio-de-la-nafta-uruguay'],
    ['shein', '/guias/comprar-en-shein-desde-uruguay'],
    ['clearing', '/salir-del-clearing'],
    ['cotizacion', '/cotizacion'],
    ['dol', '/dolar-hoy'],
    ['invertir', '/inversiones-uruguay'],
    // «minipc» abría el salario mínimo con 154 mini PC publicadas (28/12/2026).
    ['minipc', '/computadoras-usadas-uruguay/mini-pc'],
    ['mini pc', '/computadoras-usadas-uruguay/mini-pc'],
    ['mini-pc', '/computadoras-usadas-uruguay/mini-pc'],
    ['all in one', '/computadoras-usadas-uruguay/all-in-one'],
    ['ddr5', '/computadoras-usadas-uruguay/memorias-ram'],
    ['aire acondicionado', '/equipar-casa-uruguay/productos/aire-acondicionado'],
    ['televisor', '/equipar-casa-uruguay/productos/tv'],
    // El directorio entero antes que sus páginas con un filtro, salvo que la búsqueda diga el filtro.
    ['motos', '/motos-usadas-uruguay'],
    ['moto usada', '/motos-usadas-uruguay'],
    ['motos honda', '/motos-usadas-uruguay/motos-honda'],
    ['moto electrica', '/motos-usadas-uruguay/motos-electricas'],
    ['cortacesped', '/cortadoras-de-cesped-uruguay'],
    ['cortadora de cesped', '/cortadoras-de-cesped-uruguay'],
    ['tractor', '/cortadoras-de-cesped-uruguay/tractores'],
    ['robot cortacesped', '/cortadoras-de-cesped-uruguay/robots'],
    ['celulares', '/celulares-uruguay'],
    ['celular usado', '/celulares-uruguay/celulares-usados'],
    ['iphone usado', '/celulares-uruguay/celulares-iphone-usados'],
    ['celulares samsung', '/celulares-uruguay/celulares-samsung'],
    ['iphone', '/celulares-uruguay/celulares-iphone'],
    ['scooter electrico', '/monopatines-electricos-uruguay'],
    // Una marca de autos y de motos es primero un auto: lo dice el orden de los directorios.
    ['honda', '/autos-usados-uruguay?q=honda'],
    ['bmw', '/autos-usados-uruguay?q=bmw'],
    // Una página con filtro que sólo coincide por su texto no le gana al directorio que se nombró.
    ['apartamento pocitos', '/apartamentos-en-venta/pocitos'],
    ['apartamento carrasco', '/apartamentos-en-venta/carrasco'],
    ['alquileres baratos', '/alquileres-uruguay/baratos-en-montevideo'],
    ['moto en venta', '/motos-usadas-uruguay'],
    ['venta de motos', '/motos-usadas-uruguay'],
    ['moto nueva', '/motos-usadas-uruguay'],
    ['moto usado', '/motos-usadas-uruguay'],
    ['moto 110', '/motos-usadas-uruguay'],
    ['celular en venta', '/celulares-uruguay'],
    ['celular nuevo', '/celulares-uruguay'],
    ['tv samsung', '/equipar-casa-uruguay/productos?q=tv%20samsung'],
    ['scooter 125', '/motos-usadas-uruguay?tipo=scooter'],
    ['tractor husqvarna', '/cortadoras-de-cesped-uruguay/tractores-husqvarna'],
    ['moto husqvarna montevideo', '/motos-usadas-uruguay?marca=husqvarna&departamento=Montevideo'],
    // La página que contesta una parte de lo pedido le gana a un análisis de lo mismo.
    ['alquiler apartamento maldonado', '/alquileres-uruguay/maldonado'],
    ['casa en alquiler salto', '/alquileres-uruguay/salto'],
    ['alquiler monoambiente montevideo', '/alquileres-uruguay/monoambientes-en-montevideo'],
    // «En venta» no es «usada», y «barato» solo no es una moto.
    ['cortadora de cesped en venta', '/cortadoras-de-cesped-uruguay'],
    ['comprar cortacesped', '/cortadoras-de-cesped-uruguay'],
    ['cortadora de cesped usada', '/cortadoras-de-cesped-uruguay/usadas'],
    ['tractor en venta', '/cortadoras-de-cesped-uruguay/tractores'],
    ['comprar dolares baratos', '/cotizacion/dolar'],
    ['hasta 1000 dolares', '/convertir/1000-dolares-a-pesos-uruguayos'],
    ['numero de telefono', '/sucursal'],
    ['bateria', '/paneles-solares-uruguay/equipos'],
    ['moto barata', '/motos-usadas-uruguay/motos-baratas'],
    ['venta apartamento', '/apartamentos-en-venta'],
    // Consolas, tablets, monitores, relojes, lectores y proyectores (29/12/2026).
    ['ps5', '/consolas-uruguay/playstation-5'],
    ['play 5', '/consolas-uruguay/playstation-5'],
    ['xbox', '/consolas-uruguay/xbox'],
    ['nintendo switch', '/consolas-uruguay/nintendo-switch'],
    ['consola', '/consolas-uruguay'],
    ['consola usada', '/consolas-uruguay/usadas'],
    ['ipad', '/tablets-uruguay/ipad'],
    ['tablet', '/tablets-uruguay'],
    ['tablet samsung', '/tablets-uruguay/samsung'],
    ['monitor', '/monitores-uruguay'],
    ['monitor gamer', '/monitores-uruguay/gamer'],
    ['monitor 27', '/monitores-uruguay/27-pulgadas'],
    ['smartwatch', '/smartwatches-uruguay'],
    ['reloj inteligente', '/smartwatches-uruguay'],
    ['apple watch', '/smartwatches-uruguay/apple-watch'],
    ['garmin', '/smartwatches-uruguay/garmin'],
    ['kindle', '/lectores-de-libros-uruguay/kindle'],
    ['proyector', '/proyectores-uruguay'],
    ['cuatriciclo', '/cuatriciclos-uruguay'],
    ['cuatriciclo usado', '/cuatriciclos-uruguay/usados'],
    ['cuatriciclo infantil', '/cuatriciclos-uruguay/infantiles'],
    ['utv', '/cuatriciclos-uruguay/utv'],
  ])('%s → %s', (query, path) => {
    expect(searchSiteNav(query, 3)[0]?.path).toBe(path)
  })

  it('la marca de un celular en otra cosa no abre los celulares', () => {
    expect(searchSiteNav('auriculares samsung', 5).map(hit => hit.path)).toEqual([])
    for (const [query, page] of [
      ['monitor samsung', '/monitores-uruguay'],
      ['tablet samsung', '/tablets-uruguay'],
      ['reloj xiaomi', '/smartwatches-uruguay'],
    ] as const)
      for (const hit of searchSiteNav(query, 5))
        expect(hit.path.startsWith(page), hit.path).toBe(true)
  })

  it('la publicidad del sitio no encabeza una búsqueda de tarifas de un servicio', () => {
    for (const query of ['tarifas ute 2027', 'tarifas antel 2027'])
      expect(searchSiteNav(query, 1)[0]?.path).not.toBe('/publicidad')
  })
})

describe('lo que está publicado y no tiene página propia', () => {
  it.each([
    ['gabinete', '/computadoras-usadas-uruguay?q=gabinete'],
    ['cochera', '/alquileres-uruguay?type=garaje'],
    ['paragolpes', '/repuestos-de-autos-uruguay?q=paragolpes'],
  ])('%s → el directorio con el filtro puesto', (query, path) => {
    const hits = searchSiteNav(query, 6)
    expect(hits.map(hit => hit.path)).toContain(path)
    expect(hits.find(hit => hit.path === path)!.title).not.toMatch(/^nav\./)
  })
})

describe('las reglas del puntaje', () => {
  const page = (to: string, title: string, keywords: string[] = [], description = '') =>
    makeDoc({ id: to, type: 'page', section: 'market', title, description, icon: '', to, keywords })
  const first = (query: string, docs: ReturnType<typeof page>[]) =>
    scoreDocs(query, docs)[0]?.doc.to

  it('una palabra clave suelta no le gana a la página que cubre todas las palabras', () => {
    const loose = page('/a', 'Pedir un aumento', ['aumento'])
    const whole = page('/b', 'Jubilaciones', [], 'Cuánto es el aumento.')
    expect(first('aumento de jubilaciones', [loose, whole])).toBe('/b')
  })

  it('el año no excluye a una página que no lo escribe, y desempata a favor de la que sí', () => {
    const plain = page('/a', 'Feriados')
    const dated = page('/b', 'Feriados y puentes', [], 'Los de 2027.')
    expect(scoreDocs('puentes feriados 2027', [plain, dated])[0]?.doc.to).toBe('/b')
    expect(first('feriados 2027', [plain])).toBe('/a')
    expect(scoreDocs('2027', [dated])).toHaveLength(1)
  })

  it('el plural encuentra el singular, pero la palabra exacta va primero', () => {
    const one = page('/a', 'Factura de la luz: la tarifa')
    const many = page('/b', 'Factura de la luz: tarifas')
    expect(scoreDocs('tarifas luz', [one, many]).map(hit => hit.doc.to)).toEqual(['/b', '/a'])
  })

  it('una sigla completa no es el principio de otra palabra; dos letras a medio escribir sí', () => {
    const country = page('/a', 'Uruguay de vacaciones')
    const unit = page('/b', 'Unidad reajustable', ['ur'])
    expect(first('ur', [country, unit])).toBe('/b')
    expect(first('uru', [country, unit])).toBe('/a')
  })
})
