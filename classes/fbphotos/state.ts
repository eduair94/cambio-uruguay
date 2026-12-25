// The state of a stored Facebook item. Its own module, not `store.ts`: the queue and the readers
// need it without the database connection that `store.ts` opens.
import type { FacebookItemState } from "../facebook/item";

/** The states in which an item is not on offer. */
export const UNAVAILABLE_FACEBOOK_STATES = ["sold", "reserved", "paused", "removed"] as const satisfies ReadonlyArray<Exclude<FacebookItemState, "live">>;

/**
 * What a document says the item is. Documents read before the state existed only carry `gone`, and
 * that flag never told sold from reserved from paused, and a gone item is never read again, so the
 * lost detail does not come back: "paused" is the reading that claims the least.
 */
export function effectiveState(doc: { state?: FacebookItemState | null; gone?: boolean }): FacebookItemState {
  return doc.state ?? (doc.gone ? "paused" : "live");
}
