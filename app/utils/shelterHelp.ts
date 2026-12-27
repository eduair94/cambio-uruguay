// The phones of `/ayuda-si-te-quedas-sin-techo-uruguay` (`<ShelterHelpLines>`). The rest of the page is
// `contenido/paginas/ayuda-si-te-quedas-sin-techo-uruguay.json`. PURE module: no Vue or Nuxt.
//
// Every phone here was read on an official page the day the page says (`verifiedAt`). A wrong number on this
// page costs somebody a night outside: change one only with the official page open, and never add a
// WhatsApp for the crisis lines, because no official page gives one. The page carries no ads (`NO_ADS`).

export interface HelpLine {
  readonly id: string
  /** What the reader needs, in their words. */
  readonly need: string
  readonly icon: string
  readonly phone: string
  /** Only digits: what the `tel:` link dials. */
  readonly dial: string
  readonly whatsapp?: { readonly shown: string; readonly number: string }
  readonly when: string
  readonly note: string
}

export const SHELTER_LINES: readonly HelpLine[] = [
  {
    id: 'dormir',
    need: 'Dónde dormir hoy',
    icon: 'mdi-home-roof',
    phone: '0800 365 0',
    dial: '08003650',
    whatsapp: { shown: '091 365 000', number: '59891365000' },
    when: 'Gratis, las 24 horas, todo el año',
    note: 'Es el equipo de calle del MIDES en Montevideo. En el interior, llamá al 911.',
  },
  {
    id: 'hablar',
    need: 'Hablar con alguien ahora',
    icon: 'mdi-hand-heart-outline',
    phone: '0800 0767',
    dial: '08000767',
    when: 'Gratis, confidencial, las 24 horas',
    note: 'Línea Vida, si pensás en hacerte daño o no das más. Desde el celular también es *0767.',
  },
  {
    id: 'tramites',
    need: 'Comida, tarjeta y trámites',
    icon: 'mdi-card-account-details-outline',
    phone: '0800 7263',
    dial: '08007263',
    when: 'Gratis, de lunes a viernes en horario de oficina',
    note: 'Atención del MIDES: comedores, Tarjeta Uruguay Social y la oficina que te queda cerca.',
  },
]
