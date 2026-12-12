import { describe, expect, it } from "vitest";
import { buildFbGroupsReport, handwrittenRentalFacts, type ReportPost } from "../../classes/fbgroups/report";

const NOW = new Date("2026-12-12T15:00:00Z");

const post = (over: Partial<ReportPost>): ReportPost => ({
  postId: "p", groupIds: ["g1"], kind: "otro", kindReason: "ninguna regla", text: "", marketplaceItemId: null,
  marketplaceItemFrom: null, itemLinkInText: null, copyOf: null, suspectOf: null, photos: [], firstSeen: "2026-12-11T10:00:00.000Z", ...over,
});

describe("buildFbGroupsReport", () => {
  it("prints zeros, not a crash, when nothing was collected", () => {
    const report = buildFbGroupsReport({ posts: [], groups: [], rentals: [], meta: null, now: NOW, days: 7, sample: 0 });
    expect(report.totals).toEqual({ posts: 0, withItemId: 0, itemFromAttachment: 0, attachmentWithTextLink: 0, attachmentLinkAgrees: 0, copies: 0, suspects: 0, photos: 0, postsWithPhotos: 0, handwrittenRentals: 0, handwrittenMatched: 0 });
    expect(report.byKind).toEqual({});
    expect(report.groups).toEqual([]);
    expect(report.sample).toEqual([]);
  });

  it("checks the attachment's item id against the link the author wrote, from what was stored at ingest", () => {
    const report = buildFbGroupsReport({
      posts: [
        // Attachment and link agree: target.id IS the item.
        post({ postId: "a", marketplaceItemId: "500000000000001", marketplaceItemFrom: "attachment", itemLinkInText: "500000000000001", text: "texto saneado sin enlaces" }),
        // Attachment and link disagree.
        post({ postId: "b", marketplaceItemId: "500000000000002", marketplaceItemFrom: "attachment", itemLinkInText: "500000000000009" }),
        // Attachment, no link to compare with.
        post({ postId: "e", marketplaceItemId: "500000000000003", marketplaceItemFrom: "attachment" }),
        // The id came from the link itself: agreeing proves nothing, so it is not counted.
        post({ postId: "f", marketplaceItemId: "500000000000004", marketplaceItemFrom: "text", itemLinkInText: "500000000000004" }),
        post({ postId: "c", copyOf: "a", suspectOf: null }),
        post({ postId: "d", suspectOf: "a", photos: [{ name: "fbg/d/x.jpg" }] }),
      ],
      groups: [], rentals: [], meta: null, now: NOW, days: 7, sample: 0,
    });
    expect(report.totals).toMatchObject({ posts: 6, withItemId: 4, itemFromAttachment: 3, attachmentWithTextLink: 2, attachmentLinkAgrees: 1, copies: 1, suspects: 1, photos: 1, postsWithPhotos: 1 });
  });

  it("counts per group with posts per day over the window and never shows an author", () => {
    const report = buildFbGroupsReport({
      posts: [post({ postId: "a", kind: "alquiler" }), post({ postId: "b", kind: "alquiler", groupIds: ["g1", "g2"] }), post({ postId: "c", kind: "busco", groupIds: ["g2"] })],
      groups: [{ id: "g1", kind: "alquiler", reads: 3, lastReadAt: "2026-12-12T13:00:00.000Z" }, { id: "g2", kind: "mixto", reads: 1, lastReadAt: null }],
      rentals: [], meta: { day: "2026-12-12", pages: 9 }, now: NOW, days: 2, sample: 0,
    });
    expect(report.byKind).toEqual({ alquiler: 2, busco: 1 });
    expect(report.groups).toEqual([
      { id: "g1", kind: "alquiler", reads: 3, lastReadAt: "2026-12-12T13:00:00.000Z", posts: 2, postsPerDay: 1 },
      { id: "g2", kind: "mixto", reads: 1, lastReadAt: null, posts: 2, postsPerDay: 1 },
    ]);
    expect(report.pages).toEqual({ day: "2026-12-12", pages: 9 });
    expect(JSON.stringify(report)).not.toMatch(/authorKey/);
  });

  it("matches a handwritten rental to a directory listing by price, bedrooms and barrio", () => {
    const text = "Alquilo apartamento en Pocitos\n2 dormitorios\n$ 25.000 por mes";
    const facts = handwrittenRentalFacts(text);
    expect(facts).toMatchObject({ price: 25000, bedrooms: 2 });
    expect(facts?.neighborhood.toLowerCase()).toContain("pocitos");
    const report = buildFbGroupsReport({
      posts: [post({ postId: "a", kind: "alquiler", text }), post({ postId: "b", kind: "alquiler", text, marketplaceItemId: "1" })],
      groups: [],
      rentals: [{ price: 25000, currency: facts!.currency ?? "UYU", bedrooms: 2, neighborhood: "Pocitos" }],
      meta: null, now: NOW, days: 7, sample: 0,
    });
    // The Marketplace one is not "handwritten": the directory already reads Marketplace.
    expect(report.totals).toMatchObject({ handwrittenRentals: 1, handwrittenMatched: 1 });
  });

  it("takes a post stored without text (only photos) like an empty one", () => {
    const report = buildFbGroupsReport({
      posts: [post({ postId: "a", kind: "alquiler", text: null }), post({ postId: "b", text: null })],
      groups: [], rentals: [], meta: null, now: NOW, days: 7, sample: 2,
    });
    expect(report.totals).toMatchObject({ posts: 2, handwrittenRentals: 0 });
    expect(report.sample.map(row => row.text)).toEqual(["", ""]);
  });

  it("samples posts with their kind, reason and at most 160 characters of text", () => {
    const report = buildFbGroupsReport({
      posts: Array.from({ length: 5 }, (_, index) => post({ postId: `p${index}`, text: "x".repeat(400) })),
      groups: [], rentals: [], meta: null, now: NOW, days: 7, sample: 3, random: () => 0.5,
    });
    expect(report.sample).toHaveLength(3);
    expect(report.sample[0]).toEqual({ postId: expect.any(String), kind: "otro", kindReason: "ninguna regla", text: "x".repeat(160) });
  });
});
