import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  createApp,
  createError,
  createRouter,
  defineEventHandler,
  getQuery,
  setResponseHeader,
  toWebHandler,
} from 'h3'
import { nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFacebookAvailability } from '../../composables/useFacebookAvailability'
import {
  FB_SEEN_STORAGE,
  FB_SEEN_MAX,
  compareSelection,
  parseSeen,
  rememberSeen,
  seenPair,
  unavailableLast,
  unseenPairs,
} from '../../utils/facebookAvailability'
import {
  FB_ESTADO_MAX,
  facebookItemIdOfMark,
  facebookItemIdsOfMarks,
} from '../../utils/facebookItem'

// Las listas de guardados saben qué se vendió en Facebook (docs/app/FB_FOTOS.md): el id de cada
// guardado, la consulta a /api/facebook/estado, el aviso de una sola vez y el orden de la lista.
// Los guardados viven sólo en el navegador; al servidor llegan ids, nunca una identidad.

const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

// La base: una colección que anota lo que se le pide y contesta lo que el test deja en `docs`.
const mongo = vi.hoisted(() => ({
  docs: [] as Record<string, unknown>[],
  calls: [] as { collection: string; filter: Record<string, unknown>; options: unknown }[],
  connected: true,
}))
vi.mock('mongoose', () => ({
  default: {
    connection: {
      get db() {
        return mongo.connected
          ? {
              collection: (collection: string) => ({
                find: (filter: Record<string, unknown>, options: unknown) => {
                  mongo.calls.push({ collection, filter, options })
                  return { toArray: async () => mongo.docs }
                },
              }),
            }
          : undefined
      },
    },
  },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: async () => undefined }))
// Los auto-imports de Nitro que usa el manejador.
vi.stubGlobal('defineEventHandler', defineEventHandler)
vi.stubGlobal('getQuery', getQuery)
vi.stubGlobal('setResponseHeader', setResponseHeader)
vi.stubGlobal('createError', createError)

// Los ids de estos tests son números de aviso inventados, de 6 a 20 dígitos.
const SOLD = '100000001'
const PAUSED = '100000002'
const LIVE = '100000003'

describe('facebookItemIdOfMark', () => {
  it('lee el id de la clave de cada directorio: fb-<id> y fb:<id>', () => {
    expect(facebookItemIdOfMark({ key: 'fb-123456' })).toBe('123456')
    expect(facebookItemIdOfMark({ key: 'fb:123456' })).toBe('123456')
  })

  it('en un catálogo sin ficha propia lo saca del enlace al aviso original', () => {
    expect(
      facebookItemIdOfMark({
        key: 'MLU123',
        href: 'https://www.facebook.com/marketplace/item/987654/',
      })
    ).toBe('987654')
  })

  it('un guardado de Mercado Libre o de una tienda no tiene id: nunca se pregunta ni se etiqueta', () => {
    expect(facebookItemIdOfMark({ key: 'MLU123' })).toBeNull()
    expect(
      facebookItemIdOfMark({ key: 'MLU123', href: 'https://articulo.mercadolibre.com.uy/MLU-9' })
    ).toBeNull()
    expect(facebookItemIdOfMark({ key: 'fb-12', href: null })).toBeNull()
    expect(facebookItemIdOfMark({ key: 'xfb-123456' })).toBeNull()
  })

  it('una lista da sus ids sin repetir y sólo los de Facebook, hasta el tope', () => {
    expect(
      facebookItemIdsOfMarks([
        { key: 'fb-123456' },
        { key: 'MLU1' },
        { key: 'fb:123456' },
        { key: 'x', href: 'https://www.facebook.com/marketplace/item/654321/' },
      ])
    ).toEqual(['123456', '654321'])
    const many = Array.from({ length: FB_ESTADO_MAX + 10 }, (_, index) => ({
      key: `fb-${100000 + index}`,
    }))
    expect(facebookItemIdsOfMarks(many)).toHaveLength(FB_ESTADO_MAX)
  })
})

