import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installNitroGlobals } from './helpers/nitro'
import { createTrayectoService, TrayectoError, trayectoService } from '../../server/utils/trayecto'

const { getQuery } = installNitroGlobals()
// Whose request it is: tests/unit/visitorIp.test.ts.
vi.mock('../../server/utils/ipRateLimit', async importOriginal => ({
  ...(await importOriginal<typeof import('../../server/utils/ipRateLimit')>()),
  visitorIp: () => getRequestIP(),
}))
const getRequestIP = vi.fn(() => 'fixture-client')
const setResponseHeader = vi.fn()
vi.stubGlobal('setResponseHeader', setResponseHeader)
const rutaHandler = (await import('../../server/api/movilidad/trayecto.get')).default as any
const lugaresHandler = (await import('../../server/api/movilidad/lugares.get')).default as any

const A = { lat: -34.912, lng: -56.1505 }
const B = { lat: -34.9065, lng: -56.2045 }
const brouter = (over: Record<string, unknown> = {}, ends = [A, B]) => ({
  features: [
    {
      properties: { 'track-length': '6300', 'filtered ascend': '28', 'plain-ascend': '5', ...over },
      geometry: { coordinates: ends.map((p, i) => [p.lng, p.lat, 14 + i * 5]) },
    },
  ],
})
const leg = {
  meters: 6477,
  seconds: 1600,
  coordinates: [A, B].map(p => [p.lng, p.lat] as [number, number]),
}

describe('servicio del trayecto', () => {
  it('BRouter da los kilómetros, las subidas y la línea en latitud, longitud', async () => {
    const get = vi.fn().mockResolvedValue(brouter())
    const osrm = vi.fn()
    const service = createTrayectoService(get, osrm)
    const found = await service.ruta(A, B)
    expect(found).toMatchObject({ ok: true, km: 6.3, subidas: { idaM: 28, vueltaM: 23 } })
    expect(found.linea[0]).toEqual([A.lat, A.lng])
    expect(found.attribution[0]!.label).toContain('OpenStreetMap')
    expect(osrm).not.toHaveBeenCalled()
    await service.ruta(A, B)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('si BRouter falla usa OSRM, sin inventar las subidas y sin guardarlo', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const get = vi.fn().mockRejectedValue(new Error('down'))
    const osrm = vi.fn().mockResolvedValue(leg)
    const service = createTrayectoService(get, osrm)
    expect(await service.ruta(A, B)).toMatchObject({ ok: true, km: 6.5, subidas: null })
    expect(osrm.mock.calls[0]![0]).toBe('routed-bike')
    expect(warn).toHaveBeenCalledOnce()
    expect(String(warn.mock.calls[0])).not.toMatch(/-34|-56/)
    await service.ruta(A, B)
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('un corte de conexión se reintenta una vez, y el registro dice el motivo sin la URL', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const corte = new TypeError('fetch failed https://brouter.de/?lonlats=-56.1', {
      cause: { code: 'ECONNRESET' },
    })
    const osrm = vi.fn().mockResolvedValue(leg)
    const vuelve = vi.fn().mockRejectedValueOnce(corte).mockResolvedValue(brouter())
    expect(await createTrayectoService(vuelve, osrm).ruta(A, B)).toMatchObject({ km: 6.3 })
    expect(osrm).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()

    const cortado = vi.fn().mockRejectedValue(corte)
    expect(await createTrayectoService(cortado, osrm).ruta(A, B)).toMatchObject({ subidas: null })
    expect(cortado).toHaveBeenCalledTimes(2)
    expect(String(warn.mock.calls[0])).toContain('ECONNRESET')
    expect(String(warn.mock.calls[0])).not.toContain('lonlats')

    const malo = vi.fn().mockRejectedValue(new TrayectoError(503, 502))
    await createTrayectoService(malo, osrm).ruta(A, B)
    expect(malo).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[1])).toContain('http 502')
  })

  it('sin ninguno de los dos lo dice, y no lo guarda', async () => {
    const get = vi.fn().mockResolvedValue({ features: [] })
    const service = createTrayectoService(get, vi.fn().mockResolvedValue(null))
    expect(await service.ruta(A, B)).toMatchObject({ ok: false, km: null })
    await service.ruta(A, B)
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('no llama a nadie por dos puntos iguales o demasiado lejos', async () => {
    const get = vi.fn()
    const service = createTrayectoService(get, vi.fn())
    expect((await service.ruta(A, A)).reason).toContain('mismo punto')
    expect((await service.ruta(A, { lat: -31.4, lng: -57.9 })).reason).toContain('60 km')
    expect(get).not.toHaveBeenCalled()
  })

  it('un punto en el agua no se cuenta como si saliera de la calle más cercana', async () => {
    const lejos = { lat: A.lat - 0.02, lng: A.lng }
    const service = createTrayectoService(vi.fn().mockResolvedValue(brouter()), vi.fn())
    expect(await service.ruta(lejos, B)).toMatchObject({ ok: false, km: null, linea: [] })
  })

  it('corta por minuto antes de cargar al servicio donado', async () => {
    let time = 0
    const get = vi.fn().mockResolvedValue(brouter())
    const service = createTrayectoService(get, vi.fn(), () => time)
    const at = (i: number) => ({ lat: A.lat + i * 1e-5, lng: A.lng })
    for (let i = 0; i < 30; i++) await service.ruta(at(i), B)
    await expect(service.ruta(at(30), B)).rejects.toMatchObject({ statusCode: 429 })
    time = 60_001
    await expect(service.ruta(at(30), B)).resolves.toMatchObject({ ok: true })
  })

  it('el buscador pide sólo Uruguay, y una caída no es «no lo encontramos»', async () => {
    const get = vi.fn().mockResolvedValue({ features: [] })
    const nada = vi.fn().mockResolvedValue([])
    const service = createTrayectoService(get, vi.fn(), Date.now, nada)
    expect(await service.buscar('Ejido 1234', 'ip')).toEqual([])
    expect(get.mock.calls[0]![0]).toContain('countrycode=UY')
    const falla = vi.fn().mockRejectedValue(new Error('x'))
    const down = createTrayectoService(falla, vi.fn(), Date.now, falla)
    await expect(down.buscar('Ejido 1234', 'ip')).rejects.toBeInstanceOf(TrayectoError)
  })

  const ESQUINA = { id: 'g1', label: 'Rivera & Soca, Montevideo', lat: -34.90313, lng: -56.15602 }
  const EJIDO = {
    features: [
      {
        properties: { countrycode: 'UY', osm_type: 'N', osm_id: 1, name: 'Ejido 1234' },
        geometry: { coordinates: [-56.18652, -34.90789] },
      },
    ],
  }

  it('una esquina va a Google; una dirección se queda en Photon', async () => {
    const get = vi.fn().mockResolvedValue(EJIDO)
    const google = vi.fn().mockResolvedValue([ESQUINA])
    const service = createTrayectoService(get, vi.fn(), Date.now, google)
    expect(await service.buscar('rivera y soca', 'ip')).toEqual([ESQUINA])
    // El límite de Google es de cada visitante: tiene que saber quién pregunta.
    expect(google).toHaveBeenCalledWith('rivera y soca', 'ip')
    expect(get).not.toHaveBeenCalled()
    expect(await service.buscar('ejido 1234', 'ip')).toMatchObject([{ label: 'Ejido 1234' }])
    expect(google).toHaveBeenCalledTimes(1)
  })

  it('cada buscador cubre al otro cuando no encuentra o no contesta', async () => {
    const google = vi.fn().mockResolvedValue([ESQUINA])
    const caido = vi.fn().mockRejectedValue(new Error('x'))
    const vacio = vi.fn().mockResolvedValue({ features: [] })
    for (const get of [caido, vacio])
      expect(
        await createTrayectoService(get, vi.fn(), Date.now, google).buscar('Ejido 1234', 'ip')
      ).toEqual([ESQUINA])
    const sinGoogle = createTrayectoService(
      vi.fn().mockResolvedValue(EJIDO),
      vi.fn(),
      Date.now,
      caido
    )
    expect(await sinGoogle.buscar('rivera y soca', 'ip')).toMatchObject([{ label: 'Ejido 1234' }])
  })

  it('si uno dice que no hay nada y el otro se cae, es «no lo encontramos» y queda en el log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const service = createTrayectoService(
      vi.fn().mockResolvedValue({ features: [] }),
      vi.fn(),
      Date.now,
      vi.fn().mockRejectedValue(new Error('PRIVATE Ejido 1234'))
    )
    expect(await service.buscar('Ejido 1234', 'ip')).toEqual([])
    expect(warn).toHaveBeenCalledOnce()
    expect(JSON.stringify(warn.mock.calls[0])).not.toContain('Ejido')
  })
})

