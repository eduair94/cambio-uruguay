import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRedditForTests, fetchNewestSince } from "../classes/reddit";

const listing = (items: Array<{ id: string; created_utc: number }>, after: string | null) =>
  new Response(JSON.stringify({ data: { children: items.map((data) => ({ kind: "t1", data })), after } }), { status: 200 });

function serve(pages: Response[]): string[] {
  const urls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("access_token")) return new Response('{"access_token":"t","expires_in":3600}', { status: 200 });
      urls.push(String(url));
      return pages.shift()!;
    })
  );
  return urls;
}

describe("fetchNewestSince", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("REDDIT_CLIENT_ID", "id");
    vi.stubEnv("REDDIT_CLIENT_SECRET", "x");
    __resetRedditForTests();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const run = async (maxPages?: number) => {
    const p = fetchNewestSince("Sub", "comments", 100, maxPages);
    await vi.advanceTimersByTimeAsync(60_000);
    return p;
  };

  it("follows the cursor until the date, without repeating an item", async () => {
    const urls = serve([
      listing([{ id: "a", created_utc: 300 }, { id: "b", created_utc: 200 }], "t1_b"),
      listing([{ id: "b", created_utc: 200 }, { id: "c", created_utc: 100 }], "t1_c"),
    ]);
    const out = await run();
    expect(out?.items.map((x) => x.id)).toEqual(["a", "b"]);
    expect(out?.reached).toBe(true);
    expect(urls[0]).toContain("/r/Sub/comments");
    expect(urls[1]).toContain("after=t1_b");
  });

  it("says when the listing ended before the date", async () => {
    serve([listing([{ id: "a", created_utc: 300 }], null)]);
    expect(await run()).toEqual({ items: [{ id: "a", created_utc: 300 }], reached: false });
  });

  it("is null, never a partial list, when Reddit stops answering", async () => {
    serve([listing([{ id: "a", created_utc: 300 }], "t1_a"), new Response("", { status: 403 })]);
    expect(await run()).toBeNull();
  });
});
