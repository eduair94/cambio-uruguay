// Who wrote a post, without keeping who it was, and when two posts are the same advert.
//
// The author is stored only as an HMAC of Facebook's id (owner's rule, 2026-12-11: «autor (hash)»):
// enough to tell that two posts come from one person, useless to find that person. The key is
// derived from API_ADMIN_TOKEN, like the TikTok ingest token, so the server needs no new variable;
// rotating that token makes old marks stop matching, which costs at most the 45 days of posts kept.
import crypto from "crypto";

const AUTHOR_LABEL = "fb-groups-author";
/** Shorter texts («Disponible ya», «Consultas al privado») say nothing about which advert it is. */
const MIN_TEXT_FOR_KEY = 30;

export function authorKey(authorId: string | null, adminToken: string): string | null {
  if (!authorId || !adminToken) return null;
  const key = crypto.createHmac("sha256", adminToken).update(AUTHOR_LABEL).digest();
  return crypto.createHmac("sha256", key).update(authorId).digest("hex");
}

const fold = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The post's words without case, accents, emojis, signs or spacing; "" when none are left. */
export function normalizedText(post: { text: string | null; attachmentTitle: string | null }): string {
  return fold([post.attachmentTitle ?? "", post.text ?? ""].join(" "));
}

const sha1 = (value: string): string => crypto.createHash("sha1").update(value).digest("hex");

/**
 * The keys under which two posts count as the same advert, strongest first: the Marketplace item it
 * shares; the same author with the same (long enough) text; the same author with the same title and
 * price. Without an author only the item can join two posts.
 */
export function copyKeys(post: { authorKey: string | null; text: string; attachmentTitle: string | null; priceText: string | null; marketplaceItemId: string | null }): string[] {
  const keys: string[] = [];
  if (post.marketplaceItemId) keys.push(`item:${post.marketplaceItemId}`);
  if (!post.authorKey) return keys;
  const words = fold(post.text);
  if (words.length >= MIN_TEXT_FOR_KEY) keys.push(`at:${post.authorKey}:${sha1(words)}`);
  const title = fold(post.attachmentTitle ?? "");
  const price = fold(post.priceText ?? "");
  if (title && price) keys.push(`atp:${post.authorKey}:${sha1(`${title}|${price}`)}`);
  return keys;
}

/**
 * Another author's post that has one of these photos: the owner's rule is that two authors with the
 * same photo are NOT merged (it can be a scam reusing someone else's pictures) and not published.
 */
export function suspectByPhoto(
  photoHashes: readonly string[],
  key: string | null,
  others: ReadonlyArray<{ postId: string; authorKey: string | null; photoHashes: readonly string[] }>,
): string | null {
  if (!photoHashes.length) return null;
  const mine = new Set(photoHashes);
  // Without a key on either side nobody can say the authors are the same: the photo is suspect.
  const otherAuthor = (other: { authorKey: string | null }) => key === null || other.authorKey === null || other.authorKey !== key;
  const hit = others.find(other => otherAuthor(other) && other.photoHashes.some(hash => mine.has(hash)));
  return hit?.postId ?? null;
}