describe('rutas del API', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    setResponseHeader.mockClear()
    getRequestIP.mockReturnValue('fixture-client')
  })

  it('el trayecto exige dos puntos de Uruguay y nunca se comparte en caché', async () => {
    getQuery.mockReturnValue({ desde: '-34.9,-56.1' })
    await expect(rutaHandler({})).rejects.toMatchObject({ statusCode: 400 })
    expect(setResponseHeader).toHaveBeenCalledWith({}, 'cache-control', 'no-store')
  })

  it('pasa los puntos y deja ver un 429 como tal', async () => {
    const spy = vi.spyOn(trayectoService, 'ruta').mockResolvedValue({ ok: true } as any)
    getQuery.mockReturnValue({ desde: '-34.912,-56.1505', hasta: '-34.9065,-56.2045' })
    await expect(rutaHandler({})).resolves.toEqual({ ok: true })
    expect(spy).toHaveBeenCalledWith(A, B)
    spy.mockRejectedValue(new TrayectoError(429))
    await expect(rutaHandler({})).rejects.toMatchObject({ statusCode: 429 })
    expect(setResponseHeader).toHaveBeenCalledWith({}, 'retry-after', '60')
  })

  it('los lugares: busca un texto o nombra un punto, y no filtra el error de origen', async () => {
    const buscar = vi.spyOn(trayectoService, 'buscar').mockResolvedValue([])
    const nombrar = vi.spyOn(trayectoService, 'nombrar').mockResolvedValue([])
    getQuery.mockReturnValue({ q: '  Ejido   1234 ' })
    await expect(lugaresHandler({})).resolves.toEqual({ items: [] })
    expect(buscar).toHaveBeenCalledWith('Ejido 1234', 'fixture-client')
    getQuery.mockReturnValue({ punto: '-34.912,-56.1505' })
    await lugaresHandler({})
    expect(nombrar).toHaveBeenCalledWith(A)
    getQuery.mockReturnValue({ q: 'ej' })
    await expect(lugaresHandler({})).rejects.toMatchObject({ statusCode: 400 })
    getQuery.mockReturnValue({ q: 'Ejido 1234' })
    buscar.mockRejectedValue(new Error('PRIVATE https://photon/?q=Ejido'))
    await expect(lugaresHandler({})).rejects.toMatchObject({
      statusCode: 503,
      statusMessage: 'Place search temporarily unavailable',
    })
  })
})
