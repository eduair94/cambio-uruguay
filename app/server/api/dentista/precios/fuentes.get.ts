// Los precios de clínicas cargados a mano y las listas oficiales que usa /precios-dentista-uruguay, en JSON.
//
// No es información nueva: está impresa en la página. La lee `currency-negocios`, que cada semana mira si
// el monto sigue escrito donde dice y si hay una lista más nueva: el backend no importa nada del app.
import { DENTAL_LISTS, DENTAL_TREATMENTS, dentalPriceId } from '../../../../utils/dentalPrices'

export default defineEventHandler(event => {
  setResponseHeader(event, 'cache-control', 'public, max-age=3600, s-maxage=3600')
  return {
    prices: DENTAL_TREATMENTS.flatMap(({ key, currency, clinics }) =>
      clinics.map(price => ({
        id: dentalPriceId(key, price),
        url: price.url,
        amount: price.amount,
        currency,
      }))
    ),
    lists: DENTAL_LISTS,
  }
})
