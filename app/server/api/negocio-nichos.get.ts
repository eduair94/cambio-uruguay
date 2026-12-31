// Dónde falta cada rubro, para /donde-abrir-un-negocio-uruguay: `?rubro=`, `?zona=` o los dos.
import { emptyNiches, nichesQuery, nichesView, type NichesView } from '../../utils/negocioNichos'
import { readNiches } from '../utils/negocioNichos'
import { negociosCacheControl } from '../utils/negocios'

export default defineEventHandler(async (event): Promise<NichesView> => {
  let view: NichesView
  try {
    const read = await readNiches()
    view = read
      ? nichesView(read.snapshot, nichesQuery(getQuery(event)), read.money)
      : emptyNiches('preparing')
  } catch (error) {
    console.warn('[nichos] no se pudo leer', error)
    view = emptyNiches('unavailable')
  }
  setResponseHeader(event, 'cache-control', negociosCacheControl(view.status === 'ready'))
  return view
})
