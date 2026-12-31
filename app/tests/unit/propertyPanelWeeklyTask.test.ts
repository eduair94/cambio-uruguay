import { beforeEach, describe, expect, it, vi } from 'vitest'

// Two workers over one collection: what a conditional write of Mongo would do, in memory.
type Panel = Record<string, any> & { uid: string }
let panels: Panel[] = []
const sent: string[] = []
let fail = (_to: string): boolean => false
const tiers: Record<string, string> = {}
const query = <T>(value: T) => {
  const chain = { select: () => chain, lean: () => chain, exec: () => Promise.resolve(value) }
  return chain
}
vi.mock('../../server/models/PropertyPanel', () => ({
  PropertyPanelModel: {
    findOneAndUpdate: (filter: any, update: any) => {
      const free = filter.$or[1].weeklyClaimedAt.$lt
      const found = panels.find(
        panel =>
          panel.weeklyEmail &&
          panel.weeklySentOn !== filter.weeklySentOn.$ne &&
          (!panel.weeklyClaimedAt || panel.weeklyClaimedAt < free)
      )
      if (found) Object.assign(found, update.$set)
      return query(found ? { ...found } : null)
    },
    updateOne: ({ uid }: Panel, update: any) =>
      Promise.resolve(
        Object.assign(
          panels.find(panel => panel.uid === uid)!,
          update.$set
        )
      ),
  },
}))
vi.mock('../../server/utils/db', () => ({ connectDb: () => Promise.resolve() }))
vi.mock('../../server/utils/leadAlertAccess', () => ({
  leadAlertTier: (uid: string) => Promise.resolve(tiers[uid] ?? 'completo'),
}))
vi.mock('../../server/utils/mailer', () => ({
  isMailerConfigured: () => true,
  sendMail: ({ to }: { to: string }) => {
    if (fail(to)) return Promise.reject(new Error('SMTP'))
    sent.push(to)
    return Promise.resolve()
  },
}))
vi.mock('../../server/utils/propertyPanel', () => ({
  panelMeta: () => Promise.resolve({ generatedAt: new Date().toISOString() }),
}))
vi.mock('../../server/utils/propertyPanelReply', () => ({
  panelWeek: () => Promise.resolve({}),
}))
vi.mock('../../utils/propertyPanelEmail', () => ({ panelWeeklyEmail: () => ({}) }))
vi.stubGlobal('defineTask', (task: unknown) => task)
vi.stubGlobal('useRuntimeConfig', () => ({ public: {} }))
const { default: task } = await import('../../server/tasks/panel/weekly')
const run = async (workers = 1) => {
  vi.useFakeTimers({ now: Date.now(), toFake: ['setTimeout', 'Date'] })
  const runs = Promise.all(Array.from({ length: workers }, () => (task as any).run({})))
  await vi.runAllTimersAsync()
  vi.useRealTimers()
  return runs
}

describe('the weekly email', () => {
  beforeEach(() => {
    sent.length = 0
    fail = () => false
    for (const uid of Object.keys(tiers)) delete tiers[uid]
    panels = ['a', 'b', 'c'].map(uid => ({ uid, weeklyEmail: `${uid}@example.org` }))
  })
  it('goes once to each, with two workers', async () => {
    await run(2)
    expect(sent.sort()).toEqual(['a@example.org', 'b@example.org', 'c@example.org'])
    await run(2)
    expect(sent).toHaveLength(3)
  })
  it('skips who left it and who has no plan', async () => {
    panels[0]!.weeklyEmail = null
    tiers.b = 'none'
    await run()
    expect(sent).toEqual(['c@example.org'])
  })
  it('tries again in the next run what failed, or what a dead worker had taken', async () => {
    fail = to => to.startsWith('a')
    panels[1]!.weeklyClaimedAt = new Date()
    await run()
    expect(sent).toEqual(['c@example.org'])
    fail = () => false
    for (const panel of panels) panel.weeklyClaimedAt = new Date(Date.now() - 2 * 3_600_000)
    await run()
    expect(sent.sort()).toEqual(['a@example.org', 'b@example.org', 'c@example.org'])
  })
  it('stops when the server refuses every one', async () => {
    panels = Array.from({ length: 9 }, (_, i) => ({ uid: `${i}`, weeklyEmail: `${i}@example.org` }))
    fail = () => true
    expect(await run()).toEqual([{ result: { sent: 0, skipped: 0, failed: 5 } }])
  })
})
