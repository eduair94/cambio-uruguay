// "Uruguay a la vista": the three sites of the same author, shown as one family by the strip on top
// of every page (components/SiteFamilyStrip.vue) and presented on /proyectos.
//
// The repositories of Con la tuya and Trama keep the same list, with the same names and order: a
// change here goes there too. Not to be confused with FamiliaNav, the menu between directories.
//
// PURE module: no Vue or Nuxt, relative imports only.

import { normalizeAdPath } from './ads'
import { isBareRoute } from './bareRoutes'

export const FAMILY_NAME = 'Uruguay a la vista'
/** The page that presents the three. */
export const FAMILY_PAGE = '/proyectos'

export const FAMILY_SITES = [
  { id: 'cambio', name: 'Cambio Uruguay', href: 'https://cambio-uruguay.com/' },
  { id: 'conlatuya', name: 'Con la tuya', href: 'https://conlatuya.checkleaked.cc/' },
  // It moves to tramasalud.uy when that domain answers (Trama's pull request 2).
  { id: 'trama', name: 'Trama', href: 'https://trama.cambio-uruguay.com/' },
] as const

/** Domains of the family outside cambio-uruguay.com: going there is not leaving (externalNavigation.ts). */
export const FAMILY_HOSTS = ['conlatuya.checkleaked.cc', 'tramasalud.uy'] as const

/** Someone who may sleep outside tonight and needs a phone number: nothing goes in the way. */
const NO_STRIP = ['/ayuda-si-te-quedas-sin-techo-uruguay']

export const showsFamilyStrip = (path: string): boolean =>
  !isBareRoute(path) && !NO_STRIP.includes(normalizeAdPath(path))
