import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive, ref, watch } from 'vue'
import { useRentalAlerts, rentalAlertErrorCode } from '../../composables/useRentalAlerts'
import type { RentalAlertSubscription } from '../../utils/rentalAlerts'

const item = {
  id: '507f1f77bcf86cd799439011',
  kind: 'rental-search',
  name: 'My search',
  filters: { department: 'Montevideo' },
  channels: { email: true, push: false },
  frequency: 'hourly',
  priceDrops: false,
  filtersOutdated: false,
  active: true,
  locale: 'es',
  searchUrl: '/alquileres-uruguay',
  createdAt: '2026-09-06T12:00:00Z',
  updatedAt: '2026-09-06T12:00:00Z',
  lastNotifiedAt: null,
} satisfies RentalAlertSubscription
let auth: { user: { uid: string } | null; ready: boolean; getToken: ReturnType<typeof vi.fn> }
let states: Map<string, ReturnType<typeof ref>>
const request = vi.fn()
beforeEach(() => {
  vi.resetAllMocks()
  states = new Map()
  auth = reactive({
    user: { uid: 'account-a' },
    ready: true,
    getToken: vi.fn().mockResolvedValue('token-a'),
  })
  vi.stubGlobal('useAuthStore', () => auth)
  vi.stubGlobal('useAuthFetch', () => ({ authFetch: request }))
  vi.stubGlobal('$fetch', request)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useState', (key: string, initial: () => unknown) => {
    if (!states.has(key)) states.set(key, ref(initial()))
    return states.get(key)
  })
  vi.stubGlobal('useI18n', () => ({ locale: ref('es') }))
  vi.stubGlobal('useRoute', () => ({ fullPath: '/alquileres-uruguay?department=Montevideo' }))
  vi.stubGlobal('document', { activeElement: { id: 'alert-trigger' } })
  const storage = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
  })
})

describe('saved-search drafts for every directory', () => {
  it('offers price drops by default except for opportunities', async () => {
    const alerts = useRentalAlerts()
    await alerts.begin('car-search', { brand: 'citroen', sort: 'price_asc' })
    expect(alerts.draft.value).toMatchObject({
      kind: 'car-search',
      filters: { brand: 'citroen' },
      priceDrops: true,
    })
    await alerts.begin('rental-opportunity', {})
    expect(alerts.draft.value?.priceDrops).toBe(false)
  })
  it('recovers a used-car draft after login with its price-drop choice', async () => {
    sessionStorage.setItem(
      'cu_rental_alert_draft_v1',
      JSON.stringify({
        version: 1,
        draft: {
          kind: 'car-search',
          filters: { brand: 'citroen' },
          channels: { push: false, email: true },
          frequency: 'daily',
          priceDrops: false,
          name: '',
          locale: 'es',
          origin: '/autos-usados-uruguay?brand=citroen',
          savedAt: Date.now(),
        },
      })
    )
    const alerts = useRentalAlerts()
    await alerts.recover()
    expect(alerts.draft.value).toMatchObject({ kind: 'car-search', priceDrops: false })
  })
  it('sends the price-drop choice when creating', async () => {
    const alerts = useRentalAlerts()
    await alerts.begin('sale-search', { department: 'Montevideo' })
    alerts.draft.value!.channels.email = true
    request.mockResolvedValue({ item: { ...item, kind: 'sale-search' }, alreadyExists: false })
    await alerts.save()
    expect(request.mock.calls[0]![1].body).toMatchObject({ kind: 'sale-search', priceDrops: true })
  })
})

