import { PassThrough } from "node:stream";
import type { IncomingMessage } from "node:http";
import { describe, expect, it } from "vitest";
import { MAX_BODY_BYTES, readJsonBody } from "../src/body";

function fakeReq(headers: Record<string, string> = {}): PassThrough & IncomingMessage {
  const s = new PassThrough() as PassThrough & IncomingMessage;
  (s as unknown as { headers: Record<string, string> }).headers = headers;
  return s;
}

describe("readJsonBody", () => {
  it("parses a normal JSON-RPC body", async () => {
    const req = fakeReq();
    const p = readJsonBody(req);
    req.end(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
    expect(await p).toEqual({ ok: true, body: { jsonrpc: "2.0", id: 1, method: "tools/list" } });
  });

  it("empty or invalid JSON is an undefined body, as before", async () => {
    const empty = fakeReq();
    const p1 = readJsonBody(empty);
    empty.end();
    expect(await p1).toEqual({ ok: true, body: undefined });
    const bad = fakeReq();
    const p2 = readJsonBody(bad);
    bad.end("{nope");
    expect(await p2).toEqual({ ok: true, body: undefined });
  });

  it("refuses a declared Content-Length over the cap without reading", async () => {
    const req = fakeReq({ "content-length": String(MAX_BODY_BYTES + 1) });
    expect(await readJsonBody(req)).toEqual({ ok: false, tooLarge: true });
  });

  it("refuses a streamed body that grows past the cap (no Content-Length)", async () => {
    const req = fakeReq();
    const p = readJsonBody(req, 1024);
    req.write(Buffer.alloc(600, 0x61));
    req.write(Buffer.alloc(600, 0x61));
    req.end();
    expect(await p).toEqual({ ok: false, tooLarge: true });
  });

  it("the default cap is 1 MB", () => {
    expect(MAX_BODY_BYTES).toBe(1024 * 1024);
  });
});
