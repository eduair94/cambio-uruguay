// Reading the posts of a Facebook group feed and the list of the session's groups from the page's
// own GraphQL payloads. Ported from trustpilot's FacebookAgent (`extractPosts`/`extractGroups`,
// classes/FacebookAgent/facebookGraph.ts on the 104 box, measured on real feeds 2026-12-06), keeping
// only what the groups reader stores: no reactions or comments, and of the author only the id.
//
// A feed node is a `Story` with `post_id`; its text, author and date sit at different depths
// depending on the renderer, so they are searched breadth-first inside the story while skipping
// the subtrees that belong to OTHER stories (a shared post's original, the attachments' own nodes).
import { fbBlobs, fbId, type FbNode } from "./graphql";
import type { FbGroupPostRaw, FbJoinedGroup } from "../fbgroups/types";

const MAX_DEPTH = 120;
const NOT_THE_STORY_ITSELF = new Set(["attachments", "attached_story", "all_subattachments", "comet_footer_renderer", "notif"]);
const MAX_IMAGES = 20;

const isObj = (value: unknown): value is FbNode => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (isObj(value) && typeof value.text === "string" && value.text.trim() ? value.text : null);
const str = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : null;
const isoFromUnix = (value: unknown): string | null => {
  const seconds = num(value);
  return seconds && seconds > 1_000_000_000 ? new Date(seconds * 1000).toISOString() : null;
};

/** Every plain object, depth-first and iterative (a feed is deep enough to blow a recursive walk). */
function visitObjects(docs: readonly unknown[], visit: (obj: FbNode) => void): void {
  const stack: Array<[unknown, number]> = docs.map(doc => [doc, 0]);
  while (stack.length) {
    const [value, depth] = stack.pop()!;
    if (!value || typeof value !== "object" || depth > MAX_DEPTH) continue;
    if (Array.isArray(value)) {
      for (let i = value.length - 1; i >= 0; i--) stack.push([value[i], depth + 1]);
      continue;
    }
    visit(value as FbNode);
    const keys = Object.keys(value);
    for (let i = keys.length - 1; i >= 0; i--) stack.push([(value as FbNode)[keys[i]!], depth + 1]);
  }
}

/** The shallowest value under `root` that `pick` accepts, skipping the subtrees named in `skip`. */
function findFirst<T>(root: unknown, pick: (obj: FbNode) => T | undefined, skip: ReadonlySet<string> = new Set()): T | undefined {
  const queue: Array<[unknown, number]> = [[root, 0]];
  while (queue.length) {
    const [value, depth] = queue.shift()!;
    if (!value || typeof value !== "object" || depth > 60) continue;
    if (Array.isArray(value)) {
      for (const item of value) queue.push([item, depth + 1]);
      continue;
    }
    const found = pick(value as FbNode);
    if (found !== undefined) return found;
    for (const [key, child] of Object.entries(value as FbNode)) if (!skip.has(key)) queue.push([child, depth + 1]);
  }
  return undefined;
}

/** Fills the fields a first sighting left empty; never overwrites one that has a value. */
function mergeInto<T extends object>(map: Map<string, T>, id: string, next: T): void {
  const current = map.get(id) as Record<string, unknown> | undefined;
  if (!current) {
    map.set(id, next);
    return;
  }
  for (const [key, value] of Object.entries(next)) {
    const had = current[key];
    if (value !== null && value !== undefined && (had === null || had === undefined || (Array.isArray(had) && !had.length))) current[key] = value;
  }
}

const ITEM_LINK = /facebook\.com\/marketplace\/item\/(\d{6,20})/;

/** Where a shared post's original lives: the shallowest `attached_story` that is a story. */
const NOT_THE_SHARED_STORY = new Set(["attachments", "all_subattachments", "comet_footer_renderer", "notif"]);
function sharedStoryOf(story: FbNode): FbNode | null {
  return findFirst(story, o => (isObj(o.attached_story) ? (o.attached_story as FbNode) : undefined), NOT_THE_SHARED_STORY) ?? null;
}

function docsOf(texts: readonly string[]): unknown[] {
  return texts.flatMap(item => fbBlobs(item));
}

