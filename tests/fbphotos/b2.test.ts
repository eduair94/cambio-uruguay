import { describe, expect, it, vi } from "vitest";
import { B2Bucket, B2Error, fbPhotosB2Config } from "../../classes/media/b2";

const config = { keyId: "k", appKey: "s", bucketId: "b", bucketName: "n" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const authorized = () => json({ authorizationToken: "t1", apiInfo: { storageApi: { apiUrl: "https://api.b2" } } });

describe("fbPhotosB2Config", () => {
  it("needs all four variables", () => {
    expect(fbPhotosB2Config({ FB_PHOTOS_B2_KEY_ID: "k", FB_PHOTOS_B2_APP_KEY: "s", FB_PHOTOS_B2_BUCKET_ID: "b" })).toBeNull();
    expect(fbPhotosB2Config({ FB_PHOTOS_B2_KEY_ID: "k", FB_PHOTOS_B2_APP_KEY: "s", FB_PHOTOS_B2_BUCKET_ID: "b", FB_PHOTOS_B2_BUCKET: "n" })).toEqual(config);
  });
});

describe("B2Bucket", () => {
  it("uploads with the content's sha1 and retries once with a fresh upload URL", async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(String(url));
      if (String(url).endsWith("b2_authorize_account")) return authorized();
      if (String(url).endsWith("b2_get_upload_url")) return json({ uploadUrl: `https://up/${calls.length}`, authorizationToken: "u" });
      const headers = init?.headers as Record<string, string>;
      expect(headers["X-Bz-Content-Sha1"]).toMatch(/^[0-9a-f]{40}$/);
      expect(headers["X-Bz-File-Name"]).toBe("fb/1/a%20b.jpg");
      const uploads = calls.filter(call => call.startsWith("https://up/")).length;
      return uploads === 1 ? json({ code: "service_unavailable" }, 503) : json({ fileId: "f1", fileName: "fb/1/a b.jpg", contentLength: 3 });
    }) as unknown as typeof fetch;
    const file = await new B2Bucket(config, fetcher).put("fb/1/a b.jpg", Buffer.from("abc"), "image/jpeg");
    expect(file).toEqual({ fileName: "fb/1/a b.jpg", fileId: "f1", size: 3 });
    expect(calls.filter(call => call.endsWith("b2_get_upload_url"))).toHaveLength(2);
  });
  it("gives every parallel upload its own URL and reuses it afterwards", async () => {
    let handedOut = 0;
    const busy = new Set<string>();
    const fetcher = vi.fn(async (url: string) => {
      const target = String(url);
      if (target.endsWith("b2_authorize_account")) return authorized();
      if (target.endsWith("b2_get_upload_url")) return json({ uploadUrl: `https://up/${++handedOut}`, authorizationToken: "u" });
      // What B2 does: a second upload on a URL that is still in use is refused.
      if (busy.has(target)) return json({ code: "auth_token_limit" }, 400);
      busy.add(target);
      await new Promise(resolve => setTimeout(resolve, 5));
      busy.delete(target);
      return json({ fileId: "f", fileName: "x", contentLength: 1 });
    }) as unknown as typeof fetch;
    const bucket = new B2Bucket(config, fetcher);
    const put = (n: number) => bucket.put(`logos/${n}.png`, Buffer.from("a"), "image/png");
    await Promise.all([1, 2, 3, 4].map(put));
    expect(handedOut).toBe(4);
    await Promise.all([5, 6].map(put));
    expect(handedOut).toBe(4);
  });
  it("authorizes again once on a 401", async () => {
    let first = true;
    const fetcher = vi.fn(async (url: string) => {
      if (String(url).endsWith("b2_authorize_account")) return authorized();
      if (first) {
        first = false;
        return json({ code: "expired_auth_token" }, 401);
      }
      return json({ files: [{ fileName: "fb/1/a.jpg", fileId: "x", contentLength: 5 }], nextFileName: null });
    }) as unknown as typeof fetch;
    expect(await new B2Bucket(config, fetcher).list("fb/")).toEqual([{ fileName: "fb/1/a.jpg", fileId: "x", size: 5 }]);
  });
  it("treats a missing file as already removed and raises other errors", async () => {
    const make = (status: number, code: string) =>
      new B2Bucket(config, vi.fn(async (url: string) => (String(url).endsWith("b2_authorize_account") ? authorized() : json({ code }, status))) as unknown as typeof fetch);
    await expect(make(400, "file_not_present").remove({ fileName: "a", fileId: "b" })).resolves.toBeUndefined();
    await expect(make(403, "access_denied").remove({ fileName: "a", fileId: "b" })).rejects.toBeInstanceOf(B2Error);
  });
});