describe('«Avisarme si se vende» through the same dialog flow', () => {
  const watch = {
    item: '123456789012345',
    feed: 'autos',
    title: 'Toyota Corolla 2015',
    amount: '9500',
    currency: 'USD',
    picture: '',
  }
  it('begins hourly and without price drops, with the id as a string', async () => {
    const alerts = useRentalAlerts()
    await alerts.begin('listing-watch', watch)
    expect(alerts.draft.value).toMatchObject({
      kind: 'listing-watch',
      filters: watch,
      frequency: 'hourly',
      priceDrops: false,
    })
    expect(typeof alerts.draft.value!.filters.item).toBe('string')
    expect(alerts.open.value).toBe(true)
  })
  it('refuses a filter it cannot store instead of opening an unsavable dialog', async () => {
    const alerts = useRentalAlerts()
    await expect(
      alerts.begin('listing-watch', { ...watch, item: 123456789012345 })
    ).rejects.toThrow()
    expect(alerts.draft.value).toBeNull()
  })
  it('is recovered after the login round trip and created as a watch', async () => {
    const first = useRentalAlerts()
    await first.begin('listing-watch', watch)
    first.draft.value = null
    const alerts = useRentalAlerts()
    await alerts.recover()
    expect(alerts.draft.value).toMatchObject({ kind: 'listing-watch', filters: watch })
    alerts.draft.value!.channels.email = true
    request.mockResolvedValue({ item: { ...item, kind: 'listing-watch' }, alreadyExists: false })
    await alerts.save()
    expect(request.mock.calls[0]![1].body).toMatchObject({
      kind: 'listing-watch',
      filters: watch,
      frequency: 'hourly',
      priceDrops: false,
    })
  })
})

describe('rental alert client account isolation', () => {
  for (const mutation of ['save', 'pause', 'delete'] as const)
    it(`does not publish an old account's ${mutation} response into the new account`, async () => {
      const alerts = useRentalAlerts()
      await alerts.begin('rental-search', { department: 'Montevideo' })
      alerts.items.value = [item]
      request.mockImplementation(async () => {
        auth.user = { uid: 'account-b' }
        await nextTick()
        return { item: { ...item, active: false } }
      })
      const action =
        mutation === 'save'
          ? alerts.save()
          : mutation === 'pause'
            ? alerts.setActive(item, false)
            : alerts.remove(item)
      await expect(action).rejects.toMatchObject({ data: { code: 'auth_required' } })
      expect(alerts.items.value).toEqual([])
      expect(alerts.draft.value?.filters).toEqual({ department: 'Montevideo' })
    })

  it('does not send a request with the next account token', async () => {
    const alerts = useRentalAlerts()
    await alerts.begin('rental-search', {})
    auth.getToken.mockImplementation(async () => {
      auth.user = { uid: 'account-b' }
      return 'token-b'
    })
    await expect(alerts.save()).rejects.toMatchObject({ data: { code: 'auth_required' } })
    expect(request).not.toHaveBeenCalled()
  })

  it('clears account-owned edit drafts on account change', async () => {
    const alerts = useRentalAlerts()
    await alerts.edit(item)
    expect(alerts.draft.value?.ownerUid).toBe('account-a')
    auth.user = { uid: 'account-b' }
    await nextTick()
    expect(alerts.draft.value).toBeNull()
    expect(alerts.open.value).toBe(false)
    expect(sessionStorage.getItem('cu_rental_alert_draft_v1')).toBeNull()
  })

  it('keeps a newer public draft if an earlier create response arrives', async () => {
    const alerts = useRentalAlerts()
    await alerts.begin('rental-search', { department: 'Montevideo' })
    request.mockImplementation(async () => {
      await alerts.begin('rental-search', { department: 'Canelones' })
      return { item, alreadyExists: false }
    })
    await alerts.save()
    expect(alerts.draft.value?.filters.department).toBe('Canelones')
  })

  it('reactivates a channel-less subscription only with explicitly chosen channels', async () => {
    const alerts = useRentalAlerts()
    await alerts.edit({ ...item, active: false, channels: { email: false, push: false } }, true)
    alerts.draft.value!.channels.email = true
    request.mockResolvedValue({ item })
    await alerts.save()
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining(item.id),
      expect.objectContaining({
        method: 'PATCH',
        body: expect.objectContaining({ active: true, channels: { email: true, push: false } }),
      })
    )
  })

  it('recognizes nested H3 rate-limit errors without replacing the draft', () => {
    expect(rentalAlertErrorCode({ data: { data: { code: 'too_many_requests' } } })).toBe(
      'too_many_requests'
    )
  })
})