describe('GET /api/facebook/estado', () => {
  let request: (request: Request) => Promise<Response>
  beforeEach(async () => {
    const handler = (await import('../../server/api/facebook/estado.get')).default
    request = toWebHandler(createApp().use(createRouter().get('/api/facebook/estado', handler)))
    mongo.docs = []
    mongo.calls = []
    mongo.connected = true
  })

  const ask = (ids: string) =>
    request(new Request(`http://localhost/api/facebook/estado?ids=${ids}`))

  it('devuelve sólo lo que ya no está a la venta, con su estado y desde cuándo', async () => {
    mongo.docs = [
      { id: SOLD, state: 'sold', stateSince: '2026-12-06T10:00:00.000Z' },
      // Un documento anterior a los estados sólo trae `gone`: se lee como pausado, sin fecha.
      { id: PAUSED, gone: true },
    ]
    const response = await ask(`${SOLD},${PAUSED},${LIVE}`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      items: {
        [SOLD]: { state: 'sold', since: '2026-12-06T10:00:00.000Z' },
        [PAUSED]: { state: 'paused', since: null },
      },
    })
    const [call] = mongo.calls
    expect(call?.collection).toBe('fbitemphotos')
    expect(call?.filter).toEqual({
      id: { $in: [SOLD, PAUSED, LIVE] },
      $or: [
        { state: { $in: ['sold', 'reserved', 'paused', 'removed'] } },
        { gone: true, state: null },
      ],
    })
  })

  it('no confía en la consulta: un documento vivo que se colara no sale', async () => {
    mongo.docs = [
      { id: LIVE, state: 'live' },
      { id: SOLD, state: 'sold' },
    ]
    const body = await (await ask(`${LIVE},${SOLD}`)).json()
    expect(Object.keys(body.items)).toEqual([SOLD])
  })

  it('proyecta lo mínimo y con tope de tiempo: nunca fotos ni texto del aviso', async () => {
    await ask(SOLD)
    const options = mongo.calls[0]?.options as {
      projection: Record<string, number>
      maxTimeMS: number
    }
    expect(Object.keys(options.projection).sort()).toEqual([
      '_id',
      'gone',
      'id',
      'state',
      'stateSince',
    ])
    expect(options.maxTimeMS).toBeGreaterThan(0)
  })

  it('descarta los ids mal formados y los repetidos antes de leer la base', async () => {
    await ask(`${SOLD},abc,12,../x,${'9'.repeat(21)},${SOLD},,%20`)
    expect(mongo.calls[0]?.filter.id).toEqual({ $in: [SOLD] })
  })

  it('sin ningún id válido contesta vacío y no toca la base', async () => {
    for (const ids of ['', 'abc,12', '%20']) {
      const response = await ask(ids)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ items: {} })
    }
    expect(mongo.calls).toEqual([])
  })

  it('sin conexión a la base contesta vacío: ninguna etiqueta antes que una equivocada', async () => {
    mongo.connected = false
    const response = await ask(SOLD)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ items: {} })
  })

  it('acepta hasta 60 ids y rechaza 61 con 400', async () => {
    const ids = (count: number) =>
      Array.from({ length: count }, (_, index) => String(200000 + index)).join(',')
    expect((await ask(ids(FB_ESTADO_MAX))).status).toBe(200)
    expect((await ask(ids(FB_ESTADO_MAX + 1))).status).toBe(400)
    // Una consulta absurda de larga se rechaza sin partirla.
    expect((await ask('1'.repeat(3_000))).status).toBe(400)
  })

  it('se guarda cinco minutos y no se indexa', async () => {
    const response = await ask(SOLD)
    expect(response.headers.get('cache-control')).toBe('public, max-age=300')
    expect(response.headers.get('x-robots-tag')).toBe('noindex')
  })
})

