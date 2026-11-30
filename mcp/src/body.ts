// Request body reader for the public HTTP transport, with a size cap.
//
// The endpoint is public and stateless: without a cap, one client can make the process buffer an
// arbitrarily large body in memory before JSON.parse ever runs. A real JSON-RPC call is a few KB.

import type { IncomingMessage } from "node:http";

export const MAX_BODY_BYTES = 1024 * 1024;

export type BodyResult = { ok: true; body: unknown } | { ok: false; tooLarge: true };

/** Buffer and JSON-parse the request body (POST requests carry the RPC). Over `max` bytes: tooLarge. */
export function readJsonBody(req: IncomingMessage, max = MAX_BODY_BYTES): Promise<BodyResult> {
  return new Promise((resolve) => {
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > max) {
      req.resume();
      resolve({ ok: false, tooLarge: true });
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let done = false;
    const onData = (c: Buffer | string) => {
      if (done) return;
      const chunk = typeof c === "string" ? Buffer.from(c) : c;
      size += chunk.length;
      if (size > max) {
        done = true;
        chunks.length = 0;
        // Stop buffering; drain what is still in flight so the 413 can be written.
        req.removeListener("data", onData);
        req.resume();
        resolve({ ok: false, tooLarge: true });
        return;
      }
      chunks.push(chunk);
    };
    req.on("data", onData);
    req.on("end", () => {
      if (done) return;
      done = true;
      if (chunks.length === 0) return resolve({ ok: true, body: undefined });
      try {
        resolve({ ok: true, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) });
      } catch {
        resolve({ ok: true, body: undefined });
      }
    });
    req.on("error", () => {
      if (done) return;
      done = true;
      resolve({ ok: true, body: undefined });
    });
  });
}
