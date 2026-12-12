// Shapes of the Facebook groups reader (sync_fb_groups.ts → APP DB `fbgroups`, `fbgroupposts`).
// See docs/app/FB_GRUPOS.md. Nothing here is public: the directories take these posts only behind
// their own switches (phases 2–4), and never the author.
import type { StoredPhoto } from "../fbphotos/types";

/** What a group is about: the registry's word, its name's, or `mixto` (sorted post by post). */
export type FbGroupKind = "alquiler" | "autos" | "compraventa" | "comunidad" | "mixto";

/** What one post is. `busco` (a request) and `otro` are kept to be measured, never published. */
export type FbPostKind = "alquiler" | "vivienda-venta" | "auto" | "moto" | "producto" | "busco" | "otro";

export const FB_POST_KINDS: readonly FbPostKind[] = ["alquiler", "vivienda-venta", "auto", "moto", "producto", "busco", "otro"];

/** The kinds whose photos are copied: the ones a directory could publish. */
export const FB_POST_KINDS_WITH_PHOTOS: ReadonlySet<FbPostKind> = new Set(["alquiler", "vivienda-venta", "auto", "moto", "producto"]);

/** One post as the group feed shows it. `authorId` is Facebook's raw id: it never leaves the job. */
export interface FbGroupPostRaw {
  postId: string;
  url: string | null;
  createdAt: string | null;
  authorId: string | null;
  groupId: string | null;
  text: string | null;
  attachmentTitle: string | null;
  sale: { priceText: string | null; location: string | null } | null;
  /** The Marketplace item the post shares, when it shares one. */
  marketplaceItemId: string | null;
  /** Where that id came from: the shared attachment's target, or a link written in the text. */
  marketplaceItemFrom: "attachment" | "text" | null;
  /** The item id of a `/marketplace/item/<id>` link written in the raw text (before sanitizing). */
  itemLinkInText: string | null;
  /** Signed Facebook CDN URLs: valid for hours. */
  images: string[];
}

export interface FbJoinedGroup {
  id: string;
  name: string;
  joinState: string | null;
}

export interface FbPostClass {
  kind: FbPostKind;
  /** The rule that decided, for the report and the manual check. */
  reason: string;
  /** The retail category key, for `producto`. */
  category?: string;
}

/** One document of `fbgroupposts`. */
export interface FbGroupPostDocument {
  postId: string;
  groupIds: string[];
  groupKind: FbGroupKind;
  url: string | null;
  createdAt: string | null;
  firstSeen: string;
  lastSeen: string;
  /** HMAC of the author's id (identity.ts): to group and deduplicate, never to show. */
  authorKey: string | null;
  /** Sanitized: no phones, e-mails, links or handles. */
  text: string | null;
  attachmentTitle: string | null;
  sale: { priceText: string | null; location: string | null } | null;
  marketplaceItemId: string | null;
  marketplaceItemFrom: "attachment" | "text" | null;
  /** The id a link in the raw text named: the report checks `marketplaceItemId` against it. */
  itemLinkInText: string | null;
  photos: StoredPhoto[];
  /** The content hash in each stored photo's name. */
  photoHashes: string[];
  kind: FbPostKind;
  kindReason: string;
  category: string | null;
  copyKeys: string[];
  /** The older post this one repeats (same item, or same author and text / title and price). */
  copyOf: string | null;
  /** Another author's post with the same photo: never merged, never published. */
  suspectOf: string | null;
}