describe('el aviso de lo que se vendió, una sola vez', () => {
  const store = new Map<string, string>()
  const fetchMock = vi.fn()

  beforeEach(() => {
    store.clear()
    fetchMock.mockReset()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    })
    vi.stubGlobal('$fetch', fetchMock)
  })

  /** Deja correr la consulta y lo que viene detrás. */
  const settle = async () => {
    for (let turn = 0; turn < 5; turn++) await nextTick()
    await Promise.resolve()
  }

  const marks = (...keys: string[]) => keys.map(key => ({ key }))

  it('pregunta una vez por página, recién cuando la lista ya se leyó, y sólo por los de Facebook', async () => {
    fetchMock.mockResolvedValue({ items: {} })
    const list = ref<{ key: string; href?: string | null }[]>([])
    useFacebookAvailability(list)
    await settle()
    // La lista se lee de localStorage al montar: antes de eso no hay nada que preguntar.
    expect(fetchMock).not.toHaveBeenCalled()

    list.value = marks(`fb-${SOLD}`, 'MLU123', `fb:${LIVE}`)
    await settle()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/facebook/estado', {
      query: { ids: `${SOLD},${LIVE}` },
    })

    // Guardar otro aviso en la misma página no vuelve a preguntar.
    list.value = marks(`fb-${SOLD}`, `fb-${PAUSED}`)
    await settle()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('una lista sin avisos de Facebook no hace ninguna consulta', async () => {
    useFacebookAvailability(ref(marks('MLU1', 'MLU2')))
    await settle()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('cuenta lo no visto por id y estado, y markSeen lo da por visto', async () => {
    fetchMock.mockResolvedValue({
      items: {
        [SOLD]: { state: 'sold', since: '2026-12-06T10:00:00.000Z' },
        [PAUSED]: { state: 'paused', since: null },
      },
    })
    const availability = useFacebookAvailability(
      ref(marks(`fb-${SOLD}`, `fb-${PAUSED}`, `fb-${LIVE}`))
    )
    await settle()
    expect(availability.states.value[SOLD]?.state).toBe('sold')
    expect(availability.unseen.value).toBe(2)

    availability.markSeen()
    expect(availability.unseen.value).toBe(0)
    expect(parseSeen(store.get(FB_SEEN_STORAGE))).toEqual([
      seenPair(SOLD, 'sold'),
      seenPair(PAUSED, 'paused'),
    ])
  })

  it('al volver a la página lo ya visto no avisa; si cambia de estado, sí', async () => {
    store.set(
      FB_SEEN_STORAGE,
      JSON.stringify([seenPair(SOLD, 'reserved'), seenPair(PAUSED, 'paused')])
    )
    fetchMock.mockResolvedValue({
      items: {
        // Estaba reservado cuando lo vio y ahora se vendió: es otra noticia.
        [SOLD]: { state: 'sold', since: null },
        [PAUSED]: { state: 'paused', since: null },
      },
    })
    const availability = useFacebookAvailability(ref(marks(`fb-${SOLD}`, `fb-${PAUSED}`)))
    await settle()
    expect(availability.unseen.value).toBe(1)
  })

  it('con la lista de guardados a la vista, lo no disponible ya está visto', async () => {
    fetchMock.mockResolvedValue({ items: { [SOLD]: { state: 'sold', since: null } } })
    const viewing = ref(false)
    const availability = useFacebookAvailability(ref(marks(`fb-${SOLD}`)), { viewing })
    await settle()
    expect(availability.unseen.value).toBe(1)

    viewing.value = true
    await settle()
    expect(availability.unseen.value).toBe(0)
    expect(parseSeen(store.get(FB_SEEN_STORAGE))).toEqual([seenPair(SOLD, 'sold')])
  })

  it('si la respuesta llega con la lista ya abierta, tampoco molesta', async () => {
    fetchMock.mockResolvedValue({ items: { [SOLD]: { state: 'sold', since: null } } })
    const availability = useFacebookAvailability(ref(marks(`fb-${SOLD}`)), { viewing: true })
    await settle()
    expect(availability.states.value[SOLD]?.state).toBe('sold')
    expect(availability.unseen.value).toBe(0)
  })

  it('un guardado que se quitó de la lista deja de contar', async () => {
    fetchMock.mockResolvedValue({ items: { [SOLD]: { state: 'sold', since: null } } })
    const list = ref(marks(`fb-${SOLD}`))
    const availability = useFacebookAvailability(list)
    await settle()
    expect(availability.unseen.value).toBe(1)
    list.value = []
    await settle()
    expect(availability.unseen.value).toBe(0)
  })

  it('si la consulta falla la lista queda como estaba: sin etiquetas y sin aviso', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    const availability = useFacebookAvailability(ref(marks(`fb-${SOLD}`)))
    await settle()
    expect(availability.states.value).toEqual({})
    expect(availability.unseen.value).toBe(0)
  })

  it('sin almacenamiento se recuerda hasta cerrar la pestaña, sin romper', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    fetchMock.mockResolvedValue({ items: { [SOLD]: { state: 'sold', since: null } } })
    const availability = useFacebookAvailability(ref(marks(`fb-${SOLD}`)))
    await settle()
    expect(availability.unseen.value).toBe(1)
    availability.markSeen()
    expect(availability.unseen.value).toBe(0)
  })
})

