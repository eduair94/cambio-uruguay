import { afterEach, describe, expect, it, vi } from "vitest";
import { ArcticUnavailableError, fetchRange } from "../../classes/charruadevs/harvest";

const page = (items: Array<{ id: string; created_utc: number }>) =>
  new Response(JSON.stringify({ data: items }), { status: 200 });

describe("harvest", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("pages forward by created_utc, dedupes the boundary and stops at the end", async () => {
    const calls: string[] = [];
    const responses = [
      page([
        { id: "a", created_utc: 100 },
        { id: "b", created_utc: 101 },
      ]),
      page([
        { id: "b", created_utc: 101 },
        { id: "c", created_utc: 150 },
      ]),
      page([]),
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        return responses.shift()!;
      })
    );
    const out = await fetchRange<{ id: string; created_utc: number }>("comments", 100, 200);
    expect(out.map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(calls[0]).toContain("subreddit=CharruaDevs");
    expect(calls[0]).toContain("after=99");
    expect(calls[0]).toContain("before=200");
    expect(calls[0]).toContain("fields=");
    expect(calls[1]).toContain("after=101");
  });

  it("steps one second when a whole page was already seen", async () => {
    const responses = [page([{ id: "a", created_utc: 100 }]), page([{ id: "a", created_utc: 100 }]), page([])];
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        return responses.shift()!;
      })
    );
    await fetchRange("posts", 100, 200);
    expect(urls[0]).not.toContain("fields=");
    expect(urls[2]).toContain("after=101");
  });

  it("retries Arctic Shift's 422 query timeout instead of failing the run", async () => {
    vi.useFakeTimers();
    try {
      const responses = [
        new Response('{"data":null,"error":"Timeout. Maybe slow down a bit"}', { status: 422 }),
        page([{ id: "a", created_utc: 100 }]),
        page([]),
      ];
      vi.stubGlobal("fetch", vi.fn(async () => responses.shift()!));
      const run = fetchRange("posts", 100, 200);
      await vi.advanceTimersByTimeAsync(20000);
      expect((await run).map((x) => x.id)).toEqual(["a"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("still throws on a 422 that is not a timeout", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":"invalid field"}', { status: 422 })));
    await expect(fetchRange("posts", 1, 2)).rejects.toThrow(/422/);
  });

  it("names an exhausted outage so the job can tell it from a bad query", async () => {
    vi.useFakeTimers();
    try {
      // Un error del servidor, una página HTML con 200 y un cuerpo que se corta son la misma caída.
      const stalled = () => new Response(new ReadableStream({ start: (c) => c.error(new Error("aborted")) }));
      for (const answer of [() => new Response("{}", { status: 500 }), () => new Response("<html>"), stalled]) {
        vi.stubGlobal("fetch", vi.fn(async () => answer()));
        const run = expect(fetchRange("posts", 1, 2)).rejects.toBeInstanceOf(ArcticUnavailableError);
        await vi.advanceTimersByTimeAsync(200000);
        await run;
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("throws on a 400 (a bad query must not look like an empty month)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":"bad"}', { status: 400 })));
    await expect(fetchRange("posts", 1, 2)).rejects.toThrow(/400/);
  });

  it("asks Arctic Shift in windows of at most 7 days and keeps going past an empty one", async () => {
    const DAY = 86400;
    const from = 1_000_000;
    const to = from + 20 * DAY;
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        const q = new URL(url).searchParams;
        const after = Number(q.get("after"));
        const before = Number(q.get("before"));
        // Un hilo el día 2 y otro el día 16; la ventana del medio viene vacía.
        const items = [
          { id: "x", created_utc: from + 2 * DAY },
          { id: "y", created_utc: from + 16 * DAY },
        ].filter((o) => o.created_utc > after && o.created_utc < before);
        return page(items);
      })
    );
    const out = await fetchRange("posts", from, to);
    expect(out.map((o) => o.id)).toEqual(["x", "y"]);
    for (const u of urls) {
      const q = new URL(u).searchParams;
      expect(Number(q.get("before")) - Number(q.get("after"))).toBeLessThanOrEqual(7 * DAY + 1);
    }
    expect(Number(new URL(urls[urls.length - 1]).searchParams.get("before"))).toBe(to);
  });
});
