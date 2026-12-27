import { beforeEach, describe, expect, it, vi } from 'vitest'

const toArray = vi.fn()
const find = vi.fn(() => ({ toArray }))
vi.mock('mongoose', () => ({ default: { connection: { db: { collection: () => ({ find }) } } } }))

const { withFacebookCovers } = await import('../../server/utils/facebookCovers')

const fields = { link: 'url', photo: 'image' } as const
const facebook = (id: string) => ({
  url: `https://www.facebook.com/marketplace/item/${id}/`,
  image: 'https://scontent.xx.fbcdn.net/crop-261.jpg',
})
const store = { url: 'https://tienda.uy/heladera', image: 'https://tienda.uy/heladera.jpg' }
const name = (id: string) => `fb/${id}/0123456789abcdef.jpg`

describe('withFacebookCovers', () => {
  beforeEach(() => {
    toArray.mockReset()
    find.mockClear()
  })

  it('swaps the small crop for our copy and leaves every other row alone', async () => {
    toArray.mockResolvedValue([{ id: '1111111', photos: [{ name: name('1111111') }] }])
    const rows = [facebook('1111111'), facebook('2222222'), store]
    const out = await withFacebookCovers(rows, fields)
    expect(out.map(row => row.image)).toEqual([
      `https://fotos.cambio-uruguay.com/${name('1111111')}`,
      rows[1]!.image,
      store.image,
    ])
    // Only this page's Facebook ids are asked, in one read.
    expect(find).toHaveBeenCalledTimes(1)
    expect((find.mock.calls as unknown[][])[0]![0]).toEqual({
      id: { $in: ['1111111', '2222222'] },
      // A removed advert shows no photo anywhere on the site.
      state: { $ne: 'removed' },
    })
  })

  it('takes the id from the advert key when the row carries no link', async () => {
    toArray.mockResolvedValue([{ id: '1111111', photos: [{ name: name('1111111') }] }])
    const rows = [
      { key: 'fb-1111111', picture: 'https://scontent.xx.fbcdn.net/crop-261.jpg' },
      { key: 'ml-MLU700000001', picture: 'https://http2.mlstatic.com/a.jpg' },
    ]
    const out = await withFacebookCovers(rows, { link: 'key', photo: 'picture' })
    expect(out.map(row => row.picture)).toEqual([
      `https://fotos.cambio-uruguay.com/${name('1111111')}`,
      rows[1]!.picture,
    ])
    expect((find.mock.calls as unknown[][])[0]![0]).toMatchObject({
      id: { $in: ['1111111'] },
    })
  })

  it('keeps the original photo when the read fails or the stored name is not one of ours', async () => {
    toArray.mockRejectedValueOnce(new Error('timeout'))
    expect(await withFacebookCovers([facebook('1111111')], fields)).toEqual([facebook('1111111')])
    toArray.mockResolvedValueOnce([{ id: '1111111', photos: [{ name: '../x.jpg' }] }])
    expect(await withFacebookCovers([facebook('1111111')], fields)).toEqual([facebook('1111111')])
  })

  it('answers with the original photos when the database does not', async () => {
    vi.useFakeTimers()
    toArray.mockReturnValueOnce(new Promise(() => {}))
    const answer = withFacebookCovers([facebook('1111111')], fields)
    await vi.advanceTimersByTimeAsync(1_500)
    expect(await answer).toEqual([facebook('1111111')])
    vi.useRealTimers()
  })

  it('does not touch the database for a page without Facebook adverts', async () => {
    const rows = [store]
    expect(await withFacebookCovers(rows, fields)).toBe(rows)
    expect(find).not.toHaveBeenCalled()
  })
})
