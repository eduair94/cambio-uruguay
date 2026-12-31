// Clients use these hints to auto-approve safe calls and to ask before the rest, so all four are
// spelled out instead of leaving the defaults implied (the spec defaults destructiveHint to true when
// it is absent).

/** Every tool of the open server: it reads public data (rates API, site API, Google News), nothing else. */
export const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

// The account toolset can also change what the person has in their account, and only there.

/** Creates something, removes nothing. Doing it twice does not make two (the site joins them). */
export const ADDS = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
/** Changes something that was there; the same call puts it back. */
export const CHANGES = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false } as const;
/** Deletes. */
export const REMOVES = CHANGES;
