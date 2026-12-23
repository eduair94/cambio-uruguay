import { describe, expect, it } from 'vitest'
import { MESSAGE_KINDS, OFFER_SIGNS, jobMessage, offerVerdict } from '../../utils/jobSearchPage'

describe('jobMessage', () => {
  it('writes what the reader filled in and leaves an instruction where something is missing', () => {
    for (const { id } of MESSAGE_KINDS) {
      expect(jobMessage(id, { job: ' caja ', place: '', hours: '' })).toContain('caja')
      expect(jobMessage(id, { job: '', place: '', hours: '' })).toContain('[puesto]')
    }
  })
})

describe('offerVerdict', () => {
  const loose = OFFER_SIGNS.filter(sign => !sign.stop).map(sign => sign.id)

  it('stops at the first sign that is a scam on its own', () => {
    for (const sign of OFFER_SIGNS.filter(item => item.stop))
      expect(offerVerdict([sign.id]).tone).toBe('error')
  })

  it('doubts with one loose sign and stops with two', () => {
    expect(offerVerdict([]).tone).toBe('success')
    expect(offerVerdict(loose.slice(0, 1)).tone).toBe('warning')
    expect(offerVerdict(loose.slice(0, 2)).tone).toBe('error')
  })
})
