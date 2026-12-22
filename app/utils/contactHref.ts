export interface DirectoryContact {
  kind: 'phone' | 'whatsapp' | 'email'
  value: string
}

/**
 * El enlace de un contacto relevado a mano (`tel:`, `wa.me`, `mailto:`), o `undefined` si el valor no
 * es un teléfono uruguayo ni un correo: un dato mal copiado se muestra como texto, no como un enlace
 * roto.
 */
export function contactHref(contact: DirectoryContact): string | undefined {
  if (contact.kind === 'email') {
    return /^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/.test(contact.value)
      ? `mailto:${contact.value}`
      : undefined
  }
  let number = contact.value.replace(/[\s().-]/g, '')
  if (/^0[249]\d{7}$/.test(number)) number = `+598${number.slice(1)}`
  else if (/^[24]\d{7}$/.test(number)) number = `+598${number}`
  else if (/^598[249]\d{7}$/.test(number)) number = `+${number}`
  if (!/^\+598[249]\d{7}$/.test(number)) return undefined
  return contact.kind === 'whatsapp' ? `https://wa.me/${number.slice(1)}` : `tel:${number}`
}
