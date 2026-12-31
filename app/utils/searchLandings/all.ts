// Every search page, for what needs all of them: the sitemap and the tests. A page imports only its
// own family (`./sales`, `./rentals`…).
import { CAR_LANDINGS } from './cars'
import { COMPUTER_LANDINGS, LAPTOPS_LANDING, LAPTOP_LANDINGS } from './computers'
import type { SearchLanding } from './core'
import { LAND_LANDINGS } from './land'
import { MOTO_LANDINGS } from './motos'
import { MOWER_LANDINGS } from './mowers'
import { PHONE_LANDINGS } from './phones'
import { RENTAL_LANDINGS } from './rentals'
import { APARTMENT_LANDINGS, HOUSE_LANDINGS, PRESALE_LANDING, RENT_DEALS_LANDING } from './sales'
import { ALL_TECNOLOGIA_LANDINGS } from './tecnologia'

export const SEARCH_LANDINGS: readonly SearchLanding[] = Object.freeze([
  LAPTOPS_LANDING,
  ...LAPTOP_LANDINGS,
  ...COMPUTER_LANDINGS,
  ...HOUSE_LANDINGS,
  ...APARTMENT_LANDINGS,
  RENT_DEALS_LANDING,
  PRESALE_LANDING,
  ...RENTAL_LANDINGS,
  ...CAR_LANDINGS,
  ...MOTO_LANDINGS,
  ...MOWER_LANDINGS,
  ...PHONE_LANDINGS,
  ...LAND_LANDINGS,
  ...ALL_TECNOLOGIA_LANDINGS,
])