/** The posts of a group feed (or any feed page), one per `post_id`. */
export function extractGroupPosts(texts: readonly string[]): FbGroupPostRaw[] {
  const posts = new Map<string, FbGroupPostRaw>();
  visitObjects(docsOf(texts), obj => {
    if (obj.__typename !== "Story" || !str(obj.post_id)) return;
    // A post that SHARES another one (a seller reposting their advert into the group) has no text of
    // its own: the advert's words, photos and price sit in the shared story. Measured 2026-12-12:
    // 192 of the 373 stored posts had no text, and the ones read were shares ("Vendo 2 heladeras…").
    const shared = sharedStoryOf(obj);
    const ownAttachments: FbNode[] = Array.isArray(obj.attachments) ? obj.attachments : [];
    const attachments: FbNode[] = ownAttachments.length || !shared ? ownAttachments : Array.isArray(shared.attachments) ? shared.attachments : [];
    // The same photo comes in several renditions (the query differs): keyed on the file path.
    const images = new Map<string, string>();
    const addImage = (uri: string | null): void => {
      if (!uri) return;
      let key = uri;
      try {
        key = new URL(uri).pathname;
      } catch {
        // The raw string is the key.
      }
      if (!images.has(key)) images.set(key, uri);
    };
    let attachmentTitle: string | null = null;
    let sale: FbGroupPostRaw["sale"] = null;
    let itemId: string | null = null;
    let itemFrom: "attachment" | "text" | null = null;
    for (const attachment of attachments) {
      const style = attachment?.styles?.attachment;
      attachmentTitle = attachmentTitle || text(style?.title_with_entities) || text(attachment?.title_with_entities);
      addImage(str(style?.media?.photo_image?.uri) || str(style?.media?.image?.uri));
      const subs: FbNode[] = Array.isArray(style?.all_subattachments?.nodes) ? style.all_subattachments.nodes : [];
      for (const node of subs) addImage(str(node?.media?.image?.uri) || str(node?.media?.viewer_image?.uri));
      const target = style?.target;
      if (isObj(target)) {
        if (target.formatted_price || target.location_text) sale = { priceText: text(target.formatted_price), location: text(target.location_text) };
        // A shared Marketplace item: its id is the attachment target's (to be confirmed by the
        // phase-1 report against the links authors paste, see docs/app/FB_GRUPOS.md).
        const commerce = !!(target.formatted_price || target.location_text) || /Marketplace|CommerceProduct/.test(String(target.__typename ?? ""));
        if (commerce && !itemId) {
          itemId = fbId(target.id);
          if (itemId) itemFrom = "attachment";
        }
      }
    }
    const messageOf = (root: unknown): string | null => findFirst(root, o => (isObj(o.message) ? text(o.message) ?? undefined : undefined), NOT_THE_STORY_ITSELF) ?? null;
    const message = messageOf(obj) ?? (shared ? messageOf(shared) : null);
    // The link the author pasted, if any: the stored text loses it to the sanitizer, so it is kept
    // apart for the report to check the attachment's id against it.
    const linkId = message ? ITEM_LINK.exec(message)?.[1] ?? null : null;
    if (!itemId && linkId) {
      itemId = linkId;
      itemFrom = "text";
    }
    const authorId = findFirst(obj, o => (Array.isArray(o.actors) && o.actors.length && str(o.actors[0]?.id) ? (o.actors[0].id as string) : undefined), NOT_THE_STORY_ITSELF) ?? null;
    const created = isoFromUnix(obj.creation_time) || isoFromUnix(findFirst(obj, o => (num(o.creation_time) ? o.creation_time : undefined), NOT_THE_STORY_ITSELF));
    mergeInto(posts, obj.post_id as string, {
      postId: obj.post_id as string,
      url: str(obj.permalink_url) || str(obj.url),
      createdAt: created,
      authorId,
      groupId: str(obj.to?.__typename === "Group" ? obj.to.id : null) || str(findFirst(obj, o => (isObj(o.target_group) ? o.target_group.id : undefined), NOT_THE_STORY_ITSELF)),
      text: message,
      attachmentTitle,
      sale,
      marketplaceItemId: itemId,
      marketplaceItemFrom: itemFrom,
      itemLinkInText: linkId,
      images: [...images.values()].slice(0, MAX_IMAGES),
    });
  });
  return [...posts.values()];
}

/** States of a group the session is not (yet) in: a suggestion, or a request still pending. */
const NOT_A_MEMBER = new Set(["CAN_JOIN", "CAN_REQUEST", "REQUESTED"]);

/** The groups on the session's own groups page (`/groups/joins/`). */
export function extractJoinedGroups(texts: readonly string[]): FbJoinedGroup[] {
  const groups = new Map<string, FbJoinedGroup>();
  visitObjects(docsOf(texts), obj => {
    if (obj.__typename !== "Group" || !fbId(obj.id) || !str(obj.name)) return;
    mergeInto(groups, obj.id as string, { id: obj.id as string, name: obj.name as string, joinState: str(obj.viewer_join_state) });
  });
  return [...groups.values()].filter(group => !group.joinState || !NOT_A_MEMBER.has(group.joinState));
}
