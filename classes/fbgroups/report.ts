// The measurement week's report (`npm run fb_groups_report`): what the group reader collected and
// whether it is good enough to publish (phase 2). Pure: the CLI in scripts/oneoff/ reads the
// collections and prints this. It never carries an author (no `authorKey`, no name, no profile).
//
// The two numbers that decide phase 2:
// - `attachmentLinkAgrees` against `attachmentWithTextLink`: of the posts whose Marketplace item id
//   came from the shared attachment AND whose author also pasted a `/marketplace/item/<id>` link,
//   how many links name the same item. It is the check that `target.id` IS the item and not some
//   other object of the story. Both come from fields stored at ingest from the RAW text: the stored
//   text went through the sanitizer and has no links left. An id taken from the link itself agrees
//   with it by construction and is left out.
// - `handwrittenMatched` against `handwrittenRentals`: of the rentals written by hand in a group
//   (no Marketplace item), how many the directory already has (same price, bedrooms and barrio,
//   seen in the last 10 days). A high share means the guard against duplicates matters more than
//   the new supply.
import { parseCaption, type CaptionFacts } from "../rentals/sources/social/caption";
import { hashtagsIn } from "../rentals/sources/social/post";

export interface ReportPost {
  postId: string;
  groupIds: string[];
  kind: string;
  kindReason: string;
  /** Null for a post with only photos (the job stores no empty text). */
  text: string | null;
  marketplaceItemId: string | null;
  marketplaceItemFrom?: "attachment" | "text" | null;
  itemLinkInText?: string | null;
  copyOf: string | null;
  suspectOf: string | null;
  photos: Array<{ name: string }>;
  firstSeen: string;
}

export interface ReportGroup {
  id: string;
  kind: string;
  reads: number;
  lastReadAt: string | null;
}

export interface ReportRental {
  price: number;
  currency: string;
  bedrooms: number | null;
  neighborhood: string;
}

export interface FbGroupsReportInput {
  posts: readonly ReportPost[];
  groups: readonly ReportGroup[];
  rentals: readonly ReportRental[];
  meta: { day?: string; pages?: number } | null;
  now: Date;
  days: number;
  sample: number;
  random?: () => number;
}

export interface FbGroupsReport {
  days: number;
  totals: {
    posts: number;
    withItemId: number;
    itemFromAttachment: number;
    attachmentWithTextLink: number;
    attachmentLinkAgrees: number;
    copies: number;
    suspects: number;
    photos: number;
    postsWithPhotos: number;
    handwrittenRentals: number;
    handwrittenMatched: number;
  };
  byKind: Record<string, number>;
  groups: Array<ReportGroup & { posts: number; postsPerDay: number }>;
  pages: { day: string | null; pages: number };
  sample: Array<{ postId: string; kind: string; kindReason: string; text: string }>;
}

const fold = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Price, currency, bedrooms and barrio of a rental written by hand, or null if the caption reader rejects it. */
export function handwrittenRentalFacts(text: string): Pick<CaptionFacts, "price" | "currency" | "bedrooms" | "neighborhood"> | null {
  const facts = parseCaption(text.split("\n"), hashtagsIn(text));
  if (facts.rejected !== null || facts.price === null) return null;
  return { price: facts.price, currency: facts.currency, bedrooms: facts.bedrooms, neighborhood: facts.neighborhood };
}

const rentalKey = (price: number, currency: string | null, bedrooms: number | null, neighborhood: string): string =>
  [price, currency ?? "UYU", bedrooms ?? "", fold(neighborhood)].join("|");

export function buildFbGroupsReport(input: FbGroupsReportInput): FbGroupsReport {
  const { posts, days } = input;
  const totals = { posts: posts.length, withItemId: 0, itemFromAttachment: 0, attachmentWithTextLink: 0, attachmentLinkAgrees: 0, copies: 0, suspects: 0, photos: 0, postsWithPhotos: 0, handwrittenRentals: 0, handwrittenMatched: 0 };
  const byKind: Record<string, number> = {};
  const perGroup = new Map<string, number>();
  const directory = new Set(input.rentals.map(rental => rentalKey(rental.price, rental.currency, rental.bedrooms, rental.neighborhood)));

  for (const post of posts) {
    byKind[post.kind] = (byKind[post.kind] ?? 0) + 1;
    for (const id of post.groupIds) perGroup.set(id, (perGroup.get(id) ?? 0) + 1);
    if (post.marketplaceItemId) totals.withItemId++;
    if (post.marketplaceItemId && post.marketplaceItemFrom === "attachment") {
      totals.itemFromAttachment++;
      if (post.itemLinkInText) {
        totals.attachmentWithTextLink++;
        if (post.itemLinkInText === post.marketplaceItemId) totals.attachmentLinkAgrees++;
      }
    }
    if (post.copyOf) totals.copies++;
    if (post.suspectOf) totals.suspects++;
    if (post.photos.length) {
      totals.postsWithPhotos++;
      totals.photos += post.photos.length;
    }
    if (post.kind === "alquiler" && !post.marketplaceItemId) {
      const facts = handwrittenRentalFacts(post.text ?? "");
      if (facts && facts.neighborhood) {
        totals.handwrittenRentals++;
        if (directory.has(rentalKey(facts.price!, facts.currency, facts.bedrooms, facts.neighborhood))) totals.handwrittenMatched++;
      }
    }
  }

  const groups = input.groups.map(group => {
    const count = perGroup.get(group.id) ?? 0;
    return { ...group, posts: count, postsPerDay: Math.round((count / Math.max(1, days)) * 10) / 10 };
  });

  // Fisher–Yates on a copy, so the sample is a random one and not the newest.
  const pool = [...posts];
  const random = input.random ?? Math.random;
  for (let index = pool.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [pool[index], pool[other]] = [pool[other]!, pool[index]!];
  }
  const sample = pool.slice(0, Math.max(0, input.sample)).map(post => ({
    postId: post.postId,
    kind: post.kind,
    kindReason: post.kindReason,
    text: (post.text ?? "").replace(/\s+/g, " ").slice(0, 160),
  }));

  return { days, totals, byKind, groups, pages: { day: input.meta?.day ?? null, pages: input.meta?.pages ?? 0 }, sample };
}
