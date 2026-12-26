// Qué se vacía en un aviso que su dueño retiró (docs/app/AVISOS_VENDIDOS.md): queda qué era, qué pedía y
// qué pasó; se van sus fotos, su enlace y lo que el vendedor escribió. Lo usan la lista y la ficha de
// cada rubro. Un alquiler tiene sus avisos adentro: `withoutRentalAdvert`, en `rentalClosed.ts`.

/** Equipar, monopatines, bicicletas, cortadoras y repuestos. */
export const REMOVED_LISTING = { image: null, url: '' }

/** `photoRead` lleva la foto de la que se leyeron los datos. */
export const REMOVED_COMPUTER = { ...REMOVED_LISTING, photoRead: null }

/** `risks` son citas textuales del vendedor. */
export const REMOVED_MOTO = { picture: null, pictures: [], permalink: '', risks: [] }

/** `photoInspection` lleva una foto por daño. */
export const REMOVED_CAR = { ...REMOVED_MOTO, photoInspection: null }

export const REMOVED_SALE = { ...REMOVED_LISTING, images: [], description: '' }
