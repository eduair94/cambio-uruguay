import { describe, expect, it, vi } from "vitest";
import { imageKind, isFacebookCdn, mirrorPhotos, photoName } from "../../classes/fbphotos/photos";

const jpeg = (fill: number) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(4_000, fill)]);
const cdn = (name: string) => ({ uri: `https://scontent.fmvd1-1.fna.fbcdn.net/${name}.jpg?oh=1`, width: 960, height: 720 });

const fetcherFor = (bodies: Record<string, Buffer | number>) =>
  vi.fn(async (input: string | URL | Request) => {
    const name = String(input).split("/").pop()!.split(".")[0]!;
    const body = bodies[name];
    if (body === undefined || typeof body === "number") return new Response("no", { status: typeof body === "number" ? body : 404 });
    return new Response(new Uint8Array(body), { status: 200 });
  }) as unknown as typeof fetch;

describe("imageKind, isFacebookCdn and photoName", () => {
  it("knows jpeg, png and webp by their bytes and nothing else", () => {
    expect(imageKind(jpeg(1))?.ext).toBe("jpg");
    expect(imageKind(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.ext).toBe("png");
    expect(imageKind(Buffer.from("RIFF0000WEBPxxxx", "latin1"))?.ext).toBe("webp");
    expect(imageKind(Buffer.from("<html>"))).toBeNull();
  });
  it("only accepts Facebook's CDN over https", () => {
    expect(isFacebookCdn("https://scontent.xx.fbcdn.net/a.jpg")).toBe(true);
    expect(isFacebookCdn("http://scontent.xx.fbcdn.net/a.jpg")).toBe(false);
    expect(isFacebookCdn("https://fbcdn.net.evil.com/a.jpg")).toBe(false);
    expect(isFacebookCdn("not a url")).toBe(false);
  });
  it("names a photo by its content", () => {
    expect(photoName("123", jpeg(1), "jpg")).toMatch(/^fb\/123\/[0-9a-f]{16}\.jpg$/);
    expect(photoName("123", jpeg(1), "jpg")).not.toBe(photoName("123", jpeg(2), "jpg"));
  });
});

describe("mirrorPhotos", () => {
  it("uploads new photos, reuses stored ones and counts failures", async () => {
    const reused = { name: photoName("123", jpeg(2), "jpg"), fileId: "old", width: 960, height: 720, bytes: 4_004 };
    const put = vi.fn(async (name: string) => ({ fileName: name, fileId: `new-${name.slice(-8)}`, size: 1 }));
    const result = await mirrorPhotos(
      "123",
      [cdn("a"), cdn("b"), cdn("c"), cdn("d"), { uri: "https://evil.example/x.jpg", width: null, height: null }],
      { put },
      [reused],
      fetcherFor({ a: jpeg(1), b: jpeg(2), c: 500, d: Buffer.from("<html>error</html>".repeat(200)) }),
    );
    expect(result.photos.map(entry => entry.fileId)).toEqual([expect.stringMatching(/^new-/), "old"]);
    expect(result.failed).toBe(2);
    expect(put).toHaveBeenCalledTimes(1);
  });
  it("counts an upload error as a failure without stopping", async () => {
    const put = vi.fn().mockRejectedValueOnce(new Error("b2")).mockResolvedValue({ fileName: "x", fileId: "ok", size: 1 });
    const result = await mirrorPhotos("123", [cdn("a"), cdn("b")], { put }, [], fetcherFor({ a: jpeg(1), b: jpeg(2) }));
    expect(result).toMatchObject({ failed: 1, photos: [{ fileId: "ok" }] });
  });

  it("stores under another prefix and up to another cap when asked (the groups reader)", async () => {
    const put = vi.fn(async (name: string) => ({ fileName: name, fileId: name, size: 1 }));
    const names = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const bodies = Object.fromEntries(names.map((name, index) => [name, jpeg(index + 1)]));
    const result = await mirrorPhotos("123", names.map(cdn), { put }, [], fetcherFor(bodies), { prefix: "fbg", max: 6 });
    expect(result.photos).toHaveLength(6);
    expect(result.photos.every(photo => photo.name.startsWith("fbg/123/"))).toBe(true);
    expect(photoName("123", jpeg(1), "jpg")).toMatch(/^fb\/123\//);
  });
});
