import { closedDirectory } from '../../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../../utils/closedMatch'
import { closedRentalsResponse } from '../../../utils/closedRentals'
import { withoutRentalAdvert } from '../../../../utils/rentalClosed'
import { RENTAL_COLLATION } from '../../../../utils/rentals'

/** `/alquileres-uruguay/alquilados`: el mismo buscador sobre lo que dejó de ofrecerse. */
export default defineEventHandler(event =>
  closedDirectory(event, 'alquileres', {
    match: CLOSED_MATCH.alquileres,
    collation: RENTAL_COLLATION,
    respond: closedRentalsResponse,
    removed: withoutRentalAdvert,
  })
)
