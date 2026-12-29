// `/celulares-uruguay/celulares-<búsqueda>`: the phone directory with a brand or a price set. The slug
// starts with `celulares-` because `/celulares-uruguay/<marca>-<modelo>` is the page of a model. PURE
// module.
import type { SearchLanding } from './core'

const phones = (
  slug: string,
  name: string,
  filters: Record<string, string>,
  lead: string,
  keywords: readonly string[],
  title = `${name}: precios en Uruguay`,
  pitch = ' nuevos y usados en Uruguay: cada modelo con su memoria, desde cuánto sale nuevo, cuánto se pide por uno usado y la diferencia.'
): SearchLanding => ({
  path: `/celulares-uruguay/celulares-${slug}`,
  filters,
  name,
  title,
  lead,
  pitch,
  noun: `precios de ${name.replace(/^Celulares/, 'celulares')}`,
  keywords,
})

const USED_PITCH =
  ' usados en Mercado Libre: cuánto se suele pedir por cada modelo según la memoria y cuánto menos que uno nuevo.'

export const PHONE_LANDINGS: readonly SearchLanding[] = Object.freeze([
  phones(
    'iphone',
    'iPhone',
    { marca: 'apple' },
    'Todos los iPhone que se venden en Uruguay, nuevos y usados, con la diferencia entre los dos. El mismo modelo cambia mucho de precio entre vendedores y según la memoria: filtrá por los dos antes de comparar.',
    ['iphone', 'apple', 'celulares apple', 'celulares iphone', 'precio iphone'],
    'iPhone: precios en Uruguay por modelo'
  ),
  phones(
    'samsung',
    'Celulares Samsung',
    { marca: 'samsung' },
    'Galaxy A para gastar menos, Galaxy S para cámara y potencia, y los plegables Z. En la línea A el número dice la gama: un A57 está dos escalones arriba de un A17.',
    ['samsung', 'galaxy', 'samsung galaxy', 'telefonos samsung']
  ),
  phones(
    'motorola',
    'Celulares Motorola',
    { marca: 'motorola' },
    'Moto G en la gama de entrada y media, Edge un paso arriba y Razr los plegables. Es la marca con más modelos distintos: elegí la memoria y el precio y mirá qué queda.',
    ['motorola', 'moto g', 'motorola edge', 'telefonos motorola']
  ),
  phones(
    'xiaomi',
    'Celulares Xiaomi',
    { marca: 'xiaomi' },
    'Redmi, Redmi Note y Poco. Muchos se venden importados por fuera del distribuidor oficial: preguntá quién da la garantía acá antes de elegir el más barato.',
    ['xiaomi', 'redmi', 'poco', 'redmi note', 'telefonos xiaomi']
  ),
  phones(
    'honor',
    'Celulares Honor',
    { marca: 'honor' },
    'De los X y Play, que están entre los nuevos más baratos del país, a los 400 y 600. Compará la memoria: dos avisos del mismo nombre pueden ser de 128 y de 256 GB.',
    ['honor', 'telefonos honor']
  ),
  phones(
    'baratos',
    'Celulares baratos',
    { estado: 'nuevo', precioMax: '12000' },
    'Celulares nuevos de hasta $ 12.000. En este precio mirá primero la memoria: con 64 GB el teléfono se llena rápido entre WhatsApp y las fotos, y 128 GB suele costar poco más.',
    ['celular barato', 'celulares economicos', 'telefono barato', 'celulares en oferta'],
    'Celulares baratos en Uruguay',
    ' nuevos en tiendas uruguayas y Mercado Libre: cada modelo con su memoria, desde cuánto sale y en cuántos vendedores está.'
  ),
  phones(
    'usados',
    'Celulares usados',
    { estado: 'usado' },
    'Lo que se suele pedir por cada modelo usado, al lado de lo que sale nuevo. Dejamos afuera los que declaran una falla. Antes de pagar mirá la batería y comprobá que no tenga una cuenta bloqueada.',
    ['celular usado', 'celulares usados', 'telefonos usados', 'celulares de segunda mano'],
    'Celulares usados en Uruguay: precios',
    USED_PITCH
  ),
  phones(
    'iphone-usados',
    'iPhone usados',
    { estado: 'usado', marca: 'apple' },
    'Lo que se suele pedir por cada iPhone usado según la memoria, al lado de lo que sale nuevo. Pedí la condición de la batería (Ajustes, Batería) y que el dueño cierre su cuenta de iCloud delante tuyo: sin eso el teléfono queda bloqueado.',
    ['iphone usado', 'iphone usados', 'iphone segunda mano', 'comprar iphone usado'],
    'iPhone usados en Uruguay: precios',
    USED_PITCH
  ),
])
