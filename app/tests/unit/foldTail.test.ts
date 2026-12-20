import { describe, expect, it } from 'vitest'
import { FOLD_HEAD, FOLD_MIN_TAIL, foldTail } from '~/utils/foldTail'

const list = (n: number) => Array.from({ length: n }, (_, i) => i)

describe('foldTail', () => {
  it('keeps a short list whole', () => {
    expect(foldTail(list(4))).toEqual({ head: list(4), tail: [] })
  })

  it('does not fold a tail too short to be worth a tap', () => {
    const n = FOLD_HEAD + FOLD_MIN_TAIL - 1
    expect(foldTail(list(n))).toEqual({ head: list(n), tail: [] })
  })

  it('folds everything past the head once the tail is long enough', () => {
    const n = FOLD_HEAD + FOLD_MIN_TAIL
    const folded = foldTail(list(n))
    expect(folded.head).toEqual(list(FOLD_HEAD))
    expect(folded.tail).toEqual(list(n).slice(FOLD_HEAD))
  })

  it('keeps the order and loses nothing', () => {
    const folded = foldTail(list(56))
    expect([...folded.head, ...folded.tail]).toEqual(list(56))
  })

  it('takes its own head and minimum tail', () => {
    expect(foldTail(list(5), 2, 3)).toEqual({ head: [0, 1], tail: [2, 3, 4] })
    expect(foldTail(list(4), 2, 3)).toEqual({ head: list(4), tail: [] })
  })

  it('never hands back the array it was given', () => {
    const items = list(3)
    expect(foldTail(items).head).not.toBe(items)
  })
})