describe('lo visto y el orden de la lista', () => {
  it('lo visto guarda los 200 más nuevos y no repite', () => {
    const old = Array.from({ length: FB_SEEN_MAX }, (_, index) => `${300000 + index}~sold`)
    const next = rememberSeen(old, [`${SOLD}~sold`, old[5]!])
    expect(next).toHaveLength(FB_SEEN_MAX)
    expect(next.at(-1)).toBe(old[5])
    expect(next.at(-2)).toBe(`${SOLD}~sold`)
    expect(next).not.toContain(old[0])
    expect(new Set(next).size).toBe(next.length)
  })

  it('un valor guardado roto es una lista vacía, nunca un error', () => {
    for (const raw of [null, '', 'no es json', '{"a":1}', '[1,2]'])
      expect(parseSeen(raw)).toEqual([])
    expect(parseSeen('["a~sold", 7, "b~paused"]')).toEqual(['a~sold', 'b~paused'])
  })

  it('unseenPairs sólo cuenta los no disponibles que la persona todavía no vio', () => {
    const states = { [SOLD]: { state: 'sold', since: null } } as const
    expect(unseenPairs([SOLD, LIVE], states, [])).toEqual([seenPair(SOLD, 'sold')])
    expect(unseenPairs([SOLD, LIVE], states, [seenPair(SOLD, 'sold')])).toEqual([])
    expect(unseenPairs([LIVE], states, [])).toEqual([])
  })

  it('lo no disponible va al final y nada se quita: cada grupo conserva su orden', () => {
    const list = [
      { key: `fb-${SOLD}` },
      { key: 'MLU1' },
      { key: `fb-${PAUSED}` },
      { key: `fb-${LIVE}` },
    ]
    const states = {
      [SOLD]: { state: 'sold', since: null },
      [PAUSED]: { state: 'paused', since: null },
    } as const
    expect(unavailableLast(list, states).map(mark => mark.key)).toEqual([
      'MLU1',
      `fb-${LIVE}`,
      `fb-${SOLD}`,
      `fb-${PAUSED}`,
    ])
    expect(unavailableLast(list, {}).map(mark => mark.key)).toEqual(list.map(mark => mark.key))
  })

  describe('qué se compara', () => {
    const list = [{ key: 'MLU1' }, { key: `fb-${SOLD}` }, { key: `fb-${LIVE}` }, { key: 'MLU2' }]
    const states = { [SOLD]: { state: 'sold', since: null } } as const
    const none = new Set<string>()

    it('de entrada propone sólo lo que sigue a la venta, aunque no llene el cupo', () => {
      const open = { open: true, limit: 3, handPicked: none }
      expect(compareSelection(list, states, [], open)).toEqual(['MLU1', `fb-${LIVE}`, 'MLU2'])
      expect(compareSelection(list, states, [], { ...open, limit: 4 })).toEqual([
        'MLU1',
        `fb-${LIVE}`,
        'MLU2',
      ])
      expect(compareSelection([{ key: `fb-${SOLD}` }], states, [], open)).toEqual([])
    })

    it('si el estado llega con el panel abierto, saca el vendido que había propuesto', () => {
      const proposed = compareSelection(list, {}, [], { open: true, limit: 2, handPicked: none })
      expect(proposed).toEqual(['MLU1', `fb-${SOLD}`])
      expect(
        compareSelection(list, states, proposed, { open: true, limit: 2, handPicked: none })
      ).toEqual(['MLU1'])
    })

    it('lo que la persona eligió a mano se queda, aunque no esté disponible', () => {
      const picked = new Set([`fb-${SOLD}`])
      expect(
        compareSelection(list, states, ['MLU1', `fb-${SOLD}`], {
          open: true,
          limit: 3,
          handPicked: picked,
        })
      ).toEqual(['MLU1', `fb-${SOLD}`])
    })

    it('conserva la selección y saca lo que ya no está en la lista', () => {
      expect(
        compareSelection(list, states, ['MLU2', 'MLU9'], { open: true, limit: 3, handPicked: none })
      ).toEqual(['MLU2'])
    })
  })
})

describe('cableado', () => {
  const directories = [
    'components/equipar/Directorio.vue',
    'components/cars/Directory.vue',
    'components/computadoras/Results.vue',
    'components/cortacesped/Directory.vue',
    'components/contenedores/Directory.vue',
    'components/tecnologia/Directory.vue',
    'components/motos/Directory.vue',
    'pages/oportunidades-computadoras-usadas-uruguay.vue',
  ]

  it.each(directories)('%s pone el aviso con el repaso de su catálogo', file => {
    expect(read(file)).toContain('<DirectoryUnavailableNotice :review="review" />')
  })

  it('ventas, con favoritos propios, no lo pone: no vende por Facebook', () => {
    expect(read('components/property-sales/Directory.vue')).not.toContain('UnavailableNotice')
  })

  it('el panel de guardados recibe los estados en todas las páginas que lo usan', () => {
    expect(read('components/directory/ReviewDialogs.vue')).toContain(
      ':states="review.availability?.states.value"'
    )
    expect(read('components/cars/Directory.vue')).toContain(
      ':states="review.availability?.states.value"'
    )
  })

  it('«Mi lista» de equipar etiqueta lo mismo con la misma consulta', () => {
    const page = read('pages/equipar-casa-uruguay/mi-lista.vue')
    expect(page).toContain('useFacebookAvailability(')
    expect(page).toContain('<DirectoryFacebookStateChip')
  })

  it('el aviso es informativo y la etiqueta neutra: nunca roja', () => {
    const notice = read('components/directory/UnavailableNotice.vue')
    const chip = read('components/directory/FacebookStateChip.vue')
    expect(notice).toContain('type="info"')
    for (const source of [notice, chip]) expect(source).not.toMatch(/color="(?:error|danger)/)
  })
})
