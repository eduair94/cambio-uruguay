// When the band that offers a website for a holiday home shows (components/holidayHomeSite/
// HolidayHomeSiteOffer.vue). PURE: the component reads the browser and asks here.
//
// It is for whoever rents out a home of their own, never for who looks for one. A page only an owner
// reads is enough to know; on a page guests read too, it shows only where the reader did something an
// owner does (composables/useHomeOwner.ts). That mark stays in the browser.

/** Written once by a page for owners or a question only an owner answers. */
export const HOME_OWNER_KEY = 'cu_home_owner_v1'
/** «No me interesa»: for good, in this browser. */
export const HOLIDAY_OFFER_DISMISSED_KEY = 'cu_holiday_site_offer_off_v1'
/** sessionStorage: the page that showed it in this visit. One per visit. */
export const HOLIDAY_OFFER_SHOWN_KEY = 'cu_holiday_site_offer_page_v1'

export type HolidayOfferAudience = 'owners' | 'mixed'

export interface HolidayOfferContext {
  audience: HolidayOfferAudience
  path: string
  ownerSeen: boolean
  dismissed: boolean
  /** Page that already showed it in this visit. */
  shownOn: string | null
}

export const showsHolidayOffer = ({
  audience,
  path,
  ownerSeen,
  dismissed,
  shownOn,
}: HolidayOfferContext): boolean =>
  !dismissed && (audience === 'owners' || ownerSeen) && (shownOn === null || shownOn === path)

/** Guides that end with the band. */
export const HOLIDAY_OFFER_GUIDES: Readonly<Record<string, HolidayOfferAudience>> = {
  'irpf-de-alquileres-uruguay': 'owners',
  'alquiler-temporario-uruguay': 'mixed',
}
