import express from "express";
import type { AddressInfo } from "net";
import { afterEach, describe, expect, it } from "vitest";
import { registerClaudeWorkRoutes, WORK_TOKEN_HEADER, workToken } from "../../classes/claude_work/routes";
import type { WorkRedis } from "../../classes/claude_work/queue";

const ADMIN = "x".repeat(40);
let close = () => undefined as unknown;
afterEach(() => void close());

async function start(redis: WorkRedis | null, admin: string | undefined = ADMIN) {
  const app = express();
  app.use(express.json());
  registerClaudeWorkRoutes(app, () => redis, { API_ADMIN_TOKEN: admin } as NodeJS.ProcessEnv);
  const server = app.listen(0);
  close = () => server.close();
  const { port } = server.address() as AddressInfo;
  return (path: string, token: string, body: unknown = {}) =>
    fetch(`http://127.0.0.1:${port}/admin/claude-work/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", [WORK_TOKEN_HEADER]: token },
      body: JSON.stringify(body),
    });
}

describe("las rutas de la OMEN 15", () => {
  it("sin su token no existen; el de administración tampoco sirve", async () => {
    const call = await start(null);
    for (const token of ["", "otro", ADMIN, workToken("otra clave")]) expect((await call("next", token)).status).toBe(404);
  });

  it("sin token de administración en el servidor no entra nadie", async () => {
    const call = await start(null, "");
    expect((await call("next", "")).status).toBe(404);
    expect((await call("next", workToken(""))).status).toBe(404);
  });

  it("con su token y sin Redis lo dice, sin caerse", async () => {
    const call = await start(null);
    expect((await call("next", workToken(ADMIN))).status).toBe(503);
  });
});
