// What a Marketplace ITEM page says about one listing, read once for every directory.
//
// Five readers open item pages (rentals, autos, computadoras, armadores and the photo mirror,
// sync_fb_photos.ts), and until 2026-12-07 each walked Facebook's payloads with its own test for
// "the listing node". They all want the same node: the one whose `id` is the item's and that
// carries listing fields. The page splits it across several GraphQL documents (the title in one,
// the photos in another, `attribute_data` in a third), so the parts are merged in document order.
//
// What the search card never has, measured 2026-12-07 on a tractor (item 1329047755356899):
//   - `listing_photos`: every photo, each `image.uri` at 960 px on its long side (the card's
//     `primary_listing_photo` is a 261×261 crop). The URLs are signed (`oh=`) and expire (`oe=`,
//     about four days), so a directory that wants to keep showing them has to copy them.
//   - `attribute_data`: «Estado» (`used_like_new` → "Usado - Como nuevo") and «Marca».
//   - `redacted_description.text`: the seller's own text.
//
// Pure: no network, no database. The seller node is never read.
import { facebookCreatedAt, facebookTitle, fbNodes, type FbNode } from "./graphql";

/** Fields that only a listing node carries: a node with the item's id and none of them is a stub. */
const LISTING_FIELDS = ["listing_price", "redacted_description", "marketplace_listing_title", "listing_photos", "attribute_data", "is_sold"] as const;

/**
 * Every part of the item's own listing node, merged in document order (a later part fills or
 * replaces an earlier one, as Facebook's client store does). Null when the page carried none.
 */
export function facebookItemNode(id: string, texts: readonly string[]): FbNode | null {
  const parts = fbNodes(texts, node => node.id === id && LISTING_FIELDS.some(field => node[field] !== undefined));
  return parts.length ? Object.assign({}, ...parts) : null;
}

export interface FacebookItemPhoto {
  /** Signed Facebook CDN URL: valid for days, never for weeks. */
  uri: string;
  width: number | null;
  height: number | null;
}

export interface FacebookItemAttribute {
  /** Facebook's own key (`Estado`, `Marca`, …), as the seller's locale writes it. */
  name: string;
  /** Machine value (`used_like_new`) when Facebook sends one. */
  value: string;
  /** What the page prints ("Usado - Como nuevo"). */
  label: string;
}

export interface FacebookItem {
  id: string;
  readAt: string;
  /** False when the page carried no listing node: a page that half-loaded, not a removed advert. */
  found: boolean;
  title: string | null;
  /** The seller's text exactly as Facebook sends it (unsanitized: callers sanitize before storing). */
  description: string | null;
  photos: FacebookItemPhoto[];
  attributes: FacebookItemAttribute[];
  /** Facebook's condition key (`new`, `used_like_new`, `used_good`, `used_fair`), when the seller set one. */
  condition: string | null;
  /** The condition as the page prints it. */
  conditionLabel: string | null;
  /** Listing creation, ISO. */
  createdAt: string | null;
  isSold: boolean;
  isPending: boolean;
  /** `is_live` unless Facebook says otherwise. */
  isLive: boolean;
  isHidden: boolean;
  /** Facebook answered that the advert is no longer available (`facebookItemRemovedUrl`). */
  removed: boolean;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const size = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : null);

/** The attribute that tells the item's condition, whatever the seller's language calls it. */
const CONDITION_NAMES = /^(?:estado|condici[oó]n|condition|estado del art[ií]culo)$/i;

function photosOf(node: FbNode): FacebookItemPhoto[] {
  const out: FacebookItemPhoto[] = [];
  const seen = new Set<string>();
  for (const photo of Array.isArray(node.listing_photos) ? node.listing_photos : []) {
    const image = photo?.image ?? photo?.listing_image;
    const uri = text(image?.uri);
    if (!uri || !/^https:\/\//.test(uri)) continue;
    // The same picture twice under two typenames (`ProductImage` and its enhanced copy) has one path.
    const path = uri.split("?")[0]!;
    if (seen.has(path)) continue;
    seen.add(path);
    out.push({ uri, width: size(image?.width), height: size(image?.height) });
  }
  return out;
}

function attributesOf(node: FbNode): FacebookItemAttribute[] {
  const out: FacebookItemAttribute[] = [];
  for (const attribute of Array.isArray(node.attribute_data) ? node.attribute_data : []) {
    const name = text(attribute?.attribute_name);
    const value = text(attribute?.value) ?? "";
    const label = text(attribute?.label) ?? value;
    if (!name || !label || name.length > 40 || label.length > 80 || value.length > 80) continue;
    out.push({ name, value, label });
  }
  return out;
}

/**
 * The item page of one listing, from the texts it produced (`readFacebookPage`). `removed` is what the
 * page's final URL said; a page that carries the listing anyway is read as the listing.
 */
export function facebookItemFromTexts(id: string, texts: readonly string[], readAt: string, removed = false): FacebookItem {
  const node = facebookItemNode(id, texts);
  const empty: FacebookItem = {
    id, readAt, found: false, title: null, description: null, photos: [], attributes: [], condition: null, conditionLabel: null,
    createdAt: null, isSold: false, isPending: false, isLive: true, isHidden: false, removed: false,
  };
  if (!node) return { ...empty, removed };
  const attributes = attributesOf(node);
  const condition = attributes.find(attribute => CONDITION_NAMES.test(attribute.name)) ?? null;
  return {
    ...empty,
    found: true,
    title: facebookTitle(node.marketplace_listing_title) || null,
    description: text(node.redacted_description?.text),
    photos: photosOf(node),
    attributes,
    condition: condition?.value || null,
    conditionLabel: condition?.label || null,
    createdAt: facebookCreatedAt(node.creation_time),
    isSold: node.is_sold === true,
    isPending: node.is_pending === true,
    isLive: node.is_live !== false,
    isHidden: node.is_hidden === true,
  };
}

export type FacebookItemState = "live" | "sold" | "reserved" | "paused" | "removed";

type FacebookItemFlags = Pick<FacebookItem, "found" | "isSold" | "isPending" | "isLive" | "isHidden"> & Partial<Pick<FacebookItem, "removed">>;

/**
 * Which state Facebook says the item is in; null when the page carried no listing (nothing to say),
 * unless Facebook said outright that the advert is no longer available: "removed", which may be a
 * sale, a deletion or an expiry, and Facebook does not tell which. Sold wins over reserved: a sold
 * item still carries its old `is_pending`. Not live and hidden are both "paused": the seller took it
 * off Marketplace, which the page does not tell apart.
 */
export function facebookItemState(item: FacebookItemFlags): FacebookItemState | null {
  if (!item.found) return item.removed ? "removed" : null;
  if (item.isSold) return "sold";
  if (item.isPending) return "reserved";
  if (!item.isLive || item.isHidden) return "paused";
  return "live";
}

/** Sold, reserved, paused or no longer on Marketplace: the advert is not on offer any more. */
export const facebookItemGone = (item: FacebookItemFlags): boolean => {
  const state = facebookItemState(item);
  return state !== null && state !== "live";
};
