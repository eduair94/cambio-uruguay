// app/utils/adFreeReminders.ts
//
// When the service emails of the ad-free contribution go out (server/tasks/adfree/reminders.ts),
// pure so the rules are tested without Nitro or Mongo:
//   - before the period ends: 30 days and 3 days before `adFreeUntil`. A contribution does not renew
//     itself, so a reader who forgets it simply gets the ads back; telling them is information about
//     the service they bought, not a promotion (docs/app/USUARIOS_Y_APORTES.md).
//   - a payment that did not finish: ONE email, the day after, and only when the person ticked the
//     box asking for it at checkout.
// Every claim key carries the end date it talks about, so a renewal (a new `adFreeUntil`) starts its
// own pair of notices instead of being silenced by the old one.

export const AD_FREE_REMINDER_STAGES = [30, 3] as const
export type AdFreeReminderStage = (typeof AD_FREE_REMINDER_STAGES)[number]

const DAY_MS = 86_400_000

/** Whole days left until `until`, rounded up: 0 once it has passed. */
export function daysLeft(until: Date, now: Date): number {
  return Math.max(0, Math.ceil((until.getTime() - now.getTime()) / DAY_MS))
}

/**
 * The notice that is due today for a period ending at `until`, or null. Three days or fewer: the
 * last one; up to thirty: the first one. A period that already ended gets nothing (the reader saw
 * the ads come back; a late email would only be noise).
 */
export function reminderStageFor(until: Date, now: Date): AdFreeReminderStage | null {
  const left = daysLeft(until, now)
  if (left <= 0) return null
  if (left <= 3) return 3
  if (left <= 30) return 30
  return null
}

/** The key stored in `User.adFreeReminded` once a notice for this end date was claimed. */
export function reminderKey(until: Date, stage: AdFreeReminderStage): string {
  return `${until.toISOString().slice(0, 10)}:${stage}`
}

/**
 * The keys a send claims. The last notice also claims the first one: someone who paid with less
 * than a month left, or whose first notice failed, gets one email, not two in a row.
 */
export function reminderKeysToClaim(until: Date, stage: AdFreeReminderStage): string[] {
  return stage === 3 ? [reminderKey(until, 3), reminderKey(until, 30)] : [reminderKey(until, 30)]
}

/**
 * Orders old enough for the «your payment did not finish» email: at least 20 hours (the provider
 * may still approve a cash or bank payment the same day), at most 68 (a daily task that skips a day
 * still reaches it; later than that the email would read as a chase).
 */
export const UNPAID_MIN_AGE_MS = 20 * 3_600_000
export const UNPAID_MAX_AGE_MS = 68 * 3_600_000

export function unpaidWindow(now: Date): { from: Date; to: Date } {
  return {
    from: new Date(now.getTime() - UNPAID_MAX_AGE_MS),
    to: new Date(now.getTime() - UNPAID_MIN_AGE_MS),
  }
}

/** A guest payment gets an hour for its buyer to sign in before anybody writes to them. */
export const ACTIVATE_MIN_AGE_MS = 3_600_000
/** Older than this it was sorted out some other way: a first email months later would only confuse. */
export const ACTIVATE_MAX_AGE_MS = 30 * DAY_MS
