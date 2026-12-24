import type { Server } from "http";

/** Below ecosystem.config.js `kill_timeout`, so the process leaves by itself before pm2 kills it. */
export const DRAIN_MS = 20_000;

type Signals = Pick<NodeJS.EventEmitter, "once">;

/**
 * pm2 stops a worker with SIGINT on every deploy (`pm2 reload`). Without a handler Node dies on the
 * spot and cuts whatever it was answering: each backend deploy left a burst of 502/500 in the site
 * (CAMBIO-URUGUAY-BACKEND-3G, -3N). Now it stops taking connections, finishes the requests in hand
 * and exits; `drainMs` is the cap for one that never ends.
 */
export function drainOnShutdown(
  server: Server,
  { signals = process, exit = (code: number) => process.exit(code), drainMs = DRAIN_MS }: {
    signals?: Signals;
    exit?: (code: number) => void;
    drainMs?: number;
  } = {}
): void {
  let draining = false;
  // First in line, so the header is set before Express answers. While draining, no connection may
  // go back to keep-alive: an idle one holds `close` until it times out.
  server.prependListener("request", (_req, res) => {
    if (draining) res.setHeader("connection", "close");
    res.once("close", () => { if (draining) setImmediate(() => server.closeIdleConnections()); });
  });
  const drain = () => {
    if (draining) return;
    draining = true;
    const cap = setTimeout(() => exit(0), drainMs);
    server.close(() => {
      clearTimeout(cap);
      exit(0);
    });
    server.closeIdleConnections();
  };
  signals.once("SIGINT", drain);
  signals.once("SIGTERM", drain);
}
