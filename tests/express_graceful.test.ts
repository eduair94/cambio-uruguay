import { EventEmitter } from "events";
import http from "http";
import type { AddressInfo } from "net";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DRAIN_MS, drainOnShutdown } from "../classes/Express/graceful";

const open: http.Server[] = [];
afterEach(() => { for (const server of open.splice(0)) { server.closeAllConnections(); server.close(); } });

async function serve(handler: http.RequestListener, drainMs?: number) {
  const server = http.createServer(handler);
  open.push(server);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const signals = new EventEmitter();
  const exit = vi.fn();
  drainOnShutdown(server, { signals, exit, drainMs });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  return { signals, exit, url };
}
const get = (url: string, agent?: http.Agent) => new Promise<string>((resolve, reject) => {
  http.get(url, { agent }, res => {
    let body = "";
    res.on("data", chunk => { body += chunk; }).on("end", () => resolve(body));
  }).on("error", reject);
});

describe("drainOnShutdown", () => {
  it("finishes the request in hand before exiting, and takes no new ones", async () => {
    let finish = () => {};
    let arrived = () => {};
    const inHand = new Promise<void>(resolve => { arrived = resolve; });
    const { signals, exit, url } = await serve((_req, res) => { finish = () => res.end("completa"); arrived(); });
    const answer = get(url, new http.Agent({ keepAlive: true }));
    await inHand;
    signals.emit("SIGINT");
    await expect(get(url)).rejects.toThrow("ECONNREFUSED");
    expect(exit).not.toHaveBeenCalled();
    finish();
    await expect(answer).resolves.toBe("completa");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("is not held by an idle keep-alive connection", async () => {
    const { signals, exit, url } = await serve((_req, res) => res.end("ok"));
    await get(url, new http.Agent({ keepAlive: true }));
    signals.emit("SIGTERM");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
  });

  it("gives up on a request that never ends", async () => {
    let arrived = () => {};
    const inHand = new Promise<void>(resolve => { arrived = resolve; });
    const { signals, exit, url } = await serve(() => arrived(), 30);
    get(url).catch(() => undefined);
    await inHand;
    signals.emit("SIGINT");
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0));
  });
});

describe("currency-server in pm2", () => {
  const { apps } = require(path.join(__dirname, "..", "ecosystem.config.js")) as { apps: Array<Record<string, any>> };
  const server = apps.find(app => app.name === "currency-server")!;

  it("keeps the old worker until the new one listens, and lets it drain", () => {
    // pm2's defaults are 3000 and 1600 ms: the old worker died 3 s after the fork, listening or not.
    expect(server.listen_timeout).toBeGreaterThanOrEqual(60_000);
    expect(server.kill_timeout).toBeGreaterThan(DRAIN_MS);
  });
});
