import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { extractGroupPosts, extractJoinedGroups } from "../../classes/facebook/groupPosts";

// Synthetic blobs with the shape measured on real group feeds (2026-12-06/11): invented ids and text.
const texts = (name: string) => (JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")) as unknown[]).map(blob => JSON.stringify(blob));

describe("extractGroupPosts", () => {
  const posts = extractGroupPosts(texts("feed.json"));
  const byId = new Map(posts.map(post => [post.postId, post]));

  it("reads every story once, merged by post id", () => {
    expect(posts.map(post => post.postId).sort()).toEqual(["1000000000000001", "1000000000000002", "1000000000000003", "1000000000000004", "1000000000000005"]);
  });

  it("takes the Marketplace item id from the attachment, or from a link the author pasted", () => {
    expect(byId.get("1000000000000001")!.marketplaceItemId).toBe("500000000000001");
    expect(byId.get("1000000000000002")!.marketplaceItemId).toBe("500000000000002");
    expect(byId.get("1000000000000003")!.marketplaceItemId).toBeNull();
    // Where the id came from, and the id a link in the text names: the report checks the first
    // against the second (the stored text loses its links to the sanitizer).
    expect(byId.get("1000000000000001")).toMatchObject({ marketplaceItemFrom: "attachment", itemLinkInText: null });
    expect(byId.get("1000000000000002")).toMatchObject({ marketplaceItemFrom: "text", itemLinkInText: "500000000000002" });
    expect(byId.get("1000000000000003")).toMatchObject({ marketplaceItemFrom: null, itemLinkInText: null });
  });

  it("reads the attachment's title, price, place and the group", () => {
    expect(byId.get("1000000000000001")).toMatchObject({
      attachmentTitle: "2 dormitorios · 1 baño · Departamento/condominio",
      sale: { priceText: "$U27.000", location: "Montevideo" },
      groupId: "900000000000001",
      text: "Disponible desde enero, ideal pareja.",
      createdAt: expect.stringMatching(/^2025-12-10T/),
      url: "https://www.facebook.com/groups/900000000000001/permalink/1000000000000001/",
    });
  });

  it("keeps only the author's id: never a name or a profile link", () => {
    expect(byId.get("1000000000000001")!.authorId).toBe("700000000000001");
    const all = JSON.stringify(posts);
    expect(all).not.toContain("Persona Inventada");
    expect(all).not.toContain("profile.php");
  });

  it("lists each photo once, whatever rendition it came in", () => {
    expect(byId.get("1000000000000001")!.images).toHaveLength(3);
    expect(byId.get("1000000000000005")!.images).toEqual([]);
  });
  it("reads a shared post's text and photos from the story it shares, keeping the sharer as author", () => {
    // A seller reposting their advert into a group: the post has no text of its own.
    const [shared] = extractGroupPosts(texts("shared.json"));
    expect(shared).toMatchObject({
      postId: "1000000000000006",
      text: "Vendo 2 heladeras, prenden pero no enfrían, $ 2000 las dos.",
      images: ["https://scontent.example/v/t39/heladeras.jpg?x=1"],
      authorId: "700000000000006",
      groupId: "900000000000002",
    });
  });
});

describe("extractJoinedGroups", () => {
  it("lists the groups the session is in, not the ones it could join", () => {
    expect(extractJoinedGroups(texts("joins.json"))).toEqual([
      { id: "900000000000001", name: "Grupo Inventado Alquileres", joinState: "MEMBER" },
      { id: "900000000000002", name: "Grupo Inventado Compra Venta", joinState: "MEMBER" },
    ]);
  });
});
