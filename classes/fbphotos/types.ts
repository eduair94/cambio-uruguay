// Shapes of the Facebook photo mirror (sync_fb_photos.ts → APP DB `fbitemphotos`). The app reads
// the same document through its own model and projects it field by field
// (app/server/api/facebook/aviso/[id].get.ts).

import type { FacebookItemState } from "../facebook/item";

export interface StoredPhoto {
  /** Name inside the bucket: `fb/<item id>/<sha1 prefix>.<ext>`. The URL is the public base + name. */
  name: string;
  /** B2's id of the stored version: what deleting it needs. */
  fileId: string;
  width: number | null;
  height: number | null;
  bytes: number;
}

export interface FbItemPhotoDocument {
  /** Marketplace item id. */
  id: string;
  /** Last read of the item page, ISO; null while it is only requested. */
  readAt: string | null;
  /** The page carried the listing (a half-loaded page does not count as a read). */
  found: boolean;
  /**
   * Facebook says it is sold, reserved, paused or no longer available: always `state !== 'live'` on a
   * successful read. Sold is read at most once more, for its photos; the others for a while (queue.ts).
   */
  gone: boolean;
  /**
   * What Facebook said at the last successful read. Null in documents written before the state was
   * recorded (read them through `effectiveState`) and while the item is only requested.
   */
  state: FacebookItemState | null;
  /** ISO instant of the first read that saw the current `state`; a read that repeats it keeps it. */
  stateSince: string | null;
  /** The listing's title, at most 120 characters: what a notice to someone watching the item names. */
  title: string | null;
  photos: StoredPhoto[];
  /** The seller's text, sanitized (no phones, e-mails, links or handles), at most 2.000 characters. */
  description: string | null;
  /** Facebook's key (`used_like_new`) and the words the page prints ("Usado - Como nuevo"). */
  condition: string | null;
  conditionLabel: string | null;
  /** The «Marca» attribute, when the seller filled it in. */
  brand: string | null;
  /** Failed reads in a row; the queue waits longer after each (see `retryDelayDays`). */
  failures: number;
  /** Not before this ISO instant. */
  nextTryAt: string | null;
  /** The last time a visitor opened this listing's quick view (written by the app). */
  requestedAt: string | null;
  /** When its page was opened already sold: once is enough (lane 7 of queue.ts). */
  soldReadAt?: string | null;
}

/** One Facebook item a directory publishes right now. */
export interface ListedItem {
  id: string;
  /** Lower reads first: the small directories before the 13.000 equipar adverts. */
  tier: number;
  /** When the directory first saw it, ISO or day: newer first within a tier. */
  firstSeen: string;
  /** When a harvest last saw it, ISO or day ("" when no directory says): an old one may be sold. */
  lastSeen: string;
}
